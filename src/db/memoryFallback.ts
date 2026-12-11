import crypto from 'crypto';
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
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../lib/localAuth.ts';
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
  canBootstrapInitialAdmin,
  validateStatusChange,
  validateUserDeletion,
  type AccountRole,
} from '../utils/accountRules.ts';

export interface MemoryUser {
  id: number;
  uid: string;
  email: string;
  name: string | null;
  passwordHash: string;
  role: AccountRole;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string;
}

export interface MemorySession {
  userId: number;
  tokenHash: string;
  expiresAt: number;
}

export interface MemoryAuditLog {
  id: number;
  userUid: string;
  userEmail: string;
  action: string;
  targetType: string;
  targetName: string;
  deltaFemme: number;
  deltaHomme: number;
  deltaLivres: number;
  details: string;
  createdAt: string;
}

interface MemoryStore {
  departements: DepartementDto[];
  communes: CommuneDto[];
  bureaus: BureauDto[];
  ageSexDemographics: AgeSexDemographicDto[];
  auditLogs: MemoryAuditLog[];
  importBatches: ImportBatchDto[];
  users: MemoryUser[];
  sessions: MemorySession[];
  siteDesign: SiteDesignConfig;
  customPages: CustomPageDto[];
  nextAuditId: number;
  nextImportBatchId: number;
  nextCommuneId: number;
  nextBureauId: number;
  nextAgeSexId: number;
  nextUserId: number;
  nextCustomPageId: number;
}

const DEFAULT_DEPT_COORDS: Record<string, { lat: number; lng: number }> = {
  OUEST: { lat: 18.5392, lng: -72.335 },
  ARTIBONITE: { lat: 19.4475, lng: -72.6893 },
  NORD: { lat: 19.7578, lng: -72.2042 },
  CENTRE: { lat: 19.1447, lng: -72.0086 },
  SUD: { lat: 18.1933, lng: -73.746 },
  'SUD EST': { lat: 18.2342, lng: -72.5354 },
  'NORD EST': { lat: 19.6667, lng: -71.8333 },
  'NORD OUEST': { lat: 19.9333, lng: -72.8333 },
  'GRAND ANSE': { lat: 18.65, lng: -74.1167 },
  NIPPES: { lat: 18.4439, lng: -73.0883 },
  AMERIQUE: { lat: 25.7617, lng: -80.1918 },
  CARAIBES: { lat: 18.4861, lng: -69.9312 },
  EUROPE: { lat: 48.8566, lng: 2.3522 },
  ASIE: { lat: 35.6762, lng: 139.6503 },
  '(Blank)': { lat: 18.9712, lng: -72.2852 },
};

export function resolveFallbackCoords(departementCode: string): {
  latitude: number;
  longitude: number;
} {
  const pt = DEFAULT_DEPT_COORDS[departementCode] ?? DEFAULT_DEPT_COORDS['(Blank)'];
  return { latitude: pt.lat, longitude: pt.lng };
}

declare global {
  var _oniMemoryStore: MemoryStore | undefined;
}

function getStore(): MemoryStore {
  if (!global._oniMemoryStore) {
    const now = new Date().toISOString();
    global._oniMemoryStore = {
      departements: SEED_DEPARTEMENTS.map((d) => ({ ...d })),
      communes: SEED_COMMUNES.map((c, idx) => ({
        id: idx + 1,
        departementCode: c.departementCode,
        name: c.name,
        femmeCount: c.femmeCount,
        hommeCount: c.hommeCount,
        totalInscrits: c.femmeCount + c.hommeCount,
        totalLivres: c.totalLivres,
        latitude: c.latitude,
        longitude: c.longitude,
        updatedAt: now,
      })),
      bureaus: SEED_BUREAUS.map((b, idx) => ({
        id: idx + 1,
        code: b.code,
        name: b.name,
        departementCode: b.departementCode,
        communeName: b.communeName,
        address: b.address,
        status: b.status,
        stationsCount: b.stationsCount,
        dailyCapacity: b.dailyCapacity,
        todayInscriptions: b.todayInscriptions,
        todayDeliveries: b.todayDeliveries,
        latitude: b.latitude,
        longitude: b.longitude,
        updatedAt: now,
      })),
      ageSexDemographics: SEED_AGE_SEX_DEMOGRAPHICS.map((a, idx) => {
        const totalInscrits = a.femmeInscrits + a.hommeInscrits;
        const totalLivres = a.femmeLivres + a.hommeLivres;
        return {
          id: idx + 1,
          ageGroup: a.ageGroup,
          femmeInscrits: a.femmeInscrits,
          hommeInscrits: a.hommeInscrits,
          totalInscrits,
          femmeLivres: a.femmeLivres,
          hommeLivres: a.hommeLivres,
          totalLivres,
          pourcentageLivre: computeDeliveryRate(totalInscrits, totalLivres),
          sortOrder: a.sortOrder,
          updatedAt: now,
        };
      }),
      auditLogs: [
        {
          id: 1,
          userUid: 'system-init',
          userEmail: 'system@oni.gouv.ht',
          action: 'INITIAL_SYNC',
          targetType: 'commune',
          targetName: 'NATIONAL_REGISTRY',
          deltaFemme: 3476451,
          deltaHomme: 3266163,
          deltaLivres: 6052557,
          details:
            'Synchronisation initiale des données biométriques et de livraison ONI.',
          createdAt: now,
        },
      ],
      importBatches: [],
      users: [],
      sessions: [],
      siteDesign: mergeDesignConfig(DEFAULT_SITE_DESIGN),
      customPages: [],
      nextAuditId: 2,
      nextImportBatchId: 1,
      nextCommuneId: SEED_COMMUNES.length + 1,
      nextBureauId: SEED_BUREAUS.length + 1,
      nextAgeSexId: SEED_AGE_SEX_DEMOGRAPHICS.length + 1,
      nextUserId: 1,
      nextCustomPageId: 1,
    };
  }
  return global._oniMemoryStore;
}

