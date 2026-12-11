import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  ageSexDemographics,
  auditLogs,
  bureaus,
  communes,
  customPages,
  departements,
  importBatches,
  siteSettings,
} from './schema.ts';
import {
  SEED_AGE_SEX_DEMOGRAPHICS,
  SEED_BUREAUS,
  SEED_COMMUNES,
  SEED_DEPARTEMENTS,
} from './seedData.ts';
import {
  aggregateDashboardStats,
  computeDeliveryRate,
  type AgeSexDemographicDto,
  type BureauDto,
  type CommuneDto,
  type DashboardSummary,
  type DepartementDto,
  type ImportBatchDto,
  type ImportType,
} from '../utils/oniMetrics.ts';
import type {
  ImportMode,
  ParsedAgeSexResult,
  ParsedBureauResult,
  ParsedInscriptionResult,
  ParsedLivraisonResult,
} from '../utils/oniImport.ts';
import {
  DEFAULT_SITE_DESIGN,
  mergeDesignConfig,
  slugifyMenuLabel,
  type CustomMenuIcon,
  type CustomPageBlock,
  type CustomPageDto,
  type CustomPageLayout,
  type SiteConfigPayload,
  type SiteDesignConfig,
} from '../utils/siteConfig.ts';
import {
  isSqlConfigured,
  isSqlUnavailableError,
  memoryCreateCustomPage,
  memoryDeleteCustomPage,
  memoryGetDashboardData,
  memoryGetSiteConfig,
  memoryImportAgeSexBatch,
  memoryImportBureausBatch,
  memoryImportInscriptionsBatch,
  memoryImportLivraisonsBatch,
  memoryListAuditLogs,
  memoryListBureaus,
  memoryListImportBatches,
  memoryRecordRegistrationAndDelivery,
  memoryUpdateBureauStatus,
  memoryUpdateCustomPage,
  memoryUpdateSiteDesign,
  resolveFallbackCoords,
} from './memoryFallback.ts';

let seedPromise: Promise<void> | null = null;
let memoryFallbackActive = !isSqlConfigured();

export function isMemoryFallbackActive(): boolean {
  return memoryFallbackActive;
}

function isTransientConnectionError(error: unknown): boolean {
  const visited = new Set<unknown>();
  let curr: unknown = error;
  while (curr && typeof curr === 'object' && !visited.has(curr)) {
    visited.add(curr);
    const errObj = curr as { code?: unknown; message?: unknown; cause?: unknown };
    const code = typeof errObj.code === 'string' ? errObj.code : '';
    const msg = typeof errObj.message === 'string' ? errObj.message.toLowerCase() : '';
    if (
      code === 'ETIMEDOUT' ||
      code === 'ECONNRESET' ||
      code === 'EPIPE' ||
      code === '57P01' ||
      code === '57P03' ||
      code === '08001' ||
      code === '08003' ||
      code === '08006' ||
      msg.includes('connection terminated') ||
      msg.includes('connection timeout') ||
      msg.includes('terminating connection') ||
      msg.includes('server closed the connection')
    ) {
      return true;
    }
    curr = errObj.cause;
  }
  return false;
}

async function withDbRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts && isTransientConnectionError(error)) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 750));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

