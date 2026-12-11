import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  createCustomPage,
  deleteCustomPage,
  ensureSeeded,
  getDashboardData,
  getSiteConfig,
  importAgeSexBatch,
  importBureausBatch,
  importInscriptionsBatch,
  importLivraisonsBatch,
  isMemoryFallbackActive,
  listAuditLogs,
  listBureaus,
  listImportBatches,
  recordRegistrationAndDelivery,
  updateBureauStatus,
  updateCustomPage,
  updateSiteDesign,
} from './src/db/oniRepository.ts';
import { isSqlConfigured } from './src/db/memoryFallback.ts';
import {
  authenticateLocalUser,
  bootstrapInitialAdmin,
  createUserByAdmin,
  deleteUserByAdmin,
  deleteUserSession,
  getAuthBootstrapStatus,
  listUsersForAdmin,
  resetAdminAccounts,
  setUserActiveByAdmin,
} from './src/db/users.ts';
import {
  requireAdmin,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { sanitizeCsvCell } from './src/utils/oniMetrics.ts';
import {
  parseAgeSexRows,
  parseBureauRows,
  parseInscriptionRows,
  parseLivraisonRows,
} from './src/utils/oniImport.ts';
import { isOriginAllowed } from './src/utils/corsOrigin.ts';
import {
  buildSecurityHeadersForRequest,
  decodeAndValidateImportFile,
} from './src/utils/securityHeaders.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) {
    return process.argv[idx + 1].trim();
  }
  const eqPrefix = `${flag}=`;
  const eqArg = process.argv.find((arg) => arg.startsWith(eqPrefix));
  return eqArg ? eqArg.slice(eqPrefix.length).trim() : undefined;
}

const cliPort = Number(parseCliArg('--port'));
const PORT =
  Number.isInteger(cliPort) && cliPort > 0
    ? cliPort
    : Number(process.env.PORT) || 3000;
const HOST = parseCliArg('--host') || '0.0.0.0';
const distDir = path.resolve(__dirname, 'dist');
const hasDistBuild = fs.existsSync(path.join(distDir, 'index.html'));
const isStartLifecycle = process.env.npm_lifecycle_event === 'start';
const isExplicitProduction =
  process.env.NODE_ENV === 'production' || isStartLifecycle;
const isDevLifecycle =
  !isExplicitProduction &&
  (process.env.npm_lifecycle_event === 'dev' ||
    process.env.NODE_ENV === 'development' ||
    process.argv.some((arg) => arg === '--port' || arg.startsWith('--port=')));
const isProduction = isExplicitProduction || (!isDevLifecycle && hasDistBuild);

// Active SSE clients for real-time updates (bounded to avoid FD exhaustion)
const sseClients = new Set<Response>();
const MAX_SSE_CLIENTS = 200;

function broadcastRealtimeEvent(eventName: string, payload: Record<string, unknown>) {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(data);
    } catch {
      sseClients.delete(client);
    }
  }
}

function parseListQuery(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.length <= 80)
    .slice(0, 120);
}

const operationBodySchema = z.object({
  communeName: z.string().trim().min(2).max(100),
  deltaFemme: z.number().int().min(0).max(50000),
  deltaHomme: z.number().int().min(0).max(50000),
  deltaLivres: z.number().int().min(0).max(100000),
  note: z.string().trim().max(240).optional(),
});

const bureauUpdateSchema = z.object({
  status: z.enum(['active', 'maintenance', 'high_load']),
  stationsCount: z.number().int().min(1).max(60).optional(),
});

const bootstrapAdminSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z
    .string()
    .min(8)
    .max(128)
    .refine((v) => v.trim().length >= 8, {
      message: 'Le mot de passe doit contenir au moins 8 caractères non blancs.',
    }),
  name: z.string().trim().min(2).max(80).optional(),
});

const adminCreateUserSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z
    .string()
    .min(8)
    .max(128)
    .refine((v) => v.trim().length >= 8, {
      message: 'Le mot de passe doit contenir au moins 8 caractères non blancs.',
    }),
  name: z.string().trim().min(2).max(80).optional(),
  role: z.enum(['admin', 'operator']).default('operator'),
  isActive: z.boolean().default(true),
});

const adminUserStatusSchema = z.object({
  isActive: z.boolean(),
});

const loginBodySchema = z.object({
  email: z.string().trim().email().max(120),
  password: z
    .string()
    .min(1)
    .max(128)
    .refine((v) => v.trim().length > 0),
});

const importBodySchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  fileBase64: z.string().min(4).max(12_000_000),
  mode: z.enum(['replace', 'add']).default('replace'),
});

const hexColorSchema = z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/);

const titleSubtitlePairSchema = z.object({
  title: z.string().trim().min(1).max(90),
  subtitle: z.string().trim().max(140).default(''),
});

