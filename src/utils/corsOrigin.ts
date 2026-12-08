export interface OriginCheckParams {
  origin: string | undefined;
  requestHost?: string | undefined;
  allowedOrigins: ReadonlySet<string>;
}

const CLOUD_RUN_HTTPS_ORIGIN_RE =
  /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.run\.app$/i;
const GOOGLE_HOSTED_ORIGIN_RE =
  /^https:\/\/([a-z0-9-]+\.)*(aistudio\.google\.com|ai\.studio|web\.app|firebaseapp\.com)$/i;
const LOCAL_DEV_ORIGIN_RE =
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/i;

export function normalizeHostHeader(rawHost: string | undefined): string {
  if (!rawHost) return '';
  return rawHost.split(',')[0].trim().toLowerCase();
}

export function isOriginAllowed({
  origin,
  requestHost,
  allowedOrigins,
}: OriginCheckParams): boolean {
  if (!origin) {
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }

  const normalizedOrigin = parsed.origin;
  if (allowedOrigins.has(normalizedOrigin) || allowedOrigins.has(origin)) {
    return true;
  }

  const normalizedReqHost = normalizeHostHeader(requestHost);
  if (normalizedReqHost && parsed.host.toLowerCase() === normalizedReqHost) {
    return true;
  }

  if (
    CLOUD_RUN_HTTPS_ORIGIN_RE.test(normalizedOrigin) ||
    GOOGLE_HOSTED_ORIGIN_RE.test(normalizedOrigin) ||
    LOCAL_DEV_ORIGIN_RE.test(normalizedOrigin)
  ) {
    return true;
  }

  return false;
}