export async function ensureSeeded(): Promise<void> {
  if (memoryFallbackActive) return;
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        await withDbRetry(async () => {
        const schemaCheck = await db.execute(sql`
          SELECT
            to_regclass('public.users') IS NOT NULL AS has_users,
            to_regclass('public.sessions') IS NOT NULL AS has_sessions,
            to_regclass('public.departements') IS NOT NULL AS has_departements,
            to_regclass('public.communes') IS NOT NULL AS has_communes,
            to_regclass('public.bureaus') IS NOT NULL AS has_bureaus,
            to_regclass('public.audit_logs') IS NOT NULL AS has_audit_logs,
            to_regclass('public.import_batches') IS NOT NULL AS has_import_batches,
            to_regclass('public.site_settings') IS NOT NULL AS has_site_settings,
            to_regclass('public.custom_pages') IS NOT NULL AS has_custom_pages,
            to_regclass('public.age_sex_demographics') IS NOT NULL AS has_age_sex_demographics,
            EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'users'
                AND column_name = 'password_hash'
            ) AS has_password_hash,
            EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'users'
                AND column_name = 'is_active'
            ) AS has_is_active,
            EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'communes'
                AND column_name = 'cod_commune'
            ) AS has_cod_commune,
            EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public'
                AND table_name = 'bureaus'
                AND column_name = 'operating_hours'
            ) AS has_bureau_contact
        `);

        const status = schemaCheck.rows?.[0] as Record<string, boolean> | undefined;
        const schemaReady =
          status?.has_users &&
          status?.has_sessions &&
          status?.has_departements &&
          status?.has_communes &&
          status?.has_bureaus &&
          status?.has_audit_logs &&
          status?.has_import_batches &&
          status?.has_site_settings &&
          status?.has_custom_pages &&
          status?.has_age_sex_demographics &&
          status?.has_password_hash &&
          status?.has_is_active &&
          status?.has_cod_commune &&
          status?.has_bureau_contact;

        if (!schemaReady) {
          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS users (
              id serial PRIMARY KEY,
              uid text NOT NULL UNIQUE,
              email text NOT NULL,
              display_name text,
              password_hash text,
              role text NOT NULL DEFAULT 'operator',
              is_active boolean NOT NULL DEFAULT true,
              created_at timestamp NOT NULL DEFAULT now(),
              last_login_at timestamp NOT NULL DEFAULT now()
            );
          `);

          if (!status?.has_password_hash) {
            await db.execute(sql`
              ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash text;
            `);
          }
          if (!status?.has_is_active) {
            await db.execute(sql`
              ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
            `);
          }

          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS sessions (
              id serial PRIMARY KEY,
              user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              token_hash text NOT NULL UNIQUE,
              expires_at timestamp NOT NULL,
              created_at timestamp NOT NULL DEFAULT now()
            );
          `);

          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS departements (
              id serial PRIMARY KEY,
              code text NOT NULL UNIQUE,
              label text NOT NULL,
              livraison_label text NOT NULL,
              category text NOT NULL DEFAULT 'national',
              color_donut text NOT NULL,
              color_treemap text NOT NULL,
              sort_order integer NOT NULL DEFAULT 0
            );
          `);

          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS communes (
              id serial PRIMARY KEY,
              departement_code text NOT NULL REFERENCES departements(code),
              cod_departement text,
              cod_commune text,
              name text NOT NULL UNIQUE,
              femme_count integer NOT NULL DEFAULT 0,
              homme_count integer NOT NULL DEFAULT 0,
              total_inscrits integer NOT NULL DEFAULT 0,
              total_livres integer NOT NULL DEFAULT 0,
              latitude double precision NOT NULL,
              longitude double precision NOT NULL,
              updated_at timestamp NOT NULL DEFAULT now()
            );
          `);

          if (!status?.has_cod_commune) {
            await db.execute(sql`
              ALTER TABLE communes
                ADD COLUMN IF NOT EXISTS cod_departement text,
                ADD COLUMN IF NOT EXISTS cod_commune text;
            `);
          }

          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS bureaus (
              id serial PRIMARY KEY,
              code text NOT NULL UNIQUE,
              name text NOT NULL,
              departement_code text NOT NULL REFERENCES departements(code),
              commune_name text NOT NULL,
              address text NOT NULL,
              operating_hours text,
              contact_person text,
              phone text,
              status text NOT NULL DEFAULT 'active',
              stations_count integer NOT NULL DEFAULT 4,
              daily_capacity integer NOT NULL DEFAULT 250,
              today_inscriptions integer NOT NULL DEFAULT 0,
              today_deliveries integer NOT NULL DEFAULT 0,
              latitude double precision NOT NULL,
              longitude double precision NOT NULL,
              updated_at timestamp NOT NULL DEFAULT now()
            );
          `);

          if (!status?.has_bureau_contact) {
            await db.execute(sql`
              ALTER TABLE bureaus
                ADD COLUMN IF NOT EXISTS operating_hours text,
                ADD COLUMN IF NOT EXISTS contact_person text,
                ADD COLUMN IF NOT EXISTS phone text;
            `);
          }

          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS audit_logs (
              id serial PRIMARY KEY,
              user_uid text NOT NULL,
              user_email text NOT NULL,
              action text NOT NULL,
              target_type text NOT NULL,
              target_name text NOT NULL,
              delta_femme integer NOT NULL DEFAULT 0,
              delta_homme integer NOT NULL DEFAULT 0,
              delta_livres integer NOT NULL DEFAULT 0,
              details text NOT NULL,
              created_at timestamp NOT NULL DEFAULT now()
            );
          `);

          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS import_batches (
              id serial PRIMARY KEY,
              import_type text NOT NULL,
              mode text NOT NULL DEFAULT 'replace',
              file_name text NOT NULL,
              rows_processed integer NOT NULL DEFAULT 0,
              communes_affected integer NOT NULL DEFAULT 0,
              total_quantity integer NOT NULL DEFAULT 0,
              user_uid text NOT NULL,
              user_email text NOT NULL,
              warnings text NOT NULL DEFAULT '[]',
              created_at timestamp NOT NULL DEFAULT now()
            );
          `);

          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS site_settings (
              id serial PRIMARY KEY,
              key text NOT NULL UNIQUE,
              config_json text NOT NULL,
              updated_by text NOT NULL DEFAULT 'system@oni.gouv.ht',
              updated_at timestamp NOT NULL DEFAULT now()
            );
          `);

          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS custom_pages (
              id serial PRIMARY KEY,
              slug text NOT NULL UNIQUE,
              menu_label text NOT NULL,
              icon text NOT NULL DEFAULT 'file',
              title text NOT NULL,
              subtitle text NOT NULL DEFAULT '',
              layout text NOT NULL DEFAULT 'cards',
              blocks_json text NOT NULL DEFAULT '[]',
              visible boolean NOT NULL DEFAULT true,
              sort_order integer NOT NULL DEFAULT 0,
              created_at timestamp NOT NULL DEFAULT now(),
              updated_at timestamp NOT NULL DEFAULT now()
            );
          `);

          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS age_sex_demographics (
              id serial PRIMARY KEY,
              age_group text NOT NULL UNIQUE,
              femme_inscrits integer NOT NULL DEFAULT 0,
              homme_inscrits integer NOT NULL DEFAULT 0,
              femme_livres integer NOT NULL DEFAULT 0,
              homme_livres integer NOT NULL DEFAULT 0,
              sort_order integer NOT NULL DEFAULT 0,
              updated_at timestamp NOT NULL DEFAULT now()
            );
          `);
        }

        const existing = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(departements);

        if ((existing[0]?.count ?? 0) === 0) {
          await db.transaction(async (tx) => {
            await tx
              .insert(departements)
              .values(SEED_DEPARTEMENTS)
              .onConflictDoNothing();

            await tx
              .insert(communes)
              .values(
                SEED_COMMUNES.map((c) => ({
                  departementCode: c.departementCode,
                  name: c.name,
                  femmeCount: c.femmeCount,
                  hommeCount: c.hommeCount,
                  totalInscrits: c.femmeCount + c.hommeCount,
                  totalLivres: c.totalLivres,
                  latitude: c.latitude,
                  longitude: c.longitude,
                }))
              )
              .onConflictDoNothing();

            await tx
              .insert(bureaus)
              .values(SEED_BUREAUS)
              .onConflictDoNothing();

            await tx.insert(auditLogs).values({
              userUid: 'system-init',
              userEmail: 'system@oni.gouv.ht',
              action: 'INITIAL_SYNC',
              targetType: 'commune',
              targetName: 'NATIONAL_REGISTRY',
              deltaFemme: 3476451,
              deltaHomme: 3266163,
              deltaLivres: 6052557,
              details: 'Synchronisation initiale des données biométriques et de livraison ONI.',
            });
          });
        }

        const existingAgeSex = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(ageSexDemographics);

        if ((existingAgeSex[0]?.count ?? 0) === 0) {
          const existingAgeBatches = await db
            .select({ id: importBatches.id })
            .from(importBatches)
            .where(
              sql`${importBatches.importType} IN ('inscriptions_age_sexe', 'livraisons_age_sexe')`
            )
            .limit(1);

          if (!existingAgeBatches[0]) {
            await db
              .insert(ageSexDemographics)
              .values(SEED_AGE_SEX_DEMOGRAPHICS)
              .onConflictDoNothing();
          }
        }
        }, 2);
      } catch (error) {
        seedPromise = null;
        if (isSqlUnavailableError(error)) {
          memoryFallbackActive = true;
          return;
        }
        console.error('Database seed failed:', error);
        throw new Error('Failed to initialize ONI registry data.', { cause: error });
      }
    })();
  }
  return seedPromise;
}