export function isSqlConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL?.trim() ||
      process.env.SQL_HOST?.trim() ||
      process.env.PGHOST?.trim()
  );
}

export function isSqlUnavailableError(error: unknown): boolean {
  const visited = new Set<unknown>();
  const queue: unknown[] = [error];

  while (queue.length > 0) {
    const curr = queue.shift();
    if (!curr || typeof curr !== 'object' || visited.has(curr)) continue;
    visited.add(curr);

    const errObj = curr as {
      code?: unknown;
      message?: unknown;
      cause?: unknown;
      errors?: unknown;
    };
    const code = typeof errObj.code === 'string' ? errObj.code : '';
    const msg =
      typeof errObj.message === 'string' ? errObj.message.toLowerCase() : '';

    if (
      code === 'ECONNREFUSED' ||
      code === 'ENOTFOUND' ||
      code === 'ENOENT' ||
      code === 'ETIMEDOUT' ||
      code === 'EHOSTUNREACH' ||
      code === 'ENETUNREACH' ||
      code === 'ECONNRESET' ||
      msg.includes('econnrefused') ||
      msg.includes('connection timeout') ||
      msg.includes('timeout expired')
    ) {
      return true;
    }

    if (errObj.cause) queue.push(errObj.cause);
    if (Array.isArray(errObj.errors)) {
      for (const nested of errObj.errors) {
        queue.push(nested);
      }
    }
  }
  return false;
}

export function resetMemoryStoreForTests(): void {
  global._oniMemoryStore = undefined;
}

export function memoryGetDashboardData(
  selectedDepartements: string[] = [],
  selectedCommunes: string[] = [],
  communeSearch = ''
): { departements: DepartementDto[]; summary: DashboardSummary } {
  const store = getStore();
  const activeDeptCodes = new Set(store.communes.map((c) => c.departementCode));
  const sortedAllDepts = [...store.departements].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );
  const activeDepts =
    store.communes.length > 0
      ? sortedAllDepts.filter((d) => activeDeptCodes.has(d.code))
      : sortedAllDepts;

  const summary = aggregateDashboardStats(
    activeDepts,
    store.communes,
    selectedDepartements,
    selectedCommunes,
    communeSearch,
    store.ageSexDemographics
  );
  return { departements: activeDepts, summary };
}

export function memoryListBureaus(departementFilter?: string): BureauDto[] {
  const store = getStore();
  const filtered = departementFilter
    ? store.bureaus.filter((b) => b.departementCode === departementFilter)
    : store.bureaus;
  return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
}

export function memoryRecordRegistrationAndDelivery(params: {
  communeName: string;
  deltaFemme: number;
  deltaHomme: number;
  deltaLivres: number;
  userUid: string;
  userEmail: string;
  note?: string;
}) {
  const store = getStore();
  const row = store.communes.find((c) => c.name === params.communeName);
  if (!row) return null;

  const now = new Date().toISOString();
  row.femmeCount += params.deltaFemme;
  row.hommeCount += params.deltaHomme;
  row.totalInscrits = row.femmeCount + row.hommeCount;
  row.totalLivres = Math.min(row.totalInscrits, row.totalLivres + params.deltaLivres);
  row.updatedAt = now;

  for (const b of store.bureaus) {
    if (b.communeName === params.communeName) {
      b.todayInscriptions += params.deltaFemme + params.deltaHomme;
      b.todayDeliveries += params.deltaLivres;
      b.updatedAt = now;
    }
  }

  store.auditLogs.unshift({
    id: store.nextAuditId++,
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
    createdAt: now,
  });

  return { ...row };
}