const designConfigSchema = z.object({
  appTitle: z.string().trim().min(2).max(60),
  appSubtitle: z.string().trim().min(1).max(80),
  bannerMessage: z.string().trim().max(220).default(''),
  dashboardTemplate: z
    .enum([
      'oni-classic',
      'finovate-dark',
      'fleet-dark',
      'quantro-gold',
      'civic-colorblock',
      'donezo-emerald',
    ])
    .default('oni-classic'),
  primaryColor: hexColorSchema,
  sidebarBgColor: hexColorSchema,
  accentColor: hexColorSchema,
  canvasBgColor: hexColorSchema,
  fontFamily: z.enum(['plus-jakarta', 'outfit', 'system']),
  cardRadius: z.enum(['sharp', 'rounded', 'soft']),
  builtinMenuLabels: z.object({
    inscriptions: z.string().trim().min(1).max(40),
    livraison: z.string().trim().min(1).max(40),
    bureaus: z.string().trim().min(1).max(40),
  }),
  builtinMenuSubtitles: z
    .object({
      inscriptions: z.string().trim().max(80).default(''),
      livraison: z.string().trim().max(80).default(''),
      bureaus: z.string().trim().max(80).default(''),
    })
    .optional(),
  hiddenBuiltinMenus: z
    .array(z.enum(['inscriptions', 'livraison', 'bureaus']))
    .max(3)
    .default([]),
  sectionTexts: z.record(z.string().trim().max(40), titleSubtitlePairSchema).optional(),
});

const customMenuIconSchema = z.enum([
  'file',
  'info',
  'bar-chart',
  'map',
  'shield',
  'users',
  'calendar',
  'megaphone',
]);

const customPageLayoutSchema = z.enum(['cards', 'editorial', 'split']);

const customPageBlockSchema = z.object({
  id: z.string().trim().min(1).max(40),
  heading: z.string().trim().min(1).max(100),
  body: z.string().trim().min(1).max(1200),
  badge: z.string().trim().max(40).optional(),
  metricValue: z.string().trim().max(40).optional(),
  metricLabel: z.string().trim().max(60).optional(),
});

const customPageCreateSchema = z.object({
  menuLabel: z.string().trim().min(2).max(40),
  slug: z.string().trim().max(48).optional(),
  icon: customMenuIconSchema.default('file'),
  title: z.string().trim().min(2).max(100),
  subtitle: z.string().trim().max(180).default(''),
  layout: customPageLayoutSchema.default('cards'),
  blocks: z.array(customPageBlockSchema).min(1).max(12),
  visible: z.boolean().default(true),
});