export async function getDashboardData(
  selectedDepartements: string[] = [],
  selectedCommunes: string[] = [],
  communeSearch = ''
): Promise<{ departements: DepartementDto[]; summary: DashboardSummary }> {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryGetDashboardData(selectedDepartements, selectedCommunes, communeSearch);
    }
    const [deptRows, communeRows, ageSexRows] = await withDbRetry(() =>
      Promise.all([
        db.select().from(departements).orderBy(departements.sortOrder),
        db.select().from(communes),
        db
          .select()
          .from(ageSexDemographics)
          .orderBy(asc(ageSexDemographics.sortOrder), asc(ageSexDemographics.ageGroup)),
      ])
    );

    const mappedDepts: DepartementDto[] = deptRows.map((d) => ({
      code: d.code,
      label: d.label,
      livraisonLabel: d.livraisonLabel,
      category: d.category,
      colorDonut: d.colorDonut,
      colorTreemap: d.colorTreemap,
      sortOrder: d.sortOrder,
    }));

    const mappedCommunes: CommuneDto[] = communeRows.map((c) => ({
      id: c.id,
      departementCode: c.departementCode,
      codDepartement: c.codDepartement ?? undefined,
      codCommune: c.codCommune ?? undefined,
      name: c.name,
      femmeCount: c.femmeCount,
      hommeCount: c.hommeCount,
      totalInscrits: c.totalInscrits,
      totalLivres: c.totalLivres,
      latitude: c.latitude,
      longitude: c.longitude,
      updatedAt: c.updatedAt.toISOString(),
    }));

    const mappedAgeSex: AgeSexDemographicDto[] = ageSexRows.map((a) => {
      const totalInscrits = a.femmeInscrits + a.hommeInscrits;
      const totalLivres = a.femmeLivres + a.hommeLivres;
      return {
        id: a.id,
        ageGroup: a.ageGroup,
        femmeInscrits: a.femmeInscrits,
        hommeInscrits: a.hommeInscrits,
        totalInscrits,
        femmeLivres: a.femmeLivres,
        hommeLivres: a.hommeLivres,
        totalLivres,
        pourcentageLivre: computeDeliveryRate(totalInscrits, totalLivres),
        sortOrder: a.sortOrder,
        updatedAt: a.updatedAt.toISOString(),
      };
    });

    const activeDeptCodes = new Set(mappedCommunes.map((c) => c.departementCode));
    const activeDepts =
      mappedCommunes.length > 0
        ? mappedDepts.filter((d) => activeDeptCodes.has(d.code))
        : mappedDepts;

    const summary = aggregateDashboardStats(
      activeDepts,
      mappedCommunes,
      selectedDepartements,
      selectedCommunes,
      communeSearch,
      mappedAgeSex
    );

    return { departements: activeDepts, summary };
  } catch (error) {
    console.error('Database query getDashboardData failed:', error);
    throw new Error('Impossible de charger les statistiques ONI.', { cause: error });
  }
}

export async function listBureaus(departementFilter?: string): Promise<BureauDto[]> {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryListBureaus(departementFilter);
    }
    const rows = await withDbRetry(() =>
      departementFilter
        ? db
            .select()
            .from(bureaus)
            .where(eq(bureaus.departementCode, departementFilter))
            .orderBy(bureaus.name)
        : db.select().from(bureaus).orderBy(bureaus.name)
    );

    return rows.map((b) => ({
      id: b.id,
      code: b.code,
      name: b.name,
      departementCode: b.departementCode,
      communeName: b.communeName,
      address: b.address,
      operatingHours: b.operatingHours ?? undefined,
      contactPerson: b.contactPerson ?? undefined,
      phone: b.phone ?? undefined,
      status: b.status,
      stationsCount: b.stationsCount,
      dailyCapacity: b.dailyCapacity,
      todayInscriptions: b.todayInscriptions,
      todayDeliveries: b.todayDeliveries,
      latitude: b.latitude,
      longitude: b.longitude,
      updatedAt: b.updatedAt.toISOString(),
    }));
  } catch (error) {
    console.error('Database query listBureaus failed:', error);
    throw new Error('Impossible de charger la liste des bureaux.', { cause: error });
  }
}

export async function recordRegistrationAndDelivery(params: {
  communeName: string;
  deltaFemme: number;
  deltaHomme: number;
  deltaLivres: number;
  userUid: string;
  userEmail: string;
  note?: string;
}) {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryRecordRegistrationAndDelivery(params);
    }
    const updated = await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(communes)
        .where(eq(communes.name, params.communeName))
        .limit(1);

      if (!existing[0]) {
        return null;
      }

      const row = existing[0];
      const nextFemme = row.femmeCount + params.deltaFemme;
      const nextHomme = row.hommeCount + params.deltaHomme;
      const nextTotal = nextFemme + nextHomme;
      const nextLivres = Math.min(nextTotal, row.totalLivres + params.deltaLivres);

      const [updatedCommune] = await tx
        .update(communes)
        .set({
          femmeCount: nextFemme,
          hommeCount: nextHomme,
          totalInscrits: nextTotal,
          totalLivres: nextLivres,
          updatedAt: new Date(),
        })
        .where(eq(communes.id, row.id))
        .returning();

      await tx
        .update(bureaus)
        .set({
          todayInscriptions: sql`${bureaus.todayInscriptions} + ${params.deltaFemme + params.deltaHomme}`,
          todayDeliveries: sql`${bureaus.todayDeliveries} + ${params.deltaLivres}`,
          updatedAt: new Date(),
        })
        .where(eq(bureaus.communeName, params.communeName));

      await tx.insert(auditLogs).values({
        userUid: params.userUid,
        userEmail: params.userEmail,
        action: 'RECORD_OPERATION',
        targetType: 'commune',
        targetName: params.communeName,
        deltaFemme: params.deltaFemme,
        deltaHomme: params.deltaHomme,
        deltaLivres: params.deltaLivres,
        details:
          params.note?.trim() ||
          `Enregistrement temps réel (+${params.deltaFemme} F, +${params.deltaHomme} H, +${params.deltaLivres} cartes livrées).`,
      });

      return updatedCommune;
    });

    return updated;
  } catch (error) {
    console.error('Database mutation recordRegistrationAndDelivery failed:', error);
    throw new Error('Échec de l\'enregistrement dans la base de données.', { cause: error });
  }
}