export function memoryUpdateBureauStatus(params: {
  bureauId: number;
  status: 'active' | 'maintenance' | 'high_load';
  stationsCount?: number;
  userUid: string;
  userEmail: string;
}) {
  const store = getStore();
  const row = store.bureaus.find((b) => b.id === params.bureauId);
  if (!row) return null;

  const now = new Date().toISOString();
  row.status = params.status;
  if (typeof params.stationsCount === 'number') {
    row.stationsCount = params.stationsCount;
  }
  row.updatedAt = now;

  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: params.userUid,
    userEmail: params.userEmail,
    action: 'UPDATE_BUREAU_STATUS',
    targetType: 'bureau',
    targetName: row.code,
    deltaFemme: 0,
    deltaHomme: 0,
    deltaLivres: 0,
    details: `Statut du bureau ${row.name} mis à jour vers "${params.status}".`,
    createdAt: now,
  });

  return { ...row };
}

export function memoryListAuditLogs(limit = 30) {
  const store = getStore();
  return store.auditLogs.slice(0, limit).map((r) => ({ ...r }));
}

export function memoryListImportBatches(
  limit = 15,
  importType?: ImportType
): ImportBatchDto[] {
  const store = getStore();
  const list = importType
    ? store.importBatches.filter((b) => b.importType === importType)
    : store.importBatches;
  return list.slice(0, limit).map((b) => ({
    ...b,
    warnings: [...b.warnings],
  }));
}

function ensureMemoryDepartement(store: MemoryStore, departementCode: string) {
  if (store.departements.some((d) => d.code === departementCode)) return;
  const maxOrder = store.departements.reduce(
    (max, d) => Math.max(max, d.sortOrder),
    0
  );
  store.departements.push({
    code: departementCode,
    label: departementCode,
    livraisonLabel: departementCode,
    category: 'national',
    colorDonut: '#1E73E8',
    colorTreemap: '#38BDF8',
    sortOrder: maxOrder + 1,
  });
}

export function memoryImportLivraisonsBatch(params: {
  parsed: ParsedLivraisonResult;
  mode: ImportMode;
  fileName: string;
  userUid: string;
  userEmail: string;
}): ImportBatchDto {
  const store = getStore();
  const now = new Date().toISOString();

  if (params.mode === 'replace') {
    for (const c of store.communes) {
      c.totalLivres = 0;
      c.updatedAt = now;
    }
  }

  const looseCommuneKey = (name: string) =>
    name.replace(/[\s'’.\-()]/g, '').toUpperCase();
  const affectedNames = new Set<string>();

  for (const item of params.parsed.items) {
    ensureMemoryDepartement(store, item.departementCode);
    const targetLoose = looseCommuneKey(item.communeName);
    const existing =
      store.communes.find((c) => c.name === item.communeName) ??
      store.communes.find((c) => looseCommuneKey(c.name) === targetLoose);

    if (existing) {
      if (item.departementCode !== '(Blank)') {
        existing.departementCode = item.departementCode;
      }
      existing.totalLivres = existing.totalLivres + item.qty;
      existing.updatedAt = now;
      affectedNames.add(existing.name);
    } else {
      const coords = resolveFallbackCoords(item.departementCode);
      store.communes.push({
        id: store.nextCommuneId++,
        departementCode: item.departementCode,
        name: item.communeName,
        femmeCount: 0,
        hommeCount: 0,
        totalInscrits: 0,
        totalLivres: item.qty,
        latitude: coords.latitude,
        longitude: coords.longitude,
        updatedAt: now,
      });
      affectedNames.add(item.communeName);
    }
  }

  if (params.mode === 'replace') {
    store.communes = store.communes.filter(
      (c) => c.totalInscrits > 0 || c.totalLivres > 0
    );
  }

  const affectedCount = affectedNames.size;

  const batch: ImportBatchDto = {
    id: store.nextImportBatchId++,
    importType: 'livraisons',
    mode: params.mode,
    fileName: params.fileName,
    rowsProcessed: params.parsed.rowsRead,
    communesAffected: affectedCount,
    totalQuantity: params.parsed.totalQty,
    userEmail: params.userEmail,
    warnings: [...params.parsed.warnings],
    createdAt: now,
  };
  store.importBatches.unshift(batch);

  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: params.userUid,
    userEmail: params.userEmail,
    action: 'IMPORT_LIVRAISONS',
    targetType: 'import',
    targetName: params.fileName,
    deltaFemme: 0,
    deltaHomme: 0,
    deltaLivres: params.parsed.totalQty,
    details: `Import livraisons (${params.mode === 'add' ? 'cumul' : 'remplacement'}) : ${affectedCount} commune(s), ${params.parsed.totalQty} cartes.`,
    createdAt: now,
  });

  return { ...batch, warnings: [...batch.warnings] };
}

