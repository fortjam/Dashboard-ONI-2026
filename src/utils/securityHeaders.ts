export interface CspOptions {
  isProduction: boolean;
  isHmrEnabled: boolean;
  isHttps?: boolean;
  allowAiStudioIframe?: boolean;
  strictFrameProtection?: boolean;
}

export interface FrameContextInput {
  host?: string;
  forwardedHost?: string;
  referer?: string;
  origin?: string;
  strictFrameProtection?: boolean;
}

const AI_STUDIO_HOST_RE =
  /(^|\.)(aistudio\.google\.com|ai\.studio|usercontent\.goog|googleusercontent\.com|run\.app)$/i;

export const PERMISSIONS_POLICY_VALUE =
  'camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=()';

export function extractHostname(rawHostOrUrl: string | undefined): string {
  if (!rawHostOrUrl) return '';
  const first = rawHostOrUrl.split(',')[0]?.trim() ?? '';
  if (!first) return '';

  if (first.includes('://')) {
    try {
      return new URL(first).hostname.toLowerCase();
    } catch {
      return '';
    }
  }

  return first.replace(/:\d+$/, '').toLowerCase();
}

export function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;');
}

export function isAiStudioPreviewRequest(ctx: FrameContextInput): boolean {
  if (ctx.strictFrameProtection) {
    return false;
  }

  // Only inspect the deployment host / proxy host — never trust spoofable Origin or Referer headers
  const hosts = [
    extractHostname(ctx.forwardedHost),
    extractHostname(ctx.host),
  ];

  return hosts.some((h) => Boolean(h) && AI_STUDIO_HOST_RE.test(h));
}