export async function updateBureauStatus(params: {
  bureauId: number;
  status: 'active' | 'maintenance' | 'high_load';
  stationsCount?: number;
  userUid: string;
  userEmail: string;
}) {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryUpdateBureauStatus(params);
    }
    const updated = await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(bureaus)
        .where(eq(bureaus.id, params.bureauId))
        .limit(1);

      if (!existing[0]) {
        return null;
      }

      const [row] = await tx
        .update(bureaus)
        .set({
          status: params.status,
          stationsCount: params.stationsCount ?? existing[0].stationsCount,
          updatedAt: new Date(),
        })
        .where(eq(bureaus.id, params.bureauId))
        .returning();

      await tx.insert(auditLogs).values({
        userUid: params.userUid,
        userEmail: params.userEmail,
        action: 'UPDATE_BUREAU_STATUS',
        targetType: 'bureau',
        targetName: row.code,
        deltaFemme: 0,
        deltaHomme: 0,
        deltaLivres: 0,
        details: `Statut du bureau ${row.name} mis à jour vers "${params.status}".`,
      });

      return row;
    });

    return updated;
  } catch (error) {
    console.error('Database mutation updateBureauStatus failed:', error);
    throw new Error('Échec de la mise à jour du bureau.', { cause: error });
  }
}

export async function listAuditLogs(limit = 30) {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryListAuditLogs(limit);
    }
    const rows = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);

    return rows.map((r) => ({
      id: r.id,
      userEmail: r.userEmail,
      action: r.action,
      targetType: r.targetType,
      targetName: r.targetName,
      deltaFemme: r.deltaFemme,
      deltaHomme: r.deltaHomme,
      deltaLivres: r.deltaLivres,
      details: r.details,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Database query listAuditLogs failed:', error);
    throw new Error('Impossible de charger le journal d\'audit.', { cause: error });
  }
}

export async function listImportBatches(
  limit = 15,
  importType?: ImportType
): Promise<ImportBatchDto[]> {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryListImportBatches(limit, importType);
    }
    const rows = importType
      ? await db
          .select()
          .from(importBatches)
          .where(eq(importBatches.importType, importType))
          .orderBy(desc(importBatches.createdAt))
          .limit(limit)
      : await db
          .select()
          .from(importBatches)
          .orderBy(desc(importBatches.createdAt))
          .limit(limit);

    return rows.map((r) => {
      let warnings: string[] = [];
      try {
        const parsed = JSON.parse(r.warnings);
        if (Array.isArray(parsed)) {
          warnings = parsed.map(String);
        }
      } catch {
        warnings = [];
      }
      const mappedType: ImportBatchDto['importType'] =
        r.importType === 'inscriptions'
          ? 'inscriptions'
          : r.importType === 'bureaus'
          ? 'bureaus'
          : r.importType === 'inscriptions_age_sexe'
          ? 'inscriptions_age_sexe'
          : r.importType === 'livraisons_age_sexe'
          ? 'livraisons_age_sexe'
          : 'livraisons';
      return {
        id: r.id,
        importType: mappedType,
        mode: r.mode === 'add' ? 'add' : 'replace',
        fileName: r.fileName,
        rowsProcessed: r.rowsProcessed,
        communesAffected: r.communesAffected,
        totalQuantity: r.totalQuantity,
        userEmail: r.userEmail,
        warnings,
        createdAt: r.createdAt.toISOString(),
      };
    });
  } catch (error) {
    console.error('Database query listImportBatches failed:', error);
    throw new Error('Impossible de charger l\'historique des imports.', { cause: error });
  }
}

export async function importLivraisonsBatch(params: {
  parsed: ParsedLivraisonResult;
  mode: ImportMode;
  fileName: string;
  userUid: string;
  userEmail: string;
}): Promise<ImportBatchDto> {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryImportLivraisonsBatch(params);
    }

    return await db.transaction(async (tx) => {
      const existingDepts = await tx.select().from(departements);
      const deptCodes = new Set(existingDepts.map((d) => d.code));
      let nextOrder = existingDepts.reduce((m, d) => Math.max(m, d.sortOrder), 0) + 1;

      if (params.mode === 'replace') {
        await tx
          .update(communes)
          .set({ totalLivres: 0, updatedAt: new Date() });
      }

      const looseCommuneKey = (name: string) =>
        name.replace(/[\s'’.\-()]/g, '').toUpperCase();

      const existingCommunes = await tx.select().from(communes);
      const communeByName = new Map(existingCommunes.map((c) => [c.name, c]));
      const communeByLoose = new Map(
        existingCommunes.map((c) => [looseCommuneKey(c.name), c])
      );
      const affectedNames = new Set<string>();

      for (const item of params.parsed.items) {
        if (!deptCodes.has(item.departementCode)) {
          await tx
            .insert(departements)
            .values({
              code: item.departementCode,
              label: item.departementCode,
              livraisonLabel: item.departementCode,
              category: 'national',
              colorDonut: '#1E73E8',
              colorTreemap: '#38BDF8',
              sortOrder: nextOrder++,
            })
            .onConflictDoNothing();
          deptCodes.add(item.departementCode);
        }

        const existing =
          communeByName.get(item.communeName) ??
          communeByLoose.get(looseCommuneKey(item.communeName));
        if (existing) {
          const nextLivres = existing.totalLivres + item.qty;
          const nextDept =
            item.departementCode !== '(Blank)'
              ? item.departementCode
              : existing.departementCode;
          await tx
            .update(communes)
            .set({
              departementCode: nextDept,
              totalLivres: nextLivres,
              updatedAt: new Date(),
            })
            .where(eq(communes.id, existing.id));
          existing.departementCode = nextDept;
          existing.totalLivres = nextLivres;
          affectedNames.add(existing.name);
        } else {
          const coords = resolveFallbackCoords(item.departementCode);
          const [inserted] = await tx
            .insert(communes)
            .values({
              departementCode: item.departementCode,
              name: item.communeName,
              femmeCount: 0,
              hommeCount: 0,
              totalInscrits: 0,
              totalLivres: item.qty,
              latitude: coords.latitude,
              longitude: coords.longitude,
              updatedAt: new Date(),
            })
            .returning();
          if (inserted) {
            communeByName.set(inserted.name, inserted);
            communeByLoose.set(looseCommuneKey(inserted.name), inserted);
          }
          affectedNames.add(item.communeName);
        }
      }

      if (params.mode === 'replace') {
        await tx
          .delete(communes)
          .where(and(eq(communes.totalInscrits, 0), eq(communes.totalLivres, 0)));
      }

      const affected = affectedNames.size;

      const [batchRow] = await tx
        .insert(importBatches)
        .values({
          importType: 'livraisons',
          mode: params.mode,
          fileName: params.fileName,
          rowsProcessed: params.parsed.rowsRead,
          communesAffected: affected,
          totalQuantity: params.parsed.totalQty,
          userUid: params.userUid,
          userEmail: params.userEmail,
          warnings: JSON.stringify(params.parsed.warnings),
        })
        .returning();

      await tx.insert(auditLogs).values({
        userUid: params.userUid,
        userEmail: params.userEmail,
        action: 'IMPORT_LIVRAISONS',
        targetType: 'import',
        targetName: params.fileName,
        deltaFemme: 0,
        deltaHomme: 0,
        deltaLivres: params.parsed.totalQty,
        details: `Import livraisons (${params.mode === 'add' ? 'cumul' : 'remplacement'}) : ${affected} commune(s), ${params.parsed.totalQty} cartes.`,
      });

      return {
        id: batchRow.id,
        importType: 'livraisons',
        mode: params.mode,
        fileName: batchRow.fileName,
        rowsProcessed: batchRow.rowsProcessed,
        communesAffected: batchRow.communesAffected,
        totalQuantity: batchRow.totalQuantity,
        userEmail: batchRow.userEmail,
        warnings: [...params.parsed.warnings],
        createdAt: batchRow.createdAt.toISOString(),
      };
    });
  } catch (error) {
    console.error('Database importLivraisonsBatch failed:', error);
    throw new Error('Échec de l\'importation des livraisons en base de données.', {
      cause: error,
    });
  }
}