export function memoryImportInscriptionsBatch(params: {
  parsed: ParsedInscriptionResult;
  mode: ImportMode;
  fileName: string;
  userUid: string;
  userEmail: string;
}): ImportBatchDto {
  const store = getStore();
  const now = new Date().toISOString();
  let hasUserLivraisons = true;

  if (params.mode === 'replace') {
    hasUserLivraisons = store.importBatches.some(
      (b) => b.importType === 'livraisons'
    );
    if (!hasUserLivraisons) {
      store.communes = [];
    } else {
      for (const c of store.communes) {
        c.codDepartement = undefined;
        c.codCommune = undefined;
        c.femmeCount = 0;
        c.hommeCount = 0;
        c.totalInscrits = 0;
        c.updatedAt = now;
      }
    }
  }

  const looseCommuneKey = (name: string) =>
    name.replace(/[\s'’.\-()]/g, '').toUpperCase();
  const affectedNames = new Set<string>();

  for (const item of params.parsed.items) {
    ensureMemoryDepartement(store, item.departementCode);
    const targetLoose = looseCommuneKey(item.communeName);
    const existing =
      store.communes.find((c) => c.name === item.communeName) ??
      store.communes.find((c) => looseCommuneKey(c.name) === targetLoose);

    if (existing) {
      if (item.departementCode !== '(Blank)') {
        existing.departementCode = item.departementCode;
      }
      if (item.codDepartement) existing.codDepartement = item.codDepartement;
      if (item.codCommune) existing.codCommune = item.codCommune;
      existing.femmeCount += item.femmeCount;
      existing.hommeCount += item.hommeCount;
      existing.totalInscrits = existing.femmeCount + existing.hommeCount;
      existing.updatedAt = now;
      affectedNames.add(existing.name);
    } else {
      const coords = resolveFallbackCoords(item.departementCode);
      store.communes.push({
        id: store.nextCommuneId++,
        departementCode: item.departementCode,
        codDepartement: item.codDepartement || undefined,
        codCommune: item.codCommune || undefined,
        name: item.communeName,
        femmeCount: item.femmeCount,
        hommeCount: item.hommeCount,
        totalInscrits: item.totalInscrits,
        totalLivres: 0,
        latitude: coords.latitude,
        longitude: coords.longitude,
        updatedAt: now,
      });
      affectedNames.add(item.communeName);
    }
  }

  if (params.mode === 'replace' && hasUserLivraisons) {
    store.communes = store.communes.filter(
      (c) => c.totalInscrits > 0 || c.totalLivres > 0
    );
  }

  const affectedCount = affectedNames.size;

  const batch: ImportBatchDto = {
    id: store.nextImportBatchId++,
    importType: 'inscriptions',
    mode: params.mode,
    fileName: params.fileName,
    rowsProcessed: params.parsed.rowsRead,
    communesAffected: affectedCount,
    totalQuantity: params.parsed.totalInscrits,
    userEmail: params.userEmail,
    warnings: [...params.parsed.warnings],
    createdAt: now,
  };
  store.importBatches.unshift(batch);

  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: params.userUid,
    userEmail: params.userEmail,
    action: 'IMPORT_INSCRIPTIONS',
    targetType: 'import',
    targetName: params.fileName,
    deltaFemme: params.parsed.totalFemme,
    deltaHomme: params.parsed.totalHomme,
    deltaLivres: 0,
    details: `Import inscriptions (${params.mode === 'add' ? 'cumul' : 'remplacement'}) : ${affectedCount} commune(s), ${params.parsed.totalInscrits} inscrits.`,
    createdAt: now,
  });

  return { ...batch, warnings: [...batch.warnings] };
}

