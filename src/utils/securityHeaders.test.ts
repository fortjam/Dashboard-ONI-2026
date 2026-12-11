import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContentSecurityPolicyHeader,
  buildSecurityHeadersForRequest,
  decodeAndValidateImportFile,
  escapeHtml,
  isAiStudioPreviewRequest,
  sanitizeImportFileName,
} from './securityHeaders.ts';

test('escapeHtml neutralizes HTML tags and attribute delimiters', () => {
  assert.equal(
    escapeHtml(`<img src=x onerror="alert('xss')">`),
    '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;'
  );
  assert.equal(escapeHtml('Port-au-Prince & Nord'), 'Port-au-Prince &amp; Nord');
});

test('production CSP enforces strict script-src without unsafe-inline and blocks object-src', () => {
  const csp = buildContentSecurityPolicyHeader({
    isProduction: true,
    isHmrEnabled: false,
    isHttps: true,
    allowAiStudioIframe: false,
    strictFrameProtection: true,
  });

  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self';/);
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/);
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-eval/);
  assert.match(csp, /script-src-attr 'none'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'self'/);
  assert.match(csp, /frame-ancestors 'self'/);
  assert.match(csp, /upgrade-insecure-requests/);
  assert.match(csp, /https:\/\/server\.arcgisonline\.com/);
  assert.match(csp, /https:\/\/\*\.tile\.openstreetmap\.fr/);
  assert.match(csp, /https:\/\/fonts\.googleapis\.com/);
  assert.match(csp, /https:\/\/fonts\.gstatic\.com/);
});

test('production HTTP deployment omits upgrade-insecure-requests to preserve local HTTP', () => {
  const csp = buildContentSecurityPolicyHeader({
    isProduction: true,
    isHmrEnabled: false,
    isHttps: false,
    allowAiStudioIframe: false,
    strictFrameProtection: false,
  });

  assert.doesNotMatch(csp, /upgrade-insecure-requests/);
  assert.match(csp, /script-src 'self';/);
});

test('development CSP permits Vite module script preamble and HMR websockets only', () => {
  const csp = buildContentSecurityPolicyHeader({
    isProduction: false,
    isHmrEnabled: true,
    isHttps: false,
    allowAiStudioIframe: true,
  });

  assert.match(csp, /script-src 'self' 'unsafe-inline'/);
  assert.match(csp, /connect-src [^;]*ws: wss:/);
});

test('clickjacking protection enforces X-Frame-Options SAMEORIGIN and ignores spoofed Origin/Referer on standalone hosts', () => {
  const headers = buildSecurityHeadersForRequest(
    {
      host: 'localhost:3000',
      origin: 'https://fake.ai.studio',
      referer: 'https://aistudio.google.com/',
    },
    {
      isProduction: true,
      isHmrEnabled: false,
      isHttps: false,
    }
  );

  assert.equal(headers.xFrameOptions, 'SAMEORIGIN');
  assert.match(headers.contentSecurityPolicy, /frame-ancestors 'self';/);
  assert.match(headers.permissionsPolicy, /camera=\(\)/);
  assert.match(headers.permissionsPolicy, /geolocation=\(\)/);
});

test('clickjacking protection scopes frame-ancestors to AI Studio on preview hosts without breaking iframe', () => {
  assert.equal(
    isAiStudioPreviewRequest({
      forwardedHost: 'ais-dev-abc.us-east1.run.app',
      referer: 'https://aistudio.google.com/',
    }),
    true
  );

  const headers = buildSecurityHeadersForRequest(
    {
      forwardedHost: 'ais-pre-abc.us-east1.run.app',
      referer: 'https://aistudio.google.com/',
    },
    {
      isProduction: true,
      isHmrEnabled: false,
      isHttps: true,
    }
  );

  assert.equal(headers.xFrameOptions, null);
  assert.match(
    headers.contentSecurityPolicy,
    /frame-ancestors 'self' https:\/\/aistudio\.google\.com https:\/\/\*\.aistudio\.google\.com/
  );
  assert.doesNotMatch(headers.contentSecurityPolicy, /frame-ancestors\s+\*/);
});