export async function importInscriptionsBatch(params: {
  parsed: ParsedInscriptionResult;
  mode: ImportMode;
  fileName: string;
  userUid: string;
  userEmail: string;
}): Promise<ImportBatchDto> {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryImportInscriptionsBatch(params);
    }

    return await db.transaction(async (tx) => {
      const existingDepts = await tx.select().from(departements);
      const deptCodes = new Set(existingDepts.map((d) => d.code));
      let nextOrder = existingDepts.reduce((m, d) => Math.max(m, d.sortOrder), 0) + 1;

      let hasUserLivraisons = true;
      if (params.mode === 'replace') {
        const livBatch = await tx
          .select({ id: importBatches.id })
          .from(importBatches)
          .where(eq(importBatches.importType, 'livraisons'))
          .limit(1);
        hasUserLivraisons = Boolean(livBatch[0]);

        if (!hasUserLivraisons) {
          await tx.delete(communes);
        } else {
          await tx.update(communes).set({
            codDepartement: null,
            codCommune: null,
            femmeCount: 0,
            hommeCount: 0,
            totalInscrits: 0,
            updatedAt: new Date(),
          });
        }
      }

      const looseCommuneKey = (name: string) =>
        name.replace(/[\s'’.\-()]/g, '').toUpperCase();

      const existingCommunes = await tx.select().from(communes);
      const communeByName = new Map(existingCommunes.map((c) => [c.name, c]));
      const communeByLoose = new Map(
        existingCommunes.map((c) => [looseCommuneKey(c.name), c])
      );
      const affectedNames = new Set<string>();

      for (const item of params.parsed.items) {
        if (!deptCodes.has(item.departementCode)) {
          await tx
            .insert(departements)
            .values({
              code: item.departementCode,
              label: item.departementCode,
              livraisonLabel: item.departementCode,
              category: 'national',
              colorDonut: '#1E73E8',
              colorTreemap: '#38BDF8',
              sortOrder: nextOrder++,
            })
            .onConflictDoNothing();
          deptCodes.add(item.departementCode);
        }

        const existing =
          communeByName.get(item.communeName) ??
          communeByLoose.get(looseCommuneKey(item.communeName));
        if (existing) {
          const nextFemme = existing.femmeCount + item.femmeCount;
          const nextHomme = existing.hommeCount + item.hommeCount;
          const nextTotal = nextFemme + nextHomme;
          const nextDept =
            item.departementCode !== '(Blank)'
              ? item.departementCode
              : existing.departementCode;
          await tx
            .update(communes)
            .set({
              departementCode: nextDept,
              codDepartement: item.codDepartement || existing.codDepartement,
              codCommune: item.codCommune || existing.codCommune,
              femmeCount: nextFemme,
              hommeCount: nextHomme,
              totalInscrits: nextTotal,
              updatedAt: new Date(),
            })
            .where(eq(communes.id, existing.id));
          existing.departementCode = nextDept;
          existing.femmeCount = nextFemme;
          existing.hommeCount = nextHomme;
          existing.totalInscrits = nextTotal;
          affectedNames.add(existing.name);
        } else {
          const coords = resolveFallbackCoords(item.departementCode);
          const [inserted] = await tx
            .insert(communes)
            .values({
              departementCode: item.departementCode,
              codDepartement: item.codDepartement || null,
              codCommune: item.codCommune || null,
              name: item.communeName,
              femmeCount: item.femmeCount,
              hommeCount: item.hommeCount,
              totalInscrits: item.totalInscrits,
              totalLivres: 0,
              latitude: coords.latitude,
              longitude: coords.longitude,
              updatedAt: new Date(),
            })
            .returning();
          if (inserted) {
            communeByName.set(inserted.name, inserted);
            communeByLoose.set(looseCommuneKey(inserted.name), inserted);
          }
          affectedNames.add(item.communeName);
        }
      }

      if (params.mode === 'replace' && hasUserLivraisons) {
        await tx
          .delete(communes)
          .where(and(eq(communes.totalInscrits, 0), eq(communes.totalLivres, 0)));
      }

      const affected = affectedNames.size;

      const [batchRow] = await tx
        .insert(importBatches)
        .values({
          importType: 'inscriptions',
          mode: params.mode,
          fileName: params.fileName,
          rowsProcessed: params.parsed.rowsRead,
          communesAffected: affected,
          totalQuantity: params.parsed.totalInscrits,
          userUid: params.userUid,
          userEmail: params.userEmail,
          warnings: JSON.stringify(params.parsed.warnings),
        })
        .returning();

      await tx.insert(auditLogs).values({
        userUid: params.userUid,
        userEmail: params.userEmail,
        action: 'IMPORT_INSCRIPTIONS',
        targetType: 'import',
        targetName: params.fileName,
        deltaFemme: params.parsed.totalFemme,
        deltaHomme: params.parsed.totalHomme,
        deltaLivres: 0,
        details: `Import inscriptions (${params.mode === 'add' ? 'cumul' : 'remplacement'}) : ${affected} commune(s), ${params.parsed.totalInscrits} inscrits.`,
      });

      return {
        id: batchRow.id,
        importType: 'inscriptions',
        mode: params.mode,
        fileName: batchRow.fileName,
        rowsProcessed: batchRow.rowsProcessed,
        communesAffected: batchRow.communesAffected,
        totalQuantity: batchRow.totalQuantity,
        userEmail: batchRow.userEmail,
        warnings: [...params.parsed.warnings],
        createdAt: batchRow.createdAt.toISOString(),
      };
    });
  } catch (error) {
    console.error('Database importInscriptionsBatch failed:', error);
    throw new Error('Échec de l\'importation des inscriptions en base de données.', {
      cause: error,
    });
  }
}