export function memoryImportBureausBatch(params: {
  parsed: ParsedBureauResult;
  mode: ImportMode;
  fileName: string;
  userUid: string;
  userEmail: string;
}): ImportBatchDto {
  const store = getStore();
  const now = new Date().toISOString();

  if (params.mode === 'replace') {
    store.bureaus = [];
  }

  let affected = 0;

  for (const item of params.parsed.items) {
    ensureMemoryDepartement(store, item.departementCode);
    const fallback = resolveFallbackCoords(item.departementCode);
    const latitude = item.latitude ?? fallback.latitude;
    const longitude = item.longitude ?? fallback.longitude;

    const existing = store.bureaus.find((b) => b.code === item.code);
    if (existing) {
      existing.name = item.name;
      existing.departementCode = item.departementCode;
      existing.communeName = item.communeName;
      existing.address = item.address;
      existing.operatingHours = item.operatingHours || undefined;
      existing.contactPerson = item.contactPerson || undefined;
      existing.phone = item.phone || undefined;
      existing.status = item.status;
      existing.stationsCount = item.stationsCount;
      existing.dailyCapacity = item.dailyCapacity;
      existing.todayInscriptions = item.todayInscriptions;
      existing.todayDeliveries = item.todayDeliveries;
      existing.latitude = latitude;
      existing.longitude = longitude;
      existing.updatedAt = now;
    } else {
      store.bureaus.push({
        id: store.nextBureauId++,
        code: item.code,
        name: item.name,
        departementCode: item.departementCode,
        communeName: item.communeName,
        address: item.address,
        operatingHours: item.operatingHours || undefined,
        contactPerson: item.contactPerson || undefined,
        phone: item.phone || undefined,
        status: item.status,
        stationsCount: item.stationsCount,
        dailyCapacity: item.dailyCapacity,
        todayInscriptions: item.todayInscriptions,
        todayDeliveries: item.todayDeliveries,
        latitude,
        longitude,
        updatedAt: now,
      });
    }
    affected++;
  }

  const batch: ImportBatchDto = {
    id: store.nextImportBatchId++,
    importType: 'bureaus',
    mode: params.mode,
    fileName: params.fileName,
    rowsProcessed: params.parsed.rowsRead,
    communesAffected: affected,
    totalQuantity: params.parsed.totalStations,
    userEmail: params.userEmail,
    warnings: [...params.parsed.warnings],
    createdAt: now,
  };
  store.importBatches.unshift(batch);

  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: params.userUid,
    userEmail: params.userEmail,
    action: 'IMPORT_BUREAUS',
    targetType: 'import',
    targetName: params.fileName,
    deltaFemme: 0,
    deltaHomme: 0,
    deltaLivres: 0,
    details: `Import réseau des bureaux (${params.mode === 'add' ? 'fusion' : 'remplacement'}) : ${affected} bureau(x), ${params.parsed.totalStations} postes.`,
    createdAt: now,
  });

  return { ...batch, warnings: [...batch.warnings] };
}

export function memoryImportAgeSexBatch(params: {
  parsed: ParsedAgeSexResult;
  mode: ImportMode;
  fileName: string;
  userUid: string;
  userEmail: string;
}): ImportBatchDto {
  const store = getStore();
  const now = new Date().toISOString();
  const isInscr = params.parsed.kind === 'inscriptions_age_sexe';

  if (params.mode === 'replace') {
    for (const row of store.ageSexDemographics) {
      if (isInscr) {
        row.femmeInscrits = 0;
        row.hommeInscrits = 0;
        row.totalInscrits = 0;
      } else {
        row.femmeLivres = 0;
        row.hommeLivres = 0;
        row.totalLivres = 0;
      }
      row.pourcentageLivre = computeDeliveryRate(row.totalInscrits, row.totalLivres);
      row.updatedAt = now;
    }
  }

  let affected = 0;
  for (const item of params.parsed.items) {
    let row = store.ageSexDemographics.find((r) => r.ageGroup === item.ageGroup);
    if (!row) {
      row = {
        id: store.nextAgeSexId++,
        ageGroup: item.ageGroup,
        femmeInscrits: 0,
        hommeInscrits: 0,
        totalInscrits: 0,
        femmeLivres: 0,
        hommeLivres: 0,
        totalLivres: 0,
        pourcentageLivre: 0,
        sortOrder: item.sortOrder,
        updatedAt: now,
      };
      store.ageSexDemographics.push(row);
    }

    if (isInscr) {
      row.femmeInscrits += item.femme;
      row.hommeInscrits += item.homme;
      row.totalInscrits = row.femmeInscrits + row.hommeInscrits;
    } else {
      row.femmeLivres += item.femme;
      row.hommeLivres += item.homme;
      row.totalLivres = row.femmeLivres + row.hommeLivres;
    }
    row.sortOrder = item.sortOrder;
    row.pourcentageLivre = computeDeliveryRate(row.totalInscrits, row.totalLivres);
    row.updatedAt = now;
    affected++;
  }

  if (params.mode === 'replace') {
    store.ageSexDemographics = store.ageSexDemographics.filter(
      (r) =>
        r.femmeInscrits > 0 ||
        r.hommeInscrits > 0 ||
        r.femmeLivres > 0 ||
        r.hommeLivres > 0
    );
  }

  const batch: ImportBatchDto = {
    id: store.nextImportBatchId++,
    importType: params.parsed.kind,
    mode: params.mode,
    fileName: params.fileName,
    rowsProcessed: params.parsed.rowsRead,
    communesAffected: affected,
    totalQuantity: params.parsed.totalQty,
    userEmail: params.userEmail,
    warnings: [...params.parsed.warnings],
    createdAt: now,
  };
  store.importBatches.unshift(batch);

  store.auditLogs.unshift({
    id: store.nextAuditId++,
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
    createdAt: now,
  });

  return { ...batch, warnings: [...batch.warnings] };
}