export function buildContentSecurityPolicyHeader(options: CspOptions): string {
  const scriptSrc = options.isProduction
    ? ["'self'"]
    : ["'self'", "'unsafe-inline'"];

  const connectSrc = [
    "'self'",
    'https://server.arcgisonline.com',
    'https://*.tile.openstreetmap.fr',
  ];
  if (!options.isProduction && options.isHmrEnabled) {
    connectSrc.push('ws:', 'wss:');
  }

  const frameAncestors =
    options.strictFrameProtection || !options.allowAiStudioIframe
      ? ["'self'"]
      : [
          "'self'",
          'https://aistudio.google.com',
          'https://*.aistudio.google.com',
          'https://*.ai.studio',
          'https://*.usercontent.goog',
          'https://*.googleusercontent.com',
        ];

  const directives: string[] = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    "frame-src 'self'",
    `frame-ancestors ${frameAncestors.join(' ')}`,
    `script-src ${scriptSrc.join(' ')}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://server.arcgisonline.com https://*.tile.openstreetmap.fr",
    `connect-src ${connectSrc.join(' ')}`,
    "worker-src 'self' blob:",
    "media-src 'none'",
  ];

  if (options.isProduction && options.isHttps) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}

export function buildSecurityHeadersForRequest(
  ctx: FrameContextInput,
  options: Omit<CspOptions, 'allowAiStudioIframe'>
): {
  contentSecurityPolicy: string;
  xFrameOptions: 'SAMEORIGIN' | null;
  permissionsPolicy: string;
} {
  const aiStudioPreview = isAiStudioPreviewRequest(ctx);
  const strict = Boolean(options.strictFrameProtection || ctx.strictFrameProtection);

  const contentSecurityPolicy = buildContentSecurityPolicyHeader({
    ...options,
    strictFrameProtection: strict,
    allowAiStudioIframe: !strict && aiStudioPreview,
  });

  return {
    contentSecurityPolicy,
    xFrameOptions: strict || !aiStudioPreview ? 'SAMEORIGIN' : null,
    permissionsPolicy: PERMISSIONS_POLICY_VALUE,
  };
}

export function sanitizeImportFileName(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() ?? 'import.xlsx';
  const cleaned = base.replace(/[\x00-\x1f\x7f<>:"|?*]/g, '_').trim();
  return cleaned.slice(0, 140) || 'import.xlsx';
}

const MAX_IMPORT_DECODED_BYTES = 10 * 1024 * 1024;
const MAX_XLSX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024;
const MAX_XLSX_ARCHIVE_ENTRIES = 500;
const BASE64_FORMAT_RE = /^[A-Za-z0-9+/]+={0,2}$/;

function hasUnsafeZipPath(entryName: string): boolean {
  if (!entryName) return false;
  if (entryName.includes('\0') || entryName.includes('\\')) return true;
  if (entryName.startsWith('/') || /^[A-Za-z]:/.test(entryName)) return true;
  const segments = entryName.split('/');
  return segments.some((seg) => seg === '..');
}

export function inspectZipArchiveSafety(buffer: Buffer): { ok: true } | { ok: false; error: string } {
  let totalDeclaredUncompressed = 0;
  let entryCount = 0;

  // Scan Local File Headers (PK\x03\x04) & Central Directory Headers (PK\x01\x02)
  for (let i = 0; i + 4 <= buffer.length; i++) {
    if (buffer[i] !== 0x50 || buffer[i + 1] !== 0x4b) continue;
    const sig2 = buffer[i + 2];
    const sig3 = buffer[i + 3];

    // Local file header (minimum 30 bytes)
    if (sig2 === 0x03 && sig3 === 0x04 && i + 30 <= buffer.length) {
      const uncompressedSize = buffer.readUInt32LE(i + 22);
      const nameLen = buffer.readUInt16LE(i + 26);
      const extraLen = buffer.readUInt16LE(i + 28);
      if (i + 30 + nameLen <= buffer.length) {
        const entryName = buffer.subarray(i + 30, i + 30 + nameLen).toString('utf8');
        if (hasUnsafeZipPath(entryName)) {
          return {
            ok: false,
            error: 'Archive .xlsx rejetée : chemin d\'entrée non autorisé détecté.',
          };
        }
        entryCount++;
        totalDeclaredUncompressed += uncompressedSize;
        if (entryCount > MAX_XLSX_ARCHIVE_ENTRIES || totalDeclaredUncompressed > MAX_XLSX_UNCOMPRESSED_BYTES) {
          return {
            ok: false,
            error: 'Archive .xlsx rejetée : volume décompressé ou nombre d\'entrées excessif.',
          };
        }
        i += 29 + nameLen + extraLen;
      }
      continue;
    }

    // Central directory file header (minimum 46 bytes)
    if (sig2 === 0x01 && sig3 === 0x02 && i + 46 <= buffer.length) {
      const uncompressedSize = buffer.readUInt32LE(i + 24);
      const nameLen = buffer.readUInt16LE(i + 28);
      const extraLen = buffer.readUInt16LE(i + 30);
      const commentLen = buffer.readUInt16LE(i + 32);
      if (i + 46 + nameLen <= buffer.length) {
        const entryName = buffer.subarray(i + 46, i + 46 + nameLen).toString('utf8');
        if (hasUnsafeZipPath(entryName)) {
          return {
            ok: false,
            error: 'Archive .xlsx rejetée : chemin d\'entrée non autorisé détecté.',
          };
        }
        if (uncompressedSize > MAX_XLSX_UNCOMPRESSED_BYTES) {
          return {
            ok: false,
            error: 'Archive .xlsx rejetée : taille décompressée excessive.',
          };
        }
        i += 45 + nameLen + extraLen + commentLen;
      }
      continue;
    }

    // End of Central Directory (PK\x05\x06)
    if (sig2 === 0x05 && sig3 === 0x06 && i + 22 <= buffer.length) {
      const totalEntries = buffer.readUInt16LE(i + 10);
      if (totalEntries > MAX_XLSX_ARCHIVE_ENTRIES) {
        return {
          ok: false,
          error: 'Archive .xlsx rejetée : trop d\'entrées internes dans le classeur.',
        };
      }
    }
  }

  return { ok: true };
}

export function decodeAndValidateImportFile(params: {
  fileName: string;
  fileBase64: string;
}):
  | { ok: true; fileName: string; buffer: Buffer }
  | { ok: false; error: string } {
  const cleanName = sanitizeImportFileName(params.fileName);
  const lower = cleanName.toLowerCase();

  const compactB64 = params.fileBase64.replace(/\s+/g, '');
  if (!compactB64 || compactB64.length % 4 !== 0 || !BASE64_FORMAT_RE.test(compactB64)) {
    return {
      ok: false,
      error: 'Contenu Base64 invalide pour le fichier importé.',
    };
  }

  const buffer = Buffer.from(compactB64, 'base64');
  if (buffer.length === 0) {
    return { ok: false, error: 'Le fichier envoyé est vide.' };
  }
  if (buffer.length > MAX_IMPORT_DECODED_BYTES) {
    return {
      ok: false,
      error: 'Le fichier décodé dépasse la taille maximale autorisée (10 Mo).',
    };
  }

  if (lower.endsWith('.xlsx')) {
    const isZipLocal =
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      (buffer[2] === 0x03 || buffer[2] === 0x05) &&
      (buffer[3] === 0x04 || buffer[3] === 0x06);
    if (!isZipLocal) {
      return {
        ok: false,
        error: 'Signature de fichier .xlsx invalide ou corrompue.',
      };
    }
    const zipSafety = inspectZipArchiveSafety(buffer);
    if (zipSafety.ok === false) {
      return zipSafety;
    }
    return { ok: true, fileName: cleanName, buffer };
  }

  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    if (buffer.includes(0x00)) {
      return {
        ok: false,
        error: 'Le fichier texte/CSV contient des octets binaires non autorisés.',
      };
    }
    const headAscii = buffer.subarray(0, 5).toString('ascii');
    if (headAscii.startsWith('%PDF-') || headAscii.startsWith('MZ') || headAscii.startsWith('\x7fELF')) {
      return {
        ok: false,
        error: 'Format de fichier exécutable ou PDF rejeté.',
      };
    }
    return { ok: true, fileName: cleanName, buffer };
  }

  if (lower.endsWith('.xls')) {
    return {
      ok: false,
      error:
        'Le format binaire .xls (Excel 97-2003) n\'est pas supporté. Veuillez enregistrer le fichier au format .xlsx ou .csv.',
    };
  }

  return {
    ok: false,
    error: 'Format de fichier non supporté. Utilisez un fichier .xlsx ou .csv.',
  };
}