export async function importBureausBatch(params: {
  parsed: ParsedBureauResult;
  mode: ImportMode;
  fileName: string;
  userUid: string;
  userEmail: string;
}): Promise<ImportBatchDto> {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryImportBureausBatch(params);
    }

    return await db.transaction(async (tx) => {
      const existingDepts = await tx.select().from(departements);
      const deptCodes = new Set(existingDepts.map((d) => d.code));
      let nextOrder = existingDepts.reduce((m, d) => Math.max(m, d.sortOrder), 0) + 1;

      if (params.mode === 'replace') {
        await tx.delete(bureaus);
      }

      let affected = 0;

      for (const item of params.parsed.items) {
        if (!deptCodes.has(item.departementCode)) {
          await tx
            .insert(departements)
            .values({
              code: item.departementCode,
              label: item.departementCode,
              livraisonLabel: item.departementCode,
              category: 'national',
              colorDonut: '#1E73E8',
              colorTreemap: '#38BDF8',
              sortOrder: nextOrder++,
            })
            .onConflictDoNothing();
          deptCodes.add(item.departementCode);
        }

        const fallback = resolveFallbackCoords(item.departementCode);
        const latitude = item.latitude ?? fallback.latitude;
        const longitude = item.longitude ?? fallback.longitude;

        await tx
          .insert(bureaus)
          .values({
            code: item.code,
            name: item.name,
            departementCode: item.departementCode,
            communeName: item.communeName,
            address: item.address,
            operatingHours: item.operatingHours || null,
            contactPerson: item.contactPerson || null,
            phone: item.phone || null,
            status: item.status,
            stationsCount: item.stationsCount,
            dailyCapacity: item.dailyCapacity,
            todayInscriptions: item.todayInscriptions,
            todayDeliveries: item.todayDeliveries,
            latitude,
            longitude,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: bureaus.code,
            set: {
              name: item.name,
              departementCode: item.departementCode,
              communeName: item.communeName,
              address: item.address,
              operatingHours: item.operatingHours || null,
              contactPerson: item.contactPerson || null,
              phone: item.phone || null,
              status: item.status,
              stationsCount: item.stationsCount,
              dailyCapacity: item.dailyCapacity,
              todayInscriptions: item.todayInscriptions,
              todayDeliveries: item.todayDeliveries,
              latitude,
              longitude,
              updatedAt: new Date(),
            },
          });

        affected++;
      }

      const [batchRow] = await tx
        .insert(importBatches)
        .values({
          importType: 'bureaus',
          mode: params.mode,
          fileName: params.fileName,
          rowsProcessed: params.parsed.rowsRead,
          communesAffected: affected,
          totalQuantity: params.parsed.totalStations,
          userUid: params.userUid,
          userEmail: params.userEmail,
          warnings: JSON.stringify(params.parsed.warnings),
        })
        .returning();

      await tx.insert(auditLogs).values({
        userUid: params.userUid,
        userEmail: params.userEmail,
        action: 'IMPORT_BUREAUS',
        targetType: 'import',
        targetName: params.fileName,
        deltaFemme: 0,
        deltaHomme: 0,
        deltaLivres: 0,
        details: `Import réseau des bureaux (${params.mode === 'add' ? 'fusion' : 'remplacement'}) : ${affected} bureau(x), ${params.parsed.totalStations} postes.`,
      });

      return {
        id: batchRow.id,
        importType: 'bureaus',
        mode: params.mode,
        fileName: batchRow.fileName,
        rowsProcessed: batchRow.rowsProcessed,
        communesAffected: batchRow.communesAffected,
        totalQuantity: batchRow.totalQuantity,
        userEmail: batchRow.userEmail,
        warnings: [...params.parsed.warnings],
        createdAt: batchRow.createdAt.toISOString(),
      };
    });
  } catch (error) {
    console.error('Database importBureausBatch failed:', error);
    throw new Error('Échec de l\'importation des bureaux en base de données.', {
      cause: error,
    });
  }
}

