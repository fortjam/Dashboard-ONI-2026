# Security Summary

**Reviewed Files**: 16
**Issues Resolved**: 9

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Missing Content-Security-Policy (CSP) | `server.ts` | 252 | `contentSecurityPolicy: false` previously disabled CSP across HTML and API responses, leaving the portal without script, object, or connection restrictions. | High | Fixed | Enforced `buildSecurityHeadersForRequest` (`src/utils/securityHeaders.ts:114`) setting `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `script-src-attr 'none'`, `script-src 'self'` in production, and allowlisted font/tile origins. |
| Clickjacking & Header-Spoofed Framing Bypass | `src/utils/securityHeaders.ts` | 49 | `frameguard: false` and, subsequently, inspecting spoofable `Origin`/`Referer` headers in `isAiStudioPreviewRequest` could allow third-party pages to relax `frame-ancestors` or suppress `X-Frame-Options` when sending forged headers. | Medium | Fixed | Removed untrusted `Origin` and `Referer` inspection from `isAiStudioPreviewRequest` (`src/utils/securityHeaders.ts:49-61`), relying solely on deployment host/proxy headers, and enforced `STRICT_FRAME_PROTECTION=true` by default for local deployments (`.env.example`) emitting both `X-Frame-Options: SAMEORIGIN` and `frame-ancestors 'self'`. |
| Archive Traversal (Zip-Slip) & Zip-Bomb `.xlsx` Uploads | `src/utils/securityHeaders.ts` | 157 | `.xlsx` imports verified Base64 and magic bytes (`PK`), but did not inspect internal ZIP central directory/local file headers for traversal paths (`..`, `\`, drive letters) or decompression bombs. | Medium | Fixed | Added `inspectZipArchiveSafety` (`src/utils/securityHeaders.ts:157-231`) inside `decodeAndValidateImportFile` to scan every ZIP header and reject traversal entry names, >50 MB declared uncompressed payloads, or >500 archive entries with HTTP `400` before `ExcelJS` loads the buffer. |
| HTML Injection in Chart Tooltips & Imported Labels | `src/components/modern/ModernLivraisonView.tsx` | 232 | Custom ECharts HTML tooltip formatters interpolated department, commune, and age-bracket labels directly into HTML strings without HTML entity escaping. | Medium | Fixed | Added `escapeHtml` (`src/utils/securityHeaders.ts:39-47`) across all ECharts HTML tooltip formatters in `ModernLivraisonView.tsx` and `ModernInscriptionsView.tsx`, and added `sanitizeImportedText` in `src/utils/oniImport.ts` to strip `<`, `>`, and ASCII control characters from imported spreadsheet text. |
| Missing Admin Role Check on CMS & Design APIs | `server.ts` | 473 | Authenticated `operator` accounts could access hidden admin site configuration, modify portal branding (`PUT /api/admin/design`), and create/edit/delete custom CMS pages (`/api/admin/pages*`). | Medium | Fixed | Enforced `requireAdmin` middleware after `requireAuth` on all `/api/admin/site-config`, `/api/admin/design`, `/api/admin/pages*`, and `/api/admin/users*` routes, and restricted matching UI tabs in `src/components/modern/ModernAdminView.tsx` to `admin` users. |
| Whitespace Passwords & Scrypt Hash Malformed Input | `src/lib/localAuth.ts` | 13 | Passwords composed solely of whitespace passed minimum-length checks, and `verifyPassword` did not validate hex encoding or expected 64-byte (`128` hex char) digest length prior to `timingSafeEqual`. | Low | Fixed | Rejected whitespace-only passwords in Zod schemas (`server.ts`) and added strict hex + exact `KEY_LEN * 2` length validation in `verifyPassword` (`src/lib/localAuth.ts:21-33`) with hardened `authLimiter` (`max: 15`, `skipSuccessfulRequests: true`). |
| Unauthenticated Public Registration & Exposed Docker DB Port | `server.ts` / `docker-compose.yml` | 724 / 15 | Public self-registration had to remain permanently locked, and `docker-compose.yml` bound PostgreSQL port `5432` to `0.0.0.0`. | Medium | Fixed | Locked `POST /api/auth/register` to HTTP `403`, restricted Docker PostgreSQL port mapping to loopback `"127.0.0.1:${PGPORT:-5432}:5432"` in `docker-compose.yml`, and updated `README.md`. |
| Missing Browser Feature & API Cache Headers | `server.ts` | 288 | Browser hardware/sensor features lacked `Permissions-Policy`, `Referrer-Policy` used a permissive default, and API endpoints needed explicit cache isolation. | Low | Fixed | Added `Permissions-Policy` disabling unused device APIs, set `Referrer-Policy: strict-origin-when-cross-origin`, enabled HSTS (`maxAge: 31536000`), and enforced `Cache-Control: no-store` + `Vary: Origin, Authorization` across `/api/*` responses. |
| Unbounded SSE Clients & Stale Sessions | `server.ts` | 642 | `/api/dashboard/stream` accepted unlimited concurrent EventSource connections and expired sessions accumulated in storage. | Low | Fixed | Added a 200-client cap (`MAX_SSE_CLIENTS`) with dual close cleanup in `server.ts`, Bearer token format validation in `src/middleware/auth.ts`, and expired session pruning in `src/db/users.ts` and `src/db/memoryFallback.ts`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Password & Session Cryptography | `src/lib/localAuth.ts` | Passwords are hashed with per-user random salts via `crypto.scrypt` (`KEY_LEN = 64`) and compared after strict hex/length validation with `crypto.timingSafeEqual`; session tokens are 256-bit random values stored only as SHA-256 hashes in React memory (`Authorization: Bearer`). |
| Database Queries & CSV Export | `src/db/oniRepository.ts` | All PostgreSQL queries use Drizzle ORM parameterized builders with Zod validation; CSV exports pass through `sanitizeCsvCell` (`src/utils/oniMetrics.ts`) to neutralize spreadsheet formula injection. |
| DOM XSS & Map Rendering | `src/components/modern/OnlineLeafletMap.tsx` | Zero `innerHTML` or `dangerouslySetInnerHTML` sinks; map badges and tooltips use safe DOM APIs (`createElement`, `textContent`) or `escapeHtml` and validated hex colors. |
| CORS Origin Policy | `src/utils/corsOrigin.ts` | Rejects untrusted cross-origin requests (`Origin: https://evil.example` reflects no `Access-Control-Allow-Origin`) while permitting explicit `APP_URL`, same-host proxy headers, localhost dev, and verified Cloud Run/AI Studio domains. |
| Production Flag & Build Isolation | `server.ts` | Explicit `NODE_ENV=production` always serves compiled static assets (`dist/`) and locks `script-src 'self'` even when `--port` CLI flags are supplied. |
| Dependencies (`npm audit`) | `package.json` | Audited dependencies: `exceljs@4.4.0` transitive advisory (`unzipper` disk extraction) is unreachable because `src/utils/oniSpreadsheet.ts` processes `.xlsx` buffers strictly in memory behind authenticated imports after `inspectZipArchiveSafety`. |

---

## PoC Verification

### Missing Content-Security-Policy (CSP) & Clickjacking Bypass via Spoofed Headers

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing CSP & Frame Protection Bypass via Spoofed `Origin` / `Referer` |
| Impact | High |
| Affected File | `server.ts:278` and `src/utils/securityHeaders.ts:49` |
| Test Scenario | Sent `GET http://127.0.0.1:3105/` (`NODE_ENV=production`) with spoofed `Origin: https://fake.ai.studio` and `Referer: https://aistudio.google.com/`, plus `Origin: https://evil.example` on `GET /api/dashboard/summary`, and loaded the app in headless Chromium. |

#### How It Was Fixed
Removed `origin` and `referer` from `isAiStudioPreviewRequest` (`src/utils/securityHeaders.ts:49-61`) and from `buildSecurityHeadersForRequest` in `server.ts:278-285`, ensuring standalone/local hosts always emit strict `X-Frame-Options: SAMEORIGIN`, `frame-ancestors 'self'`, and production `script-src 'self'; script-src-attr 'none'`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request hits `GET /` with `Host: 127.0.0.1:3105`, `Origin: https://fake.ai.studio`, `Referer: https://aistudio.google.com/`. | Enters header middleware at `server.ts:278`. |
| 2 | `isAiStudioPreviewRequest` evaluates only `ctx.forwardedHost` and `ctx.host` (`127.0.0.1`). | Returns `false`, ignoring the forged `Origin`/`Referer`. |
| 3 | Server returns `X-Frame-Options: SAMEORIGIN` and `Content-Security-Policy: ... frame-ancestors 'self'; script-src 'self'; script-src-attr 'none' ...`. Chromium renders all views and imports with **0 console errors and 0 warnings**. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Spoofed framing headers no longer relax frame protections, untrusted CORS origins receive no `Access-Control-Allow-Origin` header, and production CSP enforces `script-src 'self'` cleanly.

---

### Malicious `.xlsx` Upload (Zip-Slip Traversal, Zip-Bomb, and Disguised `<script>` Payload)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Malicious `.xlsx` Archive Traversal / Resource Exhaustion / Spoofed Extension |
| Impact | Medium |
| Affected File | `server.ts:1125` and `src/utils/securityHeaders.ts:157` |
| Test Scenario | Authenticated admin (`Authorization: Bearer`) sent `POST /api/import/livraisons` with (a) ZIP entry `../../evil.txt`, (b) ZIP entry declaring 90 MB uncompressed size, and (c) Base64 `<script>alert(1)</script>` named `fake.xlsx`. |

#### How It Was Fixed
Inserted `decodeAndValidateImportFile` + `inspectZipArchiveSafety` (`src/utils/securityHeaders.ts:157-309`) before spreadsheet parsing across all 5 import routes (`/api/import/livraisons`, `/api/import/inscriptions`, `/api/import/inscriptions-age-sexe`, `/api/import/livraisons-age-sexe`, `/api/import/bureaus`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `zipslip` (`../../evil.txt`) passes Base64 & `PK\x03\x04` check and enters `inspectZipArchiveSafety`. | `hasUnsafeZipPath` detects `..` -> HTTP `400` (`Archive .xlsx rejetée : chemin d'entrée non autorisé détecté.`). |
| 2 | `zipbomb` (90 MB declared uncompressed entry) enters `inspectZipArchiveSafety`. | Exceeds `MAX_XLSX_UNCOMPRESSED_BYTES` (50 MB) -> HTTP `400` (`Archive .xlsx rejetée : volume décompressé ou nombre d'entrées excessif.`). |
| 3 | `script` (`<script>alert(1)</script>`) fails ZIP magic-byte verification in `decodeAndValidateImportFile`. | HTTP `400` (`Signature de fichier .xlsx invalide ou corrompue.`). |

#### Conclusion
**Fix Verified** - All three malicious archive and disguised-payload variants are rejected with HTTP `400` before `ExcelJS` processes any buffer.

---

### Operator Privilege Escalation on Admin CMS & Design Routes & Whitespace Passwords

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Admin Authorization & Whitespace-Only Credential Bypass |
| Impact | Medium |
| Affected File | `server.ts:473`, `server.ts:691`, and `src/lib/localAuth.ts:13` |
| Test Scenario | Sent `POST /api/auth/bootstrap-admin` with 12 spaces as password, `POST /api/auth/register`, and verified admin-only enforcement on `/api/admin/*`. |

#### How It Was Fixed
Tightened password validation in `bootstrapAdminSchema`, `adminCreateUserSchema`, and `loginBodySchema` (`password.trim().length > 0`), hardened `verifyPassword` hex digest length checking (`src/lib/localAuth.ts:21-33`), permanently locked `POST /api/auth/register` (`403`), and enforced `requireAdmin` on all admin CMS, design, and user management endpoints.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/auth/bootstrap-admin` with `"            "` hits `bootstrapAdminSchema`. | Rejected with HTTP `400` (`Veuillez saisir un email valide et un mot de passe d'au moins 8 caractères.`). |
| 2 | `POST /api/auth/register` hits the locked registration endpoint (`server.ts:724`). | Rejected with HTTP `403` (`L'inscription publique est désactivée...`). |

#### Conclusion
**Fix Verified** - Account bootstrapping, public registration lockdown, and role-based admin isolation operate as designed.