const customPageUpdateSchema = z.object({
  menuLabel: z.string().trim().min(2).max(40).optional(),
  icon: customMenuIconSchema.optional(),
  title: z.string().trim().min(2).max(100).optional(),
  subtitle: z.string().trim().max(180).optional(),
  layout: customPageLayoutSchema.optional(),
  blocks: z.array(customPageBlockSchema).min(1).max(12).optional(),
  visible: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  // Baseline security headers + strict CSP & clickjacking protection
  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      hsts: { maxAge: 31536000, includeSubDomains: true },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    })
  );

  const strictFrameProtection = process.env.STRICT_FRAME_PROTECTION === 'true';
  const isHmrEnabled = process.env.DISABLE_HMR !== 'true';
  app.use((req, res, next) => {
    const forwardedProto = (req.header('x-forwarded-proto') || '')
      .split(',')[0]
      ?.trim()
      .toLowerCase();
    const isHttps = req.secure || forwardedProto === 'https';

    const headers = buildSecurityHeadersForRequest(
      {
        host: req.header('host') || undefined,
        forwardedHost: req.header('x-forwarded-host') || undefined,
        strictFrameProtection,
      },
      {
        isProduction,
        isHmrEnabled,
        isHttps,
        strictFrameProtection,
      }
    );

    res.setHeader('Content-Security-Policy', headers.contentSecurityPolicy);
    res.setHeader('Permissions-Policy', headers.permissionsPolicy);
    if (headers.xFrameOptions) {
      res.setHeader('X-Frame-Options', headers.xFrameOptions);
    }
    next();
  });

  app.use('/api', (req, res, next) => {
    if (req.path !== '/dashboard/stream') {
      res.setHeader(
        'Cache-Control',
        'no-store, no-cache, must-revalidate, private'
      );
      res.setHeader('Pragma', 'no-cache');
    }
    res.setHeader('Vary', 'Origin, Authorization');
    next();
  });

  // Strict CORS origin check (supports multi-label Cloud Run URLs and same-host proxies without 500 errors)
  const allowedOrigins = new Set(
    [
      process.env.APP_URL,
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ].filter((v): v is string => Boolean(v))
  );

  app.use(
    cors((req, callback) => {
      const origin = req.header('Origin');
      const requestHost =
        req.header('x-forwarded-host') || req.header('host') || undefined;
      const allowed = isOriginAllowed({
        origin,
        requestHost,
        allowedOrigins,
      });

      callback(null, {
        origin: allowed,
        credentials: false,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
      });
    })
  );

  const defaultJsonParser = express.json({ limit: '64kb' });
  const importJsonParser = express.json({ limit: '12mb' });

  app.use('/api/import', importJsonParser);
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/import')) {
      return next();
    }
    return defaultJsonParser(req, res, next);
  });

  app.use(
    (
      err: unknown,
      _req: Request,
      res: Response,
      next: express.NextFunction
    ) => {
      if (
        err &&
        typeof err === 'object' &&
        'type' in err &&
        (err as { type?: string }).type === 'entity.too.large'
      ) {
        return res.status(413).json({
          error: 'Le fichier dépasse la limite maximale autorisée (12 Mo).',
        });
      }
      return next(err);
    }
  );

  const readLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 240,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Trop de requêtes. Veuillez réessayer dans un instant.' },
  });

  const writeLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Limite de modifications atteinte. Veuillez patienter.' },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Trop de tentatives de connexion. Veuillez patienter.' },
  });

  app.get('/api/health', async (_req: Request, res: Response) => {
    if (isSqlConfigured()) {
      await Promise.race([
        ensureSeeded().catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
    }
    const database =
      isSqlConfigured() && !isMemoryFallbackActive()
        ? 'postgresql'
        : 'memory-fallback';
    res.json({
      status: 'ok',
      database,
      timestamp: new Date().toISOString(),
    });
  });

  // Public read-only aggregate statistics endpoint (non-PII national/regional metrics)
  app.get('/api/dashboard/summary', readLimiter, async (req: Request, res: Response) => {
    try {
      const selectedDepts = parseListQuery(req.query.departements);
      const selectedCommunes = parseListQuery(req.query.communes);
      const search =
        typeof req.query.search === 'string' ? req.query.search.slice(0, 80) : '';

      const data = await getDashboardData(selectedDepts, selectedCommunes, search);
      res.setHeader('Cache-Control', 'no-store');
      res.json(data);
    } catch (error) {
      console.error('GET /api/dashboard/summary failed:', error);
      res.status(500).json({ error: 'Erreur lors du chargement des données ONI.' });
    }
  });

  // Public read-only bureaus endpoint
  app.get('/api/dashboard/bureaus', readLimiter, async (req: Request, res: Response) => {
    try {
      const dept =
        typeof req.query.departement === 'string' && req.query.departement.trim()
          ? req.query.departement.trim().slice(0, 60)
          : undefined;
      const items = await listBureaus(dept);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ bureaus: items });
    } catch (error) {
      console.error('GET /api/dashboard/bureaus failed:', error);
      res.status(500).json({ error: 'Erreur lors du chargement des bureaux ONI.' });
    }
  });

  // Public site configuration (design theme + visible custom pages/menus)
  app.get('/api/site-config', readLimiter, async (_req: Request, res: Response) => {
    try {
      const config = await getSiteConfig(false);
      res.setHeader('Cache-Control', 'no-store');
      res.json(config);
    } catch (error) {
      console.error('GET /api/site-config failed:', error);
      res.status(500).json({ error: 'Impossible de charger la configuration du portail.' });
    }
  });

  // Admin site configuration (includes hidden pages/menus for editing)
  app.get(
    '/api/admin/site-config',
    readLimiter,
    requireAuth,
    requireAdmin,
    async (_req: AuthRequest, res: Response) => {
      try {
        const config = await getSiteConfig(true);
        res.setHeader('Cache-Control', 'no-store');
        res.json(config);
      } catch (error) {
        console.error('GET /api/admin/site-config failed:', error);
        res.status(500).json({ error: 'Impossible de charger la configuration admin.' });
      }
    }
  );

  app.put(
    '/api/admin/design',
    writeLimiter,
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      const parsed = designConfigSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Paramètres de design invalides (vérifiez les couleurs hexadécimales et les libellés).',
        });
      }

      try {
        const design = await updateSiteDesign({
          design: parsed.data,
          userUid: req.user?.uid ?? 'unknown',
          userEmail: req.user?.email ?? 'admin@oni.gouv.ht',
        });

        broadcastRealtimeEvent('config_updated', {
          kind: 'design',
          timestamp: new Date().toISOString(),
        });

        return res.json({ design });
      } catch (error) {
        console.error('PUT /api/admin/design failed:', error);
        return res.status(500).json({ error: 'Échec de l\'enregistrement du design.' });
      }
    }
  );

  app.post(
    '/api/admin/pages',
    writeLimiter,
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      const parsed = customPageCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Veuillez renseigner un libellé de menu, un titre et au moins un bloc de contenu valide.',
        });
      }

      try {
        const result = await createCustomPage({
          ...parsed.data,
          userUid: req.user?.uid ?? 'unknown',
          userEmail: req.user?.email ?? 'admin@oni.gouv.ht',
        });

        if (result.conflict) {
          return res.status(409).json({
            error: 'Une page avec ce libellé ou identifiant existe déjà.',
          });
        }

        broadcastRealtimeEvent('config_updated', {
          kind: 'pages',
          pageId: result.page?.id,
          timestamp: new Date().toISOString(),
        });

        return res.status(201).json({ page: result.page });
      } catch (error) {
        console.error('POST /api/admin/pages failed:', error);
        return res.status(500).json({ error: 'Impossible de créer la page.' });
      }
    }
  );

  app.patch(
    '/api/admin/pages/:id',
    writeLimiter,
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      const pageId = Number(req.params.id);
      if (!Number.isInteger(pageId) || pageId <= 0) {
        return res.status(400).json({ error: 'Identifiant de page invalide.' });
      }

      const parsed = customPageUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Données de mise à jour invalides.' });
      }

      try {
        const updated = await updateCustomPage({
          id: pageId,
          ...parsed.data,
          userUid: req.user?.uid ?? 'unknown',
          userEmail: req.user?.email ?? 'admin@oni.gouv.ht',
        });

        if (!updated) {
          return res.status(404).json({ error: 'Page introuvable.' });
        }

        broadcastRealtimeEvent('config_updated', {
          kind: 'pages',
          pageId: updated.id,
          timestamp: new Date().toISOString(),
        });

        return res.json({ page: updated });
      } catch (error) {
        console.error('PATCH /api/admin/pages/:id failed:', error);
        return res.status(500).json({ error: 'Impossible de modifier la page.' });
      }
    }
  );

  app.delete(
    '/api/admin/pages/:id',
    writeLimiter,
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      const pageId = Number(req.params.id);
      if (!Number.isInteger(pageId) || pageId <= 0) {
        return res.status(400).json({ error: 'Identifiant de page invalide.' });
      }

      try {
        const removed = await deleteCustomPage({
          id: pageId,
          userUid: req.user?.uid ?? 'unknown',
          userEmail: req.user?.email ?? 'admin@oni.gouv.ht',
        });

        if (!removed) {
          return res.status(404).json({ error: 'Page introuvable.' });
        }

        broadcastRealtimeEvent('config_updated', {
          kind: 'pages',
          pageId,
          timestamp: new Date().toISOString(),
        });

        return res.json({ ok: true });
      } catch (error) {
        console.error('DELETE /api/admin/pages/:id failed:', error);
        return res.status(500).json({ error: 'Impossible de supprimer la page.' });
      }
    }
  );

  // Real-time Server-Sent Events stream
  app.get('/api/dashboard/stream', (req: Request, res: Response) => {
    if (sseClients.size >= MAX_SSE_CLIENTS) {
      return res.status(503).json({
        error: 'Capacité maximale de connexions temps réel atteinte.',
      });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(
      `event: connected\ndata: ${JSON.stringify({ timestamp: new Date().toISOString() })}\n\n`
    );
    sseClients.add(res);

    const cleanup = () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    };

    const heartbeat = setInterval(() => {
      try {
        res.write(
          `event: heartbeat\ndata: ${JSON.stringify({ timestamp: new Date().toISOString() })}\n\n`
        );
      } catch {
        cleanup();
      }
    }, 25000);

    req.on('close', cleanup);
    res.on('close', cleanup);
  });

  // Bootstrap status for first-run administrator setup
  app.get('/api/auth/bootstrap-status', readLimiter, async (_req: Request, res: Response) => {
    try {
      const status = await getAuthBootstrapStatus();
      res.setHeader('Cache-Control', 'no-store');
      return res.json(status);
    } catch (error) {
      console.error('GET /api/auth/bootstrap-status failed:', error);
      return res.status(500).json({ error: 'Impossible de vérifier l\'état d\'initialisation.' });
    }
  });

  // One-time initial administrator setup (locks permanently once an admin exists)
  app.post('/api/auth/bootstrap-admin', authLimiter, async (req: Request, res: Response) => {
    const parsed = bootstrapAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Veuillez saisir un email valide et un mot de passe d\'au moins 8 caractères.',
      });
    }

    try {
      const result = await bootstrapInitialAdmin({
        email: parsed.data.email,
        password: parsed.data.password,
        displayName: parsed.data.name ?? null,
      });

      if ('forbidden' in result) {
        return res.status(403).json({
          error: 'Un administrateur est déjà configuré. Seul l\'administrateur peut créer des comptes.',
        });
      }
      if ('conflict' in result) {
        return res.status(409).json({ error: 'Un compte existe déjà avec cet email.' });
      }

      res.setHeader('Cache-Control', 'no-store');
      return res.status(201).json(result);
    } catch (error) {
      console.error('POST /api/auth/bootstrap-admin failed:', error);
      return res.status(500).json({ error: 'Impossible de créer le compte administrateur.' });
    }
  });

  // Public self-registration is disabled: only administrators may create accounts
  app.post('/api/auth/register', authLimiter, (_req: Request, res: Response) => {
    return res.status(403).json({
      error: 'L\'inscription publique est désactivée. Seul l\'administrateur peut créer des comptes.',
    });
  });

  app.post('/api/auth/login', authLimiter, async (req: Request, res: Response) => {
    const parsed = loginBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Email ou mot de passe invalide.' });
    }

    try {
      const result = await authenticateLocalUser({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (result.status === 'invalid') {
        return res.status(401).json({ error: 'Identifiants incorrects.' });
      }
      if (result.status === 'inactive') {
        return res.status(403).json({
          error: 'Ce compte est désactivé. Contactez l\'administrateur.',
        });
      }

      res.setHeader('Cache-Control', 'no-store');
      return res.json({ user: result.user, token: result.token });
    } catch (error) {
      console.error('POST /api/auth/login failed:', error);
      return res.status(500).json({ error: 'Erreur lors de la connexion.' });
    }
  });

  app.post('/api/auth/logout', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (req.sessionToken) {
        await deleteUserSession(req.sessionToken);
      }
      return res.json({ ok: true });
    } catch (error) {
      console.error('POST /api/auth/logout failed:', error);
      return res.status(500).json({ error: 'Erreur lors de la déconnexion.' });
    }
  });

  // Protected operator endpoints (PostgreSQL session Bearer token required)
  app.get('/api/auth/me', readLimiter, requireAuth, (req: AuthRequest, res: Response) => {
    res.json({
      uid: req.user?.uid,
      email: req.user?.email,
      name: req.user?.name ?? null,
      role: req.user?.role ?? 'operator',
      isActive: req.user?.isActive ?? true,
      dbUserId: req.dbUserId ?? null,
    });
  });

  // Strictly Admin-Only Account Management (create, list, activate/deactivate, delete)
  app.get(
    '/api/admin/users',
    readLimiter,
    requireAuth,
    requireAdmin,
    async (_req: AuthRequest, res: Response) => {
      try {
        const accounts = await listUsersForAdmin();
        res.setHeader('Cache-Control', 'no-store');
        return res.json({ users: accounts });
      } catch (error) {
        console.error('GET /api/admin/users failed:', error);
        return res.status(500).json({ error: 'Impossible de charger la liste des comptes.' });
      }
    }
  );

  app.post(
    '/api/admin/users',
    writeLimiter,
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      const parsed = adminCreateUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Données invalides (email valide et mot de passe d\'au moins 8 caractères requis).',
        });
      }

      try {
        const result = await createUserByAdmin({
          email: parsed.data.email,
          password: parsed.data.password,
          displayName: parsed.data.name ?? null,
          role: parsed.data.role,
          isActive: parsed.data.isActive,
          actorUid: req.user?.uid ?? 'unknown',
          actorEmail: req.user?.email ?? 'admin@oni.gouv.ht',
        });

        if ('conflict' in result) {
          return res.status(409).json({
            error: 'Un compte existe déjà avec cet email.',
          });
        }

        broadcastRealtimeEvent('users_updated', {
          action: 'created',
          userId: result.user.id,
          timestamp: new Date().toISOString(),
        });

        res.setHeader('Cache-Control', 'no-store');
        return res.status(201).json({ user: result.user });
      } catch (error) {
        console.error('POST /api/admin/users failed:', error);
        return res.status(500).json({ error: 'Impossible de créer le compte.' });
      }
    }
  );

  app.patch(
    '/api/admin/users/:id/status',
    writeLimiter,
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      const targetUserId = Number(req.params.id);
      if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
        return res.status(400).json({ error: 'Identifiant de compte invalide.' });
      }

      const parsed = adminUserStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Statut actif/désactivé invalide.' });
      }

      try {
        const result = await setUserActiveByAdmin({
          targetUserId,
          isActive: parsed.data.isActive,
          actorUserId: req.dbUserId ?? req.user?.id ?? 0,
          actorUid: req.user?.uid ?? 'unknown',
          actorEmail: req.user?.email ?? 'admin@oni.gouv.ht',
        });

        if ('notFound' in result) {
          return res.status(404).json({ error: 'Compte introuvable.' });
        }
        if ('error' in result) {
          return res.status(400).json({ error: result.error });
        }

        broadcastRealtimeEvent('users_updated', {
          action: parsed.data.isActive ? 'activated' : 'deactivated',
          userId: result.user.id,
          timestamp: new Date().toISOString(),
        });

        return res.json({ user: result.user });
      } catch (error) {
        console.error('PATCH /api/admin/users/:id/status failed:', error);
        return res.status(500).json({ error: 'Impossible de modifier le statut du compte.' });
      }
    }
  );

  app.delete(
    '/api/admin/users/:id',
    writeLimiter,
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      const targetUserId = Number(req.params.id);
      if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
        return res.status(400).json({ error: 'Identifiant de compte invalide.' });
      }

      try {
        const result = await deleteUserByAdmin({
          targetUserId,
          actorUserId: req.dbUserId ?? req.user?.id ?? 0,
          actorUid: req.user?.uid ?? 'unknown',
          actorEmail: req.user?.email ?? 'admin@oni.gouv.ht',
        });

        if ('notFound' in result) {
          return res.status(404).json({ error: 'Compte introuvable.' });
        }
        if ('error' in result) {
          return res.status(400).json({ error: result.error });
        }

        broadcastRealtimeEvent('users_updated', {
          action: 'deleted',
          userId: targetUserId,
          timestamp: new Date().toISOString(),
        });

        return res.json({ ok: true });
      } catch (error) {
        console.error('DELETE /api/admin/users/:id failed:', error);
        return res.status(500).json({ error: 'Impossible de supprimer le compte.' });
      }
    }
  );

  app.post(
    '/api/admin/reset-admin',
    writeLimiter,
    requireAuth,
    requireAdmin,
    async (req: AuthRequest, res: Response) => {
      try {
        const result = await resetAdminAccounts({
          actorUid: req.user?.uid ?? 'unknown',
          actorEmail: req.user?.email ?? 'admin@oni.gouv.ht',
        });

        broadcastRealtimeEvent('users_updated', {
          action: 'reset_admin',
          timestamp: new Date().toISOString(),
        });

        res.setHeader('Cache-Control', 'no-store');
        return res.json({ ok: true, ...result });
      } catch (error) {
        console.error('POST /api/admin/reset-admin failed:', error);
        return res.status(500).json({
          error: 'Impossible de réinitialiser le compte administrateur.',
        });
      }
    }
  );

  app.post(
    '/api/operations',
    writeLimiter,
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      const parsed = operationBodySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Données invalides pour l\'enregistrement.',
          details: parsed.error.issues.map((i) => i.message),
        });
      }

      const { communeName, deltaFemme, deltaHomme, deltaLivres, note } = parsed.data;
      if (deltaFemme === 0 && deltaHomme === 0 && deltaLivres === 0) {
        return res.status(400).json({
          error: 'Veuillez saisir au moins une inscription ou une livraison (> 0).',
        });
      }

      try {
        const updated = await recordRegistrationAndDelivery({
          communeName,
          deltaFemme,
          deltaHomme,
          deltaLivres,
          userUid: req.user?.uid ?? 'unknown',
          userEmail: req.user?.email ?? 'operator@oni.gouv.ht',
          note,
        });

        if (!updated) {
          return res.status(404).json({ error: 'Commune introuvable dans la base SQL.' });
        }

        broadcastRealtimeEvent('stats_updated', {
          communeName: updated.name,
          departementCode: updated.departementCode,
          timestamp: new Date().toISOString(),
        });

        res.status(201).json({ commune: updated });
      } catch (error) {
        console.error('POST /api/operations failed:', error);
        res.status(500).json({ error: 'Échec de la mise à jour en base de données.' });
      }
    }
  );

  app.patch(
    '/api/bureaus/:id',
    writeLimiter,
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      const bureauId = Number(req.params.id);
      if (!Number.isInteger(bureauId) || bureauId <= 0) {
        return res.status(400).json({ error: 'Identifiant de bureau invalide.' });
      }

      const parsed = bureauUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Paramètres de mise à jour invalides.' });
      }

      try {
        const updated = await updateBureauStatus({
          bureauId,
          status: parsed.data.status,
          stationsCount: parsed.data.stationsCount,
          userUid: req.user?.uid ?? 'unknown',
          userEmail: req.user?.email ?? 'operator@oni.gouv.ht',
        });

        if (!updated) {
          return res.status(404).json({ error: 'Bureau introuvable.' });
        }

        broadcastRealtimeEvent('bureaus_updated', {
          bureauId: updated.id,
          status: updated.status,
          timestamp: new Date().toISOString(),
        });

        res.json({ bureau: updated });
      } catch (error) {
        console.error('PATCH /api/bureaus/:id failed:', error);
        res.status(500).json({ error: 'Impossible de mettre à jour le bureau.' });
      }
    }
  );

  app.get(
    '/api/audit-logs',
    readLimiter,
    requireAuth,
    async (_req: AuthRequest, res: Response) => {
      try {
        const logs = await listAuditLogs(30);
        res.json({ logs });
      } catch (error) {
        console.error('GET /api/audit-logs failed:', error);
        res.status(500).json({ error: 'Erreur lors de la lecture du journal d\'audit.' });
      }
    }
  );

  app.get(
    '/api/export/csv',
    readLimiter,
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const selectedDepts = parseListQuery(req.query.departements);
        const selectedCommunes = parseListQuery(req.query.communes);
        const { summary } = await getDashboardData(selectedDepts, selectedCommunes, '');

        const header = [
          'Departement',
          'Commune',
          'Femme',
          'Homme',
          'Total_Inscrits',
          'Total_Livres',
          'Non_Livres',
        ].join(',');

        const lines = summary.communes.map((c) =>
          [
            sanitizeCsvCell(c.departementCode),
            sanitizeCsvCell(c.name),
            sanitizeCsvCell(c.femmeCount),
            sanitizeCsvCell(c.hommeCount),
            sanitizeCsvCell(c.totalInscrits),
            sanitizeCsvCell(c.totalLivres),
            sanitizeCsvCell(Math.max(0, c.totalInscrits - c.totalLivres)),
          ].join(',')
        );

        const csv = [header, ...lines].join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="oni-statistiques.csv"'
        );
        res.send(csv);
      } catch (error) {
        console.error('GET /api/export/csv failed:', error);
        res.status(500).json({ error: 'Erreur lors de l\'export CSV.' });
      }
    }
  );

  app.post(
    '/api/import/livraisons',
    writeLimiter,
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      const parsedBody = importBodySchema.safeParse(req.body);
      if (!parsedBody.success) {
        return res.status(400).json({
          error: 'Requête d\'importation invalide (nom de fichier ou contenu manquant).',
        });
      }

      try {
        const fileCheck = decodeAndValidateImportFile({
          fileName: parsedBody.data.fileName,
          fileBase64: parsedBody.data.fileBase64,
        });
        if (fileCheck.ok === false) {
          return res.status(400).json({ error: fileCheck.error });
        }

        const { extractSheetRowsFromBuffer } = await import(
          './src/utils/oniSpreadsheet.ts'
        );
        const rawRows = await extractSheetRowsFromBuffer(
          fileCheck.buffer,
          fileCheck.fileName
        );
        const parsedSheet = parseLivraisonRows(rawRows);

        const batch = await importLivraisonsBatch({
          parsed: parsedSheet,
          mode: parsedBody.data.mode,
          fileName: fileCheck.fileName,
          userUid: req.user?.uid ?? 'unknown',
          userEmail: req.user?.email ?? 'operator@oni.gouv.ht',
        });

        broadcastRealtimeEvent('stats_updated', {
          importType: 'livraisons',
          batchId: batch.id,
          timestamp: new Date().toISOString(),
        });

        return res.status(201).json({ batch });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Impossible de traiter le fichier de livraisons.';
        if (
          message.includes('En-têtes') ||
          message.includes('Format') ||
          message.includes('vide') ||
          message.includes('Ligne') ||
          message.includes('limite') ||
          message.includes('exploitable') ||
          message.includes('binaire .xls') ||
          message.includes('classeur')
        ) {
          return res.status(400).json({ error: message });
        }
        console.error('POST /api/import/livraisons failed:', error);
        return res.status(500).json({
          error: 'Erreur serveur lors de l\'importation des livraisons.',
        });
      }
    }
  );

  app.post(
    '/api/import/inscriptions',
    writeLimiter,
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      const parsedBody = importBodySchema.safeParse(req.body);
      if (!parsedBody.success) {
        return res.status(400).json({
          error: 'Requête d\'importation invalide (nom de fichier ou contenu manquant).',
        });
      }

      try {
        const fileCheck = decodeAndValidateImportFile({
          fileName: parsedBody.data.fileName,
          fileBase64: parsedBody.data.fileBase64,
        });
        if (fileCheck.ok === false) {
          return res.status(400).json({ error: fileCheck.error });
        }

        const { extractSheetRowsFromBuffer } = await import(
          './src/utils/oniSpreadsheet.ts'
        );
        const rawRows = await extractSheetRowsFromBuffer(
          fileCheck.buffer,
          fileCheck.fileName
        );
        const parsedSheet = parseInscriptionRows(rawRows);

        const batch = await importInscriptionsBatch({
          parsed: parsedSheet,
          mode: parsedBody.data.mode,
          fileName: fileCheck.fileName,
          userUid: req.user?.uid ?? 'unknown',
          userEmail: req.user?.email ?? 'operator@oni.gouv.ht',
        });

        broadcastRealtimeEvent('stats_updated', {
          importType: 'inscriptions',
          batchId: batch.id,
          timestamp: new Date().toISOString(),
        });

        return res.status(201).json({ batch });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Impossible de traiter le fichier d\'inscriptions.';
        if (
          message.includes('En-têtes') ||
          message.includes('Format') ||
          message.includes('vide') ||
          message.includes('Ligne') ||
          message.includes('limite') ||
          message.includes('exploitable') ||
          message.includes('binaire .xls') ||
          message.includes('classeur')
        ) {
          return res.status(400).json({ error: message });
        }
        console.error('POST /api/import/inscriptions failed:', error);
        return res.status(500).json({
          error: 'Erreur serveur lors de l\'importation des inscriptions.',
        });
      }
    }
  );

  app.post(
    '/api/import/bureaus',
    writeLimiter,
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      const parsedBody = importBodySchema.safeParse(req.body);
      if (!parsedBody.success) {
        return res.status(400).json({
          error: 'Requête d\'importation invalide (nom de fichier ou contenu manquant).',
        });
      }

      try {
        const fileCheck = decodeAndValidateImportFile({
          fileName: parsedBody.data.fileName,
          fileBase64: parsedBody.data.fileBase64,
        });
        if (fileCheck.ok === false) {
          return res.status(400).json({ error: fileCheck.error });
        }

        const { extractSheetRowsFromBuffer } = await import(
          './src/utils/oniSpreadsheet.ts'
        );
        const rawRows = await extractSheetRowsFromBuffer(
          fileCheck.buffer,
          fileCheck.fileName
        );
        const parsedSheet = parseBureauRows(rawRows);

        const batch = await importBureausBatch({
          parsed: parsedSheet,
          mode: parsedBody.data.mode,
          fileName: fileCheck.fileName,
          userUid: req.user?.uid ?? 'unknown',
          userEmail: req.user?.email ?? 'operator@oni.gouv.ht',
        });

        broadcastRealtimeEvent('bureaus_updated', {
          importType: 'bureaus',
          batchId: batch.id,
          timestamp: new Date().toISOString(),
        });

        return res.status(201).json({ batch });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Impossible de traiter le fichier des bureaux.';
        if (
          message.includes('En-têtes') ||
          message.includes('Format') ||
          message.includes('vide') ||
          message.includes('Ligne') ||
          message.includes('limite') ||
          message.includes('exploitable') ||
          message.includes('binaire .xls') ||
          message.includes('classeur') ||
          message.includes('bureau')
        ) {
          return res.status(400).json({ error: message });
        }
        console.error('POST /api/import/bureaus failed:', error);
        return res.status(500).json({
          error: 'Erreur serveur lors de l\'importation des bureaux.',
        });
      }
    }
  );

  app.post(
    '/api/import/inscriptions-age-sexe',
    writeLimiter,
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      const parsedBody = importBodySchema.safeParse(req.body);
      if (!parsedBody.success) {
        return res.status(400).json({
          error: "Requête d'importation invalide (nom de fichier ou contenu manquant).",
        });
      }

      try {
        const fileCheck = decodeAndValidateImportFile({
          fileName: parsedBody.data.fileName,
          fileBase64: parsedBody.data.fileBase64,
        });
        if (fileCheck.ok === false) {
          return res.status(400).json({ error: fileCheck.error });
        }

        const { extractSheetRowsFromBuffer } = await import(
          './src/utils/oniSpreadsheet.ts'
        );
        const rawRows = await extractSheetRowsFromBuffer(
          fileCheck.buffer,
          fileCheck.fileName
        );
        const parsedSheet = parseAgeSexRows(rawRows, 'inscriptions_age_sexe');

        const batch = await importAgeSexBatch({
          parsed: parsedSheet,
          mode: parsedBody.data.mode,
          fileName: fileCheck.fileName,
          userUid: req.user?.uid ?? 'unknown',
          userEmail: req.user?.email ?? 'operator@oni.gouv.ht',
        });

        broadcastRealtimeEvent('stats_updated', {
          importType: 'inscriptions_age_sexe',
          batchId: batch.id,
          timestamp: new Date().toISOString(),
        });

        return res.status(201).json({ batch });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Impossible de traiter le fichier d'inscriptions par tranche d'âge.";
        if (
          message.includes('En-têtes') ||
          message.includes('Format') ||
          message.includes('vide') ||
          message.includes('Ligne') ||
          message.includes('limite') ||
          message.includes('exploitable') ||
          message.includes('binaire .xls') ||
          message.includes('classeur')
        ) {
          return res.status(400).json({ error: message });
        }
        console.error('POST /api/import/inscriptions-age-sexe failed:', error);
        return res.status(500).json({
          error: "Erreur serveur lors de l'importation par tranche d'âge et sexe.",
        });
      }
    }
  );

  app.post(
    '/api/import/livraisons-age-sexe',
    writeLimiter,
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      const parsedBody = importBodySchema.safeParse(req.body);
      if (!parsedBody.success) {
        return res.status(400).json({
          error: "Requête d'importation invalide (nom de fichier ou contenu manquant).",
        });
      }

      try {
        const fileCheck = decodeAndValidateImportFile({
          fileName: parsedBody.data.fileName,
          fileBase64: parsedBody.data.fileBase64,
        });
        if (fileCheck.ok === false) {
          return res.status(400).json({ error: fileCheck.error });
        }

        const { extractSheetRowsFromBuffer } = await import(
          './src/utils/oniSpreadsheet.ts'
        );
        const rawRows = await extractSheetRowsFromBuffer(
          fileCheck.buffer,
          fileCheck.fileName
        );
        const parsedSheet = parseAgeSexRows(rawRows, 'livraisons_age_sexe');

        const batch = await importAgeSexBatch({
          parsed: parsedSheet,
          mode: parsedBody.data.mode,
          fileName: fileCheck.fileName,
          userUid: req.user?.uid ?? 'unknown',
          userEmail: req.user?.email ?? 'operator@oni.gouv.ht',
        });

        broadcastRealtimeEvent('stats_updated', {
          importType: 'livraisons_age_sexe',
          batchId: batch.id,
          timestamp: new Date().toISOString(),
        });

        return res.status(201).json({ batch });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Impossible de traiter le fichier de livraisons par tranche d'âge.";
        if (
          message.includes('En-têtes') ||
          message.includes('Format') ||
          message.includes('vide') ||
          message.includes('Ligne') ||
          message.includes('limite') ||
          message.includes('exploitable') ||
          message.includes('binaire .xls') ||
          message.includes('classeur')
        ) {
          return res.status(400).json({ error: message });
        }
        console.error('POST /api/import/livraisons-age-sexe failed:', error);
        return res.status(500).json({
          error: "Erreur serveur lors de l'importation par tranche d'âge et sexe.",
        });
      }
    }
  );

  app.get(
    '/api/import/batches',
    readLimiter,
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const rawType = typeof req.query.type === 'string' ? req.query.type : undefined;
        const filterType =
          rawType === 'livraisons' ||
          rawType === 'inscriptions' ||
          rawType === 'bureaus' ||
          rawType === 'inscriptions_age_sexe' ||
          rawType === 'livraisons_age_sexe'
            ? rawType
            : undefined;
        const batches = await listImportBatches(15, filterType);
        res.setHeader('Cache-Control', 'no-store');
        return res.json({ batches });
      } catch (error) {
        console.error('GET /api/import/batches failed:', error);
        return res.status(500).json({
          error: 'Erreur lors du chargement de l\'historique des imports.',
        });
      }
    }
  );

  app.get(
    '/api/import/template/:type',
    readLimiter,
    async (req: Request, res: Response) => {
      const type = req.params.type;
      if (
        type !== 'livraisons' &&
        type !== 'inscriptions' &&
        type !== 'bureaus' &&
        type !== 'inscriptions-age-sexe' &&
        type !== 'livraisons-age-sexe'
      ) {
        return res.status(400).json({ error: 'Type de modèle invalide.' });
      }

      try {
        const { buildTemplateWorkbook } = await import(
          './src/utils/oniSpreadsheet.ts'
        );
        const buffer = await buildTemplateWorkbook(type);
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="modele-oni-${type}.xlsx"`
        );
        return res.send(buffer);
      } catch (error) {
        console.error('GET /api/import/template failed:', error);
        return res.status(500).json({
          error: 'Impossible de générer le modèle Excel.',
        });
      }
    }
  );

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API introuvable.' });
  });

  const httpServer = http.createServer(app);

  if (isProduction && hasDistBuild) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
          hmr: process.env.DISABLE_HMR !== 'true',
        },
        appType: 'spa',
      })
    );
    vitePromise.catch((err) => {
      console.error('Fatal Vite initialization error:', err);
      process.exit(1);
    });
    app.use(async (req: Request, res: Response, next: express.NextFunction) => {
      try {
        const vite = await vitePromise;
        return vite.middlewares(req, res, next);
      } catch (err) {
        return next(err);
      }
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`ONI Dashboard server running on http://${HOST}:${PORT}`);
  });

  const shutdown = () => {
    for (const client of sseClients) {
      try {
        client.end();
      } catch {
        // Ignore closed SSE stream errors during shutdown
      }
    }
    sseClients.clear();
    httpServer.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

createApp().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