export function memoryGetBootstrapStatus(envPasscodeConfigured: boolean) {
  const store = getStore();
  const adminCount = store.users.filter((u) => u.role === 'admin').length;
  return {
    needsInitialAdmin: canBootstrapInitialAdmin({
      adminCount,
      envPasscodeConfigured,
    }),
    hasEnvAdmin: envPasscodeConfigured,
  };
}

export async function memoryBootstrapInitialAdmin(params: {
  email: string;
  password: string;
  displayName?: string | null;
  envPasscodeConfigured: boolean;
}) {
  const store = getStore();
  const adminCount = store.users.filter((u) => u.role === 'admin').length;
  if (
    !canBootstrapInitialAdmin({
      adminCount,
      envPasscodeConfigured: params.envPasscodeConfigured,
    })
  ) {
    return { forbidden: true as const };
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  if (store.users.some((u) => u.email === normalizedEmail)) {
    return { conflict: true as const };
  }

  const now = new Date().toISOString();
  const passwordHash = await hashPassword(params.password);
  const user: MemoryUser = {
    id: store.nextUserId++,
    uid: `adm_${crypto.randomUUID()}`,
    email: normalizedEmail,
    name: params.displayName?.trim() || 'Administrateur ONI',
    passwordHash,
    role: 'admin',
    isActive: true,
    createdAt: now,
    lastLoginAt: now,
  };
  store.users.push(user);

  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: user.uid,
    userEmail: user.email,
    action: 'BOOTSTRAP_ADMIN',
    targetType: 'user',
    targetName: user.email,
    deltaFemme: 0,
    deltaHomme: 0,
    deltaLivres: 0,
    details: `Initialisation du compte administrateur principal (${user.email}).`,
    createdAt: now,
  });

  const token = generateSessionToken();
  store.sessions.push({
    userId: user.id,
    tokenHash: hashSessionToken(token),
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  });

  return {
    user: {
      id: user.id,
      uid: user.uid,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
    },
    token,
  };
}

export function memoryEnsureEnvAdminSession(email: string) {
  const store = getStore();
  const normalizedEmail = email.trim().toLowerCase();
  const now = new Date().toISOString();
  let found = store.users.find((u) => u.email === normalizedEmail);
  if (!found) {
    found = {
      id: store.nextUserId++,
      uid: `adm_${crypto.randomUUID()}`,
      email: normalizedEmail,
      name: 'Administrateur Principal',
      passwordHash: '',
      role: 'admin',
      isActive: true,
      createdAt: now,
      lastLoginAt: now,
    };
    store.users.push(found);
  } else {
    found.role = 'admin';
    found.isActive = true;
    found.lastLoginAt = now;
  }

  const token = generateSessionToken();
  store.sessions.push({
    userId: found.id,
    tokenHash: hashSessionToken(token),
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  });

  return {
    status: 'ok' as const,
    user: {
      id: found.id,
      uid: found.uid,
      email: found.email,
      name: found.name,
      role: found.role,
      isActive: found.isActive,
    },
    token,
  };
}

export async function memoryAuthenticateUser(params: {
  email: string;
  password: string;
}): Promise<
  | {
      status: 'ok';
      user: {
        id: number;
        uid: string;
        email: string;
        name: string | null;
        role: AccountRole;
        isActive: boolean;
      };
      token: string;
    }
  | { status: 'inactive' }
  | { status: 'invalid' }
> {
  const store = getStore();
  const normalizedEmail = params.email.trim().toLowerCase();
  const found = store.users.find((u) => u.email === normalizedEmail);
  if (!found || !found.passwordHash) {
    await verifyPassword(
      params.password,
      '00000000000000000000000000000000:00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000'
    );
    return { status: 'invalid' };
  }

  const valid = await verifyPassword(params.password, found.passwordHash);
  if (!valid) return { status: 'invalid' };

  if (!found.isActive) {
    return { status: 'inactive' };
  }

  found.lastLoginAt = new Date().toISOString();
  const token = generateSessionToken();
  store.sessions.push({
    userId: found.id,
    tokenHash: hashSessionToken(token),
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  });

  return {
    status: 'ok',
    user: {
      id: found.id,
      uid: found.uid,
      email: found.email,
      name: found.name,
      role: found.role,
      isActive: found.isActive,
    },
    token,
  };
}

export function memoryFindUserBySessionToken(token: string) {
  const store = getStore();
  const now = Date.now();
  store.sessions = store.sessions.filter((s) => s.expiresAt > now);
  const tokenHash = hashSessionToken(token);
  const session = store.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) return null;
  const user = store.users.find((u) => u.id === session.userId);
  if (!user || !user.isActive) return null;
  return {
    id: user.id,
    uid: user.uid,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
  };
}

export function memoryDeleteUserSession(token: string) {
  const store = getStore();
  const tokenHash = hashSessionToken(token);
  store.sessions = store.sessions.filter((s) => s.tokenHash !== tokenHash);
}