export async function importAgeSexBatch(params: {
  parsed: ParsedAgeSexResult;
  mode: ImportMode;
  fileName: string;
  userUid: string;
  userEmail: string;
}): Promise<ImportBatchDto> {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryImportAgeSexBatch(params);
    }

    const isInscr = params.parsed.kind === 'inscriptions_age_sexe';

    return await db.transaction(async (tx) => {
      if (params.mode === 'replace') {
        if (isInscr) {
          await tx
            .update(ageSexDemographics)
            .set({ femmeInscrits: 0, hommeInscrits: 0, updatedAt: new Date() });
        } else {
          await tx
            .update(ageSexDemographics)
            .set({ femmeLivres: 0, hommeLivres: 0, updatedAt: new Date() });
        }
      }

      const existingRows = await tx.select().from(ageSexDemographics);
      const byAge = new Map(existingRows.map((r) => [r.ageGroup, r]));
      let affected = 0;

      for (const item of params.parsed.items) {
        const existing = byAge.get(item.ageGroup);
        if (existing) {
          await tx
            .update(ageSexDemographics)
            .set({
              femmeInscrits: isInscr
                ? existing.femmeInscrits + item.femme
                : existing.femmeInscrits,
              hommeInscrits: isInscr
                ? existing.hommeInscrits + item.homme
                : existing.hommeInscrits,
              femmeLivres: !isInscr
                ? existing.femmeLivres + item.femme
                : existing.femmeLivres,
              hommeLivres: !isInscr
                ? existing.hommeLivres + item.homme
                : existing.hommeLivres,
              sortOrder: item.sortOrder,
              updatedAt: new Date(),
            })
            .where(eq(ageSexDemographics.id, existing.id));
        } else {
          await tx.insert(ageSexDemographics).values({
            ageGroup: item.ageGroup,
            femmeInscrits: isInscr ? item.femme : 0,
            hommeInscrits: isInscr ? item.homme : 0,
            femmeLivres: isInscr ? 0 : item.femme,
            hommeLivres: isInscr ? 0 : item.homme,
            sortOrder: item.sortOrder,
            updatedAt: new Date(),
          });
        }
        affected++;
      }

      if (params.mode === 'replace') {
        await tx.delete(ageSexDemographics).where(
          and(
            eq(ageSexDemographics.femmeInscrits, 0),
            eq(ageSexDemographics.hommeInscrits, 0),
            eq(ageSexDemographics.femmeLivres, 0),
            eq(ageSexDemographics.hommeLivres, 0)
          )
        );
      }

      const [batchRow] = await tx
        .insert(importBatches)
        .values({
          importType: params.parsed.kind,
          mode: params.mode,
          fileName: params.fileName,
          rowsProcessed: params.parsed.rowsRead,
          communesAffected: affected,
          totalQuantity: params.parsed.totalQty,
          userUid: params.userUid,
          userEmail: params.userEmail,
          warnings: JSON.stringify(params.parsed.warnings),
        })
        .returning();

      await tx.insert(auditLogs).values({
        userUid: params.userUid,
        userEmail: params.userEmail,
        action: isInscr
          ? 'IMPORT_INSCRIPTIONS_AGE_SEXE'
          : 'IMPORT_LIVRAISONS_AGE_SEXE',
        targetType: 'import',
        targetName: params.fileName,
        deltaFemme: isInscr ? params.parsed.totalFemme : 0,
        deltaHomme: isInscr ? params.parsed.totalHomme : 0,
        deltaLivres: isInscr ? 0 : params.parsed.totalQty,
        details: `Import ${isInscr ? 'inscriptions' : 'livraisons'} par tranche d'âge & sexe (${params.mode === 'add' ? 'cumul' : 'remplacement'}) : ${affected} tranche(s), ${params.parsed.totalQty} unités.`,
      });

      return {
        id: batchRow.id,
        importType: params.parsed.kind,
        mode: params.mode,
        fileName: batchRow.fileName,
        rowsProcessed: batchRow.rowsProcessed,
        communesAffected: batchRow.communesAffected,
        totalQuantity: batchRow.totalQuantity,
        userEmail: batchRow.userEmail,
        warnings: [...params.parsed.warnings],
        createdAt: batchRow.createdAt.toISOString(),
      };
    });
  } catch (error) {
    console.error('Database importAgeSexBatch failed:', error);
    throw new Error(
      "Échec de l'importation par tranche d'âge et sexe en base de données.",
      { cause: error }
    );
  }
}

const VALID_ICONS = new Set<CustomMenuIcon>([
  'file',
  'info',
  'bar-chart',
  'map',
  'shield',
  'users',
  'calendar',
  'megaphone',
]);

function mapCustomPageRow(row: typeof customPages.$inferSelect): CustomPageDto {
  let blocks: CustomPageBlock[] = [];
  try {
    const parsed = JSON.parse(row.blocksJson);
    if (Array.isArray(parsed)) {
      blocks = parsed
        .filter((item): item is CustomPageBlock => Boolean(item && typeof item === 'object'))
        .map((b, idx) => ({
          id: typeof b.id === 'string' && b.id ? b.id : `blk-${idx + 1}`,
          heading: typeof b.heading === 'string' ? b.heading : '',
          body: typeof b.body === 'string' ? b.body : '',
          badge: typeof b.badge === 'string' && b.badge.trim() ? b.badge : undefined,
          metricValue:
            typeof b.metricValue === 'string' && b.metricValue.trim()
              ? b.metricValue
              : undefined,
          metricLabel:
            typeof b.metricLabel === 'string' && b.metricLabel.trim()
              ? b.metricLabel
              : undefined,
        }));
    }
  } catch {
    blocks = [];
  }

  const icon: CustomMenuIcon = VALID_ICONS.has(row.icon as CustomMenuIcon)
    ? (row.icon as CustomMenuIcon)
    : 'file';
  const layout: CustomPageLayout =
    row.layout === 'editorial' || row.layout === 'split' ? row.layout : 'cards';

  return {
    id: row.id,
    slug: row.slug,
    menuLabel: row.menuLabel,
    icon,
    title: row.title,
    subtitle: row.subtitle,
    layout,
    blocks,
    visible: row.visible,
    sortOrder: row.sortOrder,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getSiteConfig(includeHidden = false): Promise<SiteConfigPayload> {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryGetSiteConfig(includeHidden);
    }

    const [settingRows, pageRows] = await withDbRetry(() =>
      Promise.all([
        db
          .select()
          .from(siteSettings)
          .where(eq(siteSettings.key, 'design'))
          .limit(1),
        db
          .select()
          .from(customPages)
          .orderBy(asc(customPages.sortOrder), asc(customPages.id)),
      ])
    );

    let design = mergeDesignConfig(DEFAULT_SITE_DESIGN);
    if (settingRows[0]?.configJson) {
      try {
        design = mergeDesignConfig(JSON.parse(settingRows[0].configJson));
      } catch {
        design = mergeDesignConfig(DEFAULT_SITE_DESIGN);
      }
    }

    const pages = pageRows
      .filter((r) => includeHidden || r.visible)
      .map(mapCustomPageRow);

    return { design, pages };
  } catch (error) {
    console.error('Database query getSiteConfig failed:', error);
    throw new Error('Impossible de charger la configuration du portail.', {
      cause: error,
    });
  }
}