test('STRICT_FRAME_PROTECTION overrides AI Studio iframe framing with strict SAMEORIGIN lock', () => {
  const headers = buildSecurityHeadersForRequest(
    {
      forwardedHost: 'ais-pre-abc.us-east1.run.app',
      referer: 'https://aistudio.google.com/',
      strictFrameProtection: true,
    },
    {
      isProduction: true,
      isHmrEnabled: false,
      isHttps: true,
      strictFrameProtection: true,
    }
  );

  assert.equal(headers.xFrameOptions, 'SAMEORIGIN');
  assert.match(headers.contentSecurityPolicy, /frame-ancestors 'self';/);
});

test('sanitizeImportFileName strips path traversal and unsafe characters', () => {
  assert.equal(sanitizeImportFileName('../../etc/passwd/stats.xlsx'), 'stats.xlsx');
  assert.equal(sanitizeImportFileName('C:\\fakepath\\oni<2025>.csv'), 'oni_2025_.csv');
});

test('decodeAndValidateImportFile validates xlsx magic bytes, ZIP safety, and rejects disguised files', () => {
  const validZipHeader = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]).toString('base64');
  const validXlsx = decodeAndValidateImportFile({
    fileName: '../livraisons.xlsx',
    fileBase64: validZipHeader,
  });
  assert.equal(validXlsx.ok, true);
  if (validXlsx.ok) {
    assert.equal(validXlsx.fileName, 'livraisons.xlsx');
  }

  // Crafted ZIP Local File Header with Zip-Slip traversal entry name "../../evil.xml"
  const entryName = Buffer.from('../../evil.xml', 'utf8');
  const zipSlipHeader = Buffer.alloc(30 + entryName.length);
  zipSlipHeader.writeUInt32LE(0x04034b50, 0);
  zipSlipHeader.writeUInt32LE(128, 22);
  zipSlipHeader.writeUInt16LE(entryName.length, 26);
  entryName.copy(zipSlipHeader, 30);
  const rejectedZipSlip = decodeAndValidateImportFile({
    fileName: 'traversal.xlsx',
    fileBase64: zipSlipHeader.toString('base64'),
  });
  assert.equal(rejectedZipSlip.ok, false);

  // Crafted ZIP Local File Header claiming 120 MB uncompressed bomb payload
  const normalName = Buffer.from('xl/workbook.xml', 'utf8');
  const zipBombHeader = Buffer.alloc(30 + normalName.length);
  zipBombHeader.writeUInt32LE(0x04034b50, 0);
  zipBombHeader.writeUInt32LE(120 * 1024 * 1024, 22);
  zipBombHeader.writeUInt16LE(normalName.length, 26);
  normalName.copy(zipBombHeader, 30);
  const rejectedZipBomb = decodeAndValidateImportFile({
    fileName: 'bomb.xlsx',
    fileBase64: zipBombHeader.toString('base64'),
  });
  assert.equal(rejectedZipBomb.ok, false);

  const spoofedScript = Buffer.from('<script>alert(1)</script>', 'utf8').toString('base64');
  const rejectedXlsx = decodeAndValidateImportFile({
    fileName: 'payload.xlsx',
    fileBase64: spoofedScript,
  });
  assert.equal(rejectedXlsx.ok, false);

  const validCsv = decodeAndValidateImportFile({
    fileName: 'inscriptions.csv',
    fileBase64: Buffer.from('COMMUNE,QTY\nPORT-AU-PRINCE,100\n', 'utf8').toString('base64'),
  });
  assert.equal(validCsv.ok, true);

  const pdfDisguisedAsCsv = decodeAndValidateImportFile({
    fileName: 'fake.csv',
    fileBase64: Buffer.from('%PDF-1.7 binary', 'utf8').toString('base64'),
  });
  assert.equal(pdfDisguisedAsCsv.ok, false);

  const invalidB64 = decodeAndValidateImportFile({
    fileName: 'bad.csv',
    fileBase64: '***not-base64***',
  });
  assert.equal(invalidB64.ok, false);
});