export function memoryListUsers() {
  const store = getStore();
  return [...store.users]
    .sort((a, b) => a.id - b.id)
    .map((u) => ({
      id: u.id,
      uid: u.uid,
      email: u.email,
      name: u.name,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt,
    }));
}

export async function memoryCreateUserByAdmin(params: {
  email: string;
  password: string;
  displayName?: string | null;
  role: AccountRole;
  isActive: boolean;
  actorUid: string;
  actorEmail: string;
}) {
  const store = getStore();
  const normalizedEmail = params.email.trim().toLowerCase();
  if (store.users.some((u) => u.email === normalizedEmail)) {
    return { conflict: true as const };
  }

  const now = new Date().toISOString();
  const passwordHash = await hashPassword(params.password);
  const prefix = params.role === 'admin' ? 'adm' : 'op';
  const user: MemoryUser = {
    id: store.nextUserId++,
    uid: `${prefix}_${crypto.randomUUID()}`,
    email: normalizedEmail,
    name: params.displayName?.trim() || null,
    passwordHash,
    role: params.role,
    isActive: params.isActive,
    createdAt: now,
    lastLoginAt: now,
  };
  store.users.push(user);

  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: params.actorUid,
    userEmail: params.actorEmail,
    action: 'CREATE_USER',
    targetType: 'user',
    targetName: user.email,
    deltaFemme: 0,
    deltaHomme: 0,
    deltaLivres: 0,
    details: `Création du compte ${user.role} (${user.email}, statut : ${user.isActive ? 'actif' : 'désactivé'}).`,
    createdAt: now,
  });

  return {
    user: {
      id: user.id,
      uid: user.uid,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
    },
  };
}

export function memorySetUserActiveByAdmin(params: {
  targetUserId: number;
  isActive: boolean;
  actorUserId: number;
  actorUid: string;
  actorEmail: string;
}) {
  const store = getStore();
  const target = store.users.find((u) => u.id === params.targetUserId);
  if (!target) return { notFound: true as const };

  const guard = validateStatusChange({
    actorUserId: params.actorUserId,
    targetUser: target,
    nextIsActive: params.isActive,
    allUsers: store.users,
  });
  if (!guard.ok) {
    return { error: guard.reason };
  }

  target.isActive = params.isActive;
  if (!params.isActive) {
    store.sessions = store.sessions.filter((s) => s.userId !== target.id);
  }

  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: params.actorUid,
    userEmail: params.actorEmail,
    action: params.isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
    targetType: 'user',
    targetName: target.email,
    deltaFemme: 0,
    deltaHomme: 0,
    deltaLivres: 0,
    details: `${params.isActive ? 'Activation' : 'Désactivation'} du compte ${target.email}.`,
    createdAt: new Date().toISOString(),
  });

  return {
    user: {
      id: target.id,
      uid: target.uid,
      email: target.email,
      name: target.name,
      role: target.role,
      isActive: target.isActive,
      createdAt: target.createdAt,
      lastLoginAt: target.lastLoginAt,
    },
  };
}

export function memoryDeleteUserByAdmin(params: {
  targetUserId: number;
  actorUserId: number;
  actorUid: string;
  actorEmail: string;
}) {
  const store = getStore();
  const idx = store.users.findIndex((u) => u.id === params.targetUserId);
  if (idx === -1) return { notFound: true as const };
  const target = store.users[idx];

  const guard = validateUserDeletion({
    actorUserId: params.actorUserId,
    targetUser: target,
    allUsers: store.users,
  });
  if (!guard.ok) {
    return { error: guard.reason };
  }

  store.users.splice(idx, 1);
  store.sessions = store.sessions.filter((s) => s.userId !== target.id);

  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: params.actorUid,
    userEmail: params.actorEmail,
    action: 'DELETE_USER',
    targetType: 'user',
    targetName: target.email,
    deltaFemme: 0,
    deltaHomme: 0,
    deltaLivres: 0,
    details: `Suppression définitive du compte ${target.email}.`,
    createdAt: new Date().toISOString(),
  });

  return { deletedEmail: target.email };
}

export function memoryResetAdminAccounts(params: {
  actorUid: string;
  actorEmail: string;
}): { deletedCount: number } {
  const store = getStore();
  const adminIds = new Set(
    store.users.filter((u) => u.role === 'admin').map((u) => u.id)
  );
  const deletedCount = adminIds.size;

  store.users = store.users.filter((u) => u.role !== 'admin');
  store.sessions = store.sessions.filter((s) => !adminIds.has(s.userId));

  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: params.actorUid,
    userEmail: params.actorEmail,
    action: 'RESET_ADMIN',
    targetType: 'user',
    targetName: 'ADMIN_ACCOUNTS',
    deltaFemme: 0,
    deltaHomme: 0,
    deltaLivres: 0,
    details: `Réinitialisation des comptes administrateur (${deletedCount} compte(s) supprimé(s)).`,
    createdAt: new Date().toISOString(),
  });

  return { deletedCount };
}