export async function updateSiteDesign(params: {
  design: Partial<SiteDesignConfig>;
  userUid: string;
  userEmail: string;
}): Promise<SiteDesignConfig> {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryUpdateSiteDesign(params);
    }

    const next = mergeDesignConfig(params.design);
    await db.transaction(async (tx) => {
      await tx
        .insert(siteSettings)
        .values({
          key: 'design',
          configJson: JSON.stringify(next),
          updatedBy: params.userEmail,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: {
            configJson: JSON.stringify(next),
            updatedBy: params.userEmail,
            updatedAt: new Date(),
          },
        });

      await tx.insert(auditLogs).values({
        userUid: params.userUid,
        userEmail: params.userEmail,
        action: 'UPDATE_SITE_DESIGN',
        targetType: 'design',
        targetName: next.appTitle,
        deltaFemme: 0,
        deltaHomme: 0,
        deltaLivres: 0,
        details: `Mise à jour de l'apparence et des menus (${next.appTitle}).`,
      });
    });

    return next;
  } catch (error) {
    console.error('Database updateSiteDesign failed:', error);
    throw new Error('Impossible d\'enregistrer le design.', { cause: error });
  }
}

export async function createCustomPage(params: {
  menuLabel: string;
  slug?: string;
  icon: CustomMenuIcon;
  title: string;
  subtitle: string;
  layout: CustomPageLayout;
  blocks: CustomPageBlock[];
  visible: boolean;
  userUid: string;
  userEmail: string;
}): Promise<{ page?: CustomPageDto; conflict?: true }> {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryCreateCustomPage(params);
    }

    const slug = slugifyMenuLabel(params.slug?.trim() || params.menuLabel);

    return await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: customPages.id })
        .from(customPages)
        .where(eq(customPages.slug, slug))
        .limit(1);

      if (existing[0]) {
        return { conflict: true as const };
      }

      const existingAll = await tx
        .select({ sortOrder: customPages.sortOrder })
        .from(customPages);
      const maxOrder = existingAll.reduce(
        (max, r) => Math.max(max, r.sortOrder),
        0
      );

      const [inserted] = await tx
        .insert(customPages)
        .values({
          slug,
          menuLabel: params.menuLabel.trim(),
          icon: params.icon,
          title: params.title.trim(),
          subtitle: params.subtitle.trim(),
          layout: params.layout,
          blocksJson: JSON.stringify(params.blocks),
          visible: params.visible,
          sortOrder: maxOrder + 1,
          updatedAt: new Date(),
        })
        .returning();

      await tx.insert(auditLogs).values({
        userUid: params.userUid,
        userEmail: params.userEmail,
        action: 'CREATE_CUSTOM_PAGE',
        targetType: 'page',
        targetName: inserted.slug,
        deltaFemme: 0,
        deltaHomme: 0,
        deltaLivres: 0,
        details: `Création du menu & page "${inserted.menuLabel}" (/${inserted.slug}).`,
      });

      return { page: mapCustomPageRow(inserted) };
    });
  } catch (error) {
    console.error('Database createCustomPage failed:', error);
    throw new Error('Impossible de créer la page personnalisée.', { cause: error });
  }
}

export async function updateCustomPage(params: {
  id: number;
  menuLabel?: string;
  icon?: CustomMenuIcon;
  title?: string;
  subtitle?: string;
  layout?: CustomPageLayout;
  blocks?: CustomPageBlock[];
  visible?: boolean;
  sortOrder?: number;
  userUid: string;
  userEmail: string;
}): Promise<CustomPageDto | null> {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryUpdateCustomPage(params);
    }

    return await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(customPages)
        .where(eq(customPages.id, params.id))
        .limit(1);

      if (!existing[0]) return null;
      const cur = existing[0];

      const [updated] = await tx
        .update(customPages)
        .set({
          menuLabel:
            typeof params.menuLabel === 'string'
              ? params.menuLabel.trim()
              : cur.menuLabel,
          icon: params.icon ?? cur.icon,
          title:
            typeof params.title === 'string' ? params.title.trim() : cur.title,
          subtitle:
            typeof params.subtitle === 'string'
              ? params.subtitle.trim()
              : cur.subtitle,
          layout: params.layout ?? cur.layout,
          blocksJson: Array.isArray(params.blocks)
            ? JSON.stringify(params.blocks)
            : cur.blocksJson,
          visible:
            typeof params.visible === 'boolean' ? params.visible : cur.visible,
          sortOrder:
            typeof params.sortOrder === 'number'
              ? params.sortOrder
              : cur.sortOrder,
          updatedAt: new Date(),
        })
        .where(eq(customPages.id, params.id))
        .returning();

      await tx.insert(auditLogs).values({
        userUid: params.userUid,
        userEmail: params.userEmail,
        action: 'UPDATE_CUSTOM_PAGE',
        targetType: 'page',
        targetName: updated.slug,
        deltaFemme: 0,
        deltaHomme: 0,
        deltaLivres: 0,
        details: `Mise à jour de la page "${updated.menuLabel}".`,
      });

      return mapCustomPageRow(updated);
    });
  } catch (error) {
    console.error('Database updateCustomPage failed:', error);
    throw new Error('Impossible de modifier la page personnalisée.', {
      cause: error,
    });
  }
}

export async function deleteCustomPage(params: {
  id: number;
  userUid: string;
  userEmail: string;
}): Promise<boolean> {
  try {
    await ensureSeeded();
    if (memoryFallbackActive) {
      return memoryDeleteCustomPage(params);
    }

    return await db.transaction(async (tx) => {
      const [removed] = await tx
        .delete(customPages)
        .where(eq(customPages.id, params.id))
        .returning();

      if (!removed) return false;

      await tx.insert(auditLogs).values({
        userUid: params.userUid,
        userEmail: params.userEmail,
        action: 'DELETE_CUSTOM_PAGE',
        targetType: 'page',
        targetName: removed.slug,
        deltaFemme: 0,
        deltaHomme: 0,
        deltaLivres: 0,
        details: `Suppression du menu & page "${removed.menuLabel}".`,
      });

      return true;
    });
  } catch (error) {
    console.error('Database deleteCustomPage failed:', error);
    throw new Error('Impossible de supprimer la page personnalisée.', {
      cause: error,
    });
  }
}