export function memoryGetSiteConfig(includeHidden = false): SiteConfigPayload {
  const store = getStore();
  const pages = [...store.customPages]
    .filter((p) => includeHidden || p.visible)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
    .map((p) => ({
      ...p,
      blocks: p.blocks.map((b) => ({ ...b })),
    }));
  return {
    design: mergeDesignConfig(store.siteDesign),
    pages,
  };
}

export function memoryUpdateSiteDesign(params: {
  design: Partial<SiteDesignConfig>;
  userUid: string;
  userEmail: string;
}): SiteDesignConfig {
  const store = getStore();
  const next = mergeDesignConfig(params.design);
  store.siteDesign = next;
  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: params.userUid,
    userEmail: params.userEmail,
    action: 'UPDATE_SITE_DESIGN',
    targetType: 'design',
    targetName: next.appTitle,
    deltaFemme: 0,
    deltaHomme: 0,
    deltaLivres: 0,
    details: `Mise à jour de l'apparence et des menus (${next.appTitle}).`,
    createdAt: new Date().toISOString(),
  });
  return mergeDesignConfig(next);
}

export function memoryCreateCustomPage(params: {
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
}): { page?: CustomPageDto; conflict?: true } {
  const store = getStore();
  const slug = slugifyMenuLabel(params.slug?.trim() || params.menuLabel);
  if (store.customPages.some((p) => p.slug === slug)) {
    return { conflict: true };
  }
  const maxOrder = store.customPages.reduce(
    (max, p) => Math.max(max, p.sortOrder),
    0
  );
  const now = new Date().toISOString();
  const page: CustomPageDto = {
    id: store.nextCustomPageId++,
    slug,
    menuLabel: params.menuLabel.trim(),
    icon: params.icon,
    title: params.title.trim(),
    subtitle: params.subtitle.trim(),
    layout: params.layout,
    blocks: params.blocks.map((b) => ({ ...b })),
    visible: params.visible,
    sortOrder: maxOrder + 1,
    updatedAt: now,
  };
  store.customPages.push(page);
  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: params.userUid,
    userEmail: params.userEmail,
    action: 'CREATE_CUSTOM_PAGE',
    targetType: 'page',
    targetName: page.slug,
    deltaFemme: 0,
    deltaHomme: 0,
    deltaLivres: 0,
    details: `Création du menu & page "${page.menuLabel}" (/${page.slug}).`,
    createdAt: now,
  });
  return { page: { ...page, blocks: page.blocks.map((b) => ({ ...b })) } };
}

export function memoryUpdateCustomPage(params: {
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
}): CustomPageDto | null {
  const store = getStore();
  const found = store.customPages.find((p) => p.id === params.id);
  if (!found) return null;

  const now = new Date().toISOString();
  if (typeof params.menuLabel === 'string') found.menuLabel = params.menuLabel.trim();
  if (params.icon) found.icon = params.icon;
  if (typeof params.title === 'string') found.title = params.title.trim();
  if (typeof params.subtitle === 'string') found.subtitle = params.subtitle.trim();
  if (params.layout) found.layout = params.layout;
  if (Array.isArray(params.blocks)) {
    found.blocks = params.blocks.map((b) => ({ ...b }));
  }
  if (typeof params.visible === 'boolean') found.visible = params.visible;
  if (typeof params.sortOrder === 'number') found.sortOrder = params.sortOrder;
  found.updatedAt = now;

  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: params.userUid,
    userEmail: params.userEmail,
    action: 'UPDATE_CUSTOM_PAGE',
    targetType: 'page',
    targetName: found.slug,
    deltaFemme: 0,
    deltaHomme: 0,
    deltaLivres: 0,
    details: `Mise à jour de la page "${found.menuLabel}".`,
    createdAt: now,
  });

  return { ...found, blocks: found.blocks.map((b) => ({ ...b })) };
}

export function memoryDeleteCustomPage(params: {
  id: number;
  userUid: string;
  userEmail: string;
}): boolean {
  const store = getStore();
  const idx = store.customPages.findIndex((p) => p.id === params.id);
  if (idx === -1) return false;
  const [removed] = store.customPages.splice(idx, 1);
  store.auditLogs.unshift({
    id: store.nextAuditId++,
    userUid: params.userUid,
    userEmail: params.userEmail,
    action: 'DELETE_CUSTOM_PAGE',
    targetType: 'page',
    targetName: removed.slug,
    deltaFemme: 0,
    deltaHomme: 0,
    deltaLivres: 0,
    details: `Suppression du menu & page "${removed.menuLabel}".`,
    createdAt: new Date().toISOString(),
  });
  return true;
}
