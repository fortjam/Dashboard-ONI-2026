import { extractAgeSortOrder } from './oniMetrics.ts';

export type ImportMode = 'replace' | 'add';

export interface ParsedLivraisonItem {
  departementCode: string;
  communeName: string;
  qty: number;
}

export interface ParsedLivraisonResult {
  items: ParsedLivraisonItem[];
  totalQty: number;
  rowsRead: number;
  skippedRows: number;
  warnings: string[];
}

export interface ParsedInscriptionItem {
  codDepartement: string;
  codCommune: string;
  departementCode: string;
  communeName: string;
  femmeCount: number;
  hommeCount: number;
  totalInscrits: number;
}

export interface ParsedInscriptionResult {
  items: ParsedInscriptionItem[];
  totalFemme: number;
  totalHomme: number;
  totalInscrits: number;
  rowsRead: number;
  skippedRows: number;
  warnings: string[];
}

export function normalizeHeaderName(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function sanitizeImportedText(raw: string): string {
  return raw
    .replace(/[\x00-\x1f\x7f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeTerritoryText(raw: string): string {
  return sanitizeImportedText(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[’'`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

const DEPT_ALIASES: Record<string, string> = {
  '': '(Blank)',
  BLANK: '(Blank)',
  '(BLANK)': '(Blank)',
  'NON DEFINI': '(Blank)',
  'NON SPECIFIE': '(Blank)',
  'GRANDE ANSE': 'GRAND ANSE',
  'GRANDE-ANSE': 'GRAND ANSE',
  'GRAND-ANSE': 'GRAND ANSE',
  'NORD EST': 'NORD EST',
  'NORD-EST': 'NORD EST',
  'NORD OUEST': 'NORD OUEST',
  'NORD-OUEST': 'NORD OUEST',
  'SUD EST': 'SUD EST',
  'SUD-EST': 'SUD EST',
  'ARTIBONITE': 'ARTIBONITE',
  'CENTRE': 'CENTRE',
  'NIPPES': 'NIPPES',
  'NORD': 'NORD',
  'OUEST': 'OUEST',
  'SUD': 'SUD',
  'AMERIQUE': 'AMERIQUE',
  'AMERIQUES': 'AMERIQUE',
  'NORTH AMERICA': 'AMERIQUE',
  'USA': 'AMERIQUE',
  'ETATS-UNIS': 'AMERIQUE',
  'CARAIBES': 'CARAIBES',
  'CARIBBEAN': 'CARAIBES',
  'EUROPE': 'EUROPE',
  'ASIE': 'ASIE',
  'ASIA': 'ASIE',
};

const COMMUNE_ALIASES: Record<string, string> = {
  'PORT AU PRINCE': 'PORT-AU-PRINCE',
  'PETION VILLE': 'PETION-VILLE',
  'CROIX DES BOUQUETS': 'CROIX-DES-BOUQUETS',
  'CITE-SOLEIL': 'CITE SOLEIL',
  'LES-CAYES': 'LES CAYES',
  'CAYES': 'LES CAYES',
  'CAP HAITIEN': 'CAP-HAITIEN',
  'CAP-HAITIEN': 'CAP-HAITIEN',
  'PORT DE PAIX': 'PORT-DE-PAIX',
  'SAINT MARC': 'SAINT-MARC',
  'FORT LIBERTE': 'FORT-LIBERTE',
  'PETIT GOAVE': 'PETIT-GOAVE',
  'GRAND GOAVE': 'GRAND-GOAVE',
  'REPUBLIQUE DOMINICAINE': 'REP. DOMINICAINE',
  'REP DOMINICAINE': 'REP. DOMINICAINE',
  'DOMINICAN REPUBLIC': 'REP. DOMINICAINE',
  'ETATS UNIS': 'ETATS-UNIS (MIAMI)',
  'MIAMI': 'ETATS-UNIS (MIAMI)',
  'NEW YORK': 'ETATS-UNIS (NEW YORK)',
  'BOSTON': 'ETATS-UNIS (BOSTON)',
  'PARIS': 'FRANCE (PARIS)',
  'FRANCE': 'FRANCE (PARIS)',
  'MONTREAL': 'CANADA (MONTREAL)',
  'CANADA': 'CANADA (MONTREAL)',
  'SANTIAGO': 'CHILI',
  'CHILI (SANTIAGO)': 'CHILI',
  'CHILI': 'CHILI',
  'SAO PAULO': 'BRESIL',
  'BRESIL (SAO PAULO)': 'BRESIL',
  'BRESIL': 'BRESIL',
};

export function canonicalizeDepartement(raw: unknown): string {
  const text = normalizeTerritoryText(String(raw ?? ''));
  if (!text) return '(Blank)';
  const spaceNorm = text.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  return DEPT_ALIASES[text] ?? DEPT_ALIASES[spaceNorm] ?? text;
}

export function canonicalizeCommune(raw: unknown): string {
  const text = normalizeTerritoryText(String(raw ?? ''));
  if (!text) return '';
  const spaceNorm = text.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  return COMMUNE_ALIASES[text] ?? COMMUNE_ALIASES[spaceNorm] ?? text;
}

export function parseNonNegativeInt(raw: unknown, fieldLabel: string, rowNum: number): number {
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return 0;
  }
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) {
      throw new Error(`Ligne ${rowNum} : valeur invalide pour "${fieldLabel}" (${raw}).`);
    }
    return Math.round(raw);
  }
  const cleaned = String(raw)
    .trim()
    .replace(/\u00a0/g, '')
    .replace(/\s+/g, '')
    .replace(/,/g, '');
  if (!/^\d+$/.test(cleaned)) {
    throw new Error(
      `Ligne ${rowNum} : valeur numérique attendue pour "${fieldLabel}", reçu "${String(raw)}".`
    );
  }
  const parsed = Number(cleaned);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new Error(`Ligne ${rowNum} : nombre hors limites pour "${fieldLabel}".`);
  }
  return parsed;
}

function buildNormalizedRowMap(row: Record<string, unknown>): Map<string, unknown> {
  const map = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) {
    const norm = normalizeHeaderName(k);
    if (norm) {
      map.set(norm, v);
    }
  }
  return map;
}

function pickColumn(
  rowMap: Map<string, unknown>,
  candidates: string[]
): { found: boolean; value: unknown } {
  for (const key of candidates) {
    if (rowMap.has(key)) {
      return { found: true, value: rowMap.get(key) };
    }
  }
  return { found: false, value: undefined };
}

function isBlankRow(row: Record<string, unknown>): boolean {
  return Object.values(row).every(
    (v) => v === null || v === undefined || String(v).trim() === ''
  );
}

const LIVRAISON_DEPT_KEYS = [
  'RESIDENCE_DEPARTMENT',
  'RESIDENCE_DEPARTEMENT',
  'DEPARTEMENT',
  'DEPARTMENT',
];
const LIVRAISON_COMMUNE_KEYS = ['RESIDENCE_COMMUNE', 'COMMUNE'];
const LIVRAISON_QTY_KEYS = ['QTY', 'QUANTITE', 'QUANTITY', 'TOTAL_LIVRES', 'LIVRES'];

/**
 * Parses rows from the Livraison Excel/CSV format:
 * Headers: Residence Department | Residence Commune | QTY
 */
export function parseLivraisonRows(
  rows: Record<string, unknown>[]
): ParsedLivraisonResult {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Le fichier de livraison est vide ou ne contient aucune ligne de données.');
  }

  const firstNonEmpty = rows.find((r) => !isBlankRow(r));
  if (!firstNonEmpty) {
    throw new Error('Le fichier de livraison ne contient aucune ligne valide.');
  }

  const headerMap = buildNormalizedRowMap(firstNonEmpty);
  const hasDept = pickColumn(headerMap, LIVRAISON_DEPT_KEYS).found;
  const hasCommune = pickColumn(headerMap, LIVRAISON_COMMUNE_KEYS).found;
  const hasQty = pickColumn(headerMap, LIVRAISON_QTY_KEYS).found;

  if (!hasDept || !hasCommune || !hasQty) {
    throw new Error(
      'En-têtes invalides pour la livraison. Colonnes attendues : "Residence Department", "Residence Commune", "QTY".'
    );
  }

  const aggregated = new Map<string, ParsedLivraisonItem>();
  const warnings: string[] = [];
  let rowsRead = 0;
  let skippedRows = 0;
  let totalQty = 0;

  rows.forEach((rawRow, idx) => {
    const rowNum = idx + 2; // 1-based Excel row with header at row 1
    if (isBlankRow(rawRow)) {
      skippedRows++;
      return;
    }

    const map = buildNormalizedRowMap(rawRow);
    const deptRaw = pickColumn(map, LIVRAISON_DEPT_KEYS).value;
    const communeRaw = pickColumn(map, LIVRAISON_COMMUNE_KEYS).value;
    const qtyRaw = pickColumn(map, LIVRAISON_QTY_KEYS).value;

    const communeName = canonicalizeCommune(communeRaw);
    if (!communeName) {
      skippedRows++;
      warnings.push(`Ligne ${rowNum} ignorée : "Residence Commune" vide.`);
      return;
    }

    // Ignore Excel summary "Grand Total" / "Total général" rows if present
    if (
      communeName === 'TOTAL' ||
      communeName === 'GRAND TOTAL' ||
      communeName === 'TOTAL GENERAL'
    ) {
      skippedRows++;
      return;
    }

    const departementCode = canonicalizeDepartement(deptRaw);
    const qty = parseNonNegativeInt(qtyRaw, 'QTY', rowNum);

    rowsRead++;
    totalQty += qty;

    const key = `${departementCode}::${communeName}`;
    const existing = aggregated.get(key);
    if (existing) {
      existing.qty += qty;
    } else {
      aggregated.set(key, {
        departementCode,
        communeName,
        qty,
      });
    }
  });

  if (aggregated.size === 0) {
    throw new Error('Aucune ligne exploitable trouvée dans le fichier de livraison.');
  }

  return {
    items: Array.from(aggregated.values()),
    totalQty,
    rowsRead,
    skippedRows,
    warnings: warnings.slice(0, 20),
  };
}

const INSC_COD_DEPT_KEYS = ['COD_DEPARTEMENT', 'CODE_DEPARTEMENT', 'COD_DEPARTMENT'];
const INSC_COD_COMMUNE_KEYS = ['COD_COMMUNE', 'CODE_COMMUNE'];
const INSC_COMMUNE_KEYS = ['COMMUNE', 'RESIDENCE_COMMUNE'];
const INSC_DEPT_KEYS = ['DEPARTEMENT', 'DEPARTMENT', 'RESIDENCE_DEPARTMENT'];
const INSC_FEMME_KEYS = ['FEMME', 'FEMMES', 'FEMALE'];
const INSC_HOMME_KEYS = ['HOMME', 'HOMMES', 'MALE'];
const INSC_TOTAL_KEYS = ['TOTAL', 'TOTAL_INSCRITS'];

/**
 * Parses rows from the Inscriptions Excel/CSV format:
 * Headers: COD DEPARTEMENT | COD COMMUNE | COMMUNE | DEPARTEMENT | FEMME | HOMME | TOTAL
 */
export function parseInscriptionRows(
  rows: Record<string, unknown>[]
): ParsedInscriptionResult {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Le fichier d\'inscriptions est vide ou ne contient aucune ligne de données.');
  }

  const firstNonEmpty = rows.find((r) => !isBlankRow(r));
  if (!firstNonEmpty) {
    throw new Error('Le fichier d\'inscriptions ne contient aucune ligne valide.');
  }

  const headerMap = buildNormalizedRowMap(firstNonEmpty);
  const hasCodDept = pickColumn(headerMap, INSC_COD_DEPT_KEYS).found;
  const hasCodCommune = pickColumn(headerMap, INSC_COD_COMMUNE_KEYS).found;
  const hasCommune = pickColumn(headerMap, INSC_COMMUNE_KEYS).found;
  const hasDept = pickColumn(headerMap, INSC_DEPT_KEYS).found;
  const hasFemme = pickColumn(headerMap, INSC_FEMME_KEYS).found;
  const hasHomme = pickColumn(headerMap, INSC_HOMME_KEYS).found;

  if (!hasCodDept || !hasCodCommune || !hasCommune || !hasDept || !hasFemme || !hasHomme) {
    throw new Error(
      'En-têtes invalides pour les inscriptions. Colonnes attendues : "COD DEPARTEMENT", "COD COMMUNE", "COMMUNE", "DEPARTEMENT", "FEMME", "HOMME", "TOTAL".'
    );
  }

  const aggregated = new Map<string, ParsedInscriptionItem>();
  const warnings: string[] = [];
  let rowsRead = 0;
  let skippedRows = 0;
  let totalFemme = 0;
  let totalHomme = 0;

  rows.forEach((rawRow, idx) => {
    const rowNum = idx + 2;
    if (isBlankRow(rawRow)) {
      skippedRows++;
      return;
    }

    const map = buildNormalizedRowMap(rawRow);
    const codDepartement = String(
      pickColumn(map, INSC_COD_DEPT_KEYS).value ?? ''
    ).trim();
    const codCommune = String(
      pickColumn(map, INSC_COD_COMMUNE_KEYS).value ?? ''
    ).trim();
    const communeName = canonicalizeCommune(
      pickColumn(map, INSC_COMMUNE_KEYS).value
    );

    if (!communeName) {
      skippedRows++;
      warnings.push(`Ligne ${rowNum} ignorée : "COMMUNE" vide.`);
      return;
    }

    if (
      communeName === 'TOTAL' ||
      communeName === 'GRAND TOTAL' ||
      communeName === 'TOTAL GENERAL'
    ) {
      skippedRows++;
      return;
    }

    const departementCode = canonicalizeDepartement(
      pickColumn(map, INSC_DEPT_KEYS).value
    );
    const femmeCount = parseNonNegativeInt(
      pickColumn(map, INSC_FEMME_KEYS).value,
      'FEMME',
      rowNum
    );
    const hommeCount = parseNonNegativeInt(
      pickColumn(map, INSC_HOMME_KEYS).value,
      'HOMME',
      rowNum
    );
    const totalCol = pickColumn(map, INSC_TOTAL_KEYS);
    const sum = femmeCount + hommeCount;

    if (totalCol.found && String(totalCol.value ?? '').trim() !== '') {
      const declaredTotal = parseNonNegativeInt(totalCol.value, 'TOTAL', rowNum);
      if (declaredTotal !== sum) {
        warnings.push(
          `Ligne ${rowNum} (${communeName}) : TOTAL (${declaredTotal}) diffère de FEMME+HOMME (${sum}); valeur calculée conservée.`
        );
      }
    }

    rowsRead++;
    totalFemme += femmeCount;
    totalHomme += hommeCount;

    const key = `${departementCode}::${communeName}`;
    const existing = aggregated.get(key);
    if (existing) {
      existing.femmeCount += femmeCount;
      existing.hommeCount += hommeCount;
      existing.totalInscrits += sum;
      if (codDepartement && !existing.codDepartement) {
        existing.codDepartement = codDepartement;
      }
      if (codCommune && !existing.codCommune) {
        existing.codCommune = codCommune;
      }
    } else {
      aggregated.set(key, {
        codDepartement,
        codCommune,
        departementCode,
        communeName,
        femmeCount,
        hommeCount,
        totalInscrits: sum,
      });
    }
  });

  if (aggregated.size === 0) {
    throw new Error('Aucune ligne exploitable trouvée dans le fichier d\'inscriptions.');
  }

  return {
    items: Array.from(aggregated.values()),
    totalFemme,
    totalHomme,
    totalInscrits: totalFemme + totalHomme,
    rowsRead,
    skippedRows,
    warnings: warnings.slice(0, 20),
  };
}

export interface ParsedBureauItem {
  code: string;
  name: string;
  departementCode: string;
  communeName: string;
  address: string;
  operatingHours: string;
  contactPerson: string;
  phone: string;
  status: 'active' | 'maintenance' | 'high_load';
  stationsCount: number;
  dailyCapacity: number;
  todayInscriptions: number;
  todayDeliveries: number;
  latitude: number | null;
  longitude: number | null;
}

export interface ParsedBureauResult {
  items: ParsedBureauItem[];
  totalStations: number;
  totalInscriptions: number;
  totalDeliveries: number;
  rowsRead: number;
  skippedRows: number;
  warnings: string[];
}

const BUREAU_NAME_KEYS = ['BUREAU', 'NOM_BUREAU', 'NOM_DU_BUREAU', 'SITE', 'CENTRE'];
const BUREAU_DEPT_KEYS = ['DEPARTEMENT', 'DEPARTMENT', 'RESIDENCE_DEPARTMENT'];
const BUREAU_COMMUNE_KEYS = ['COMMUNE', 'RESIDENCE_COMMUNE'];
const BUREAU_ID_KEYS = ['ID_BUREAU', 'CODE_BUREAU', 'CODE', 'ID'];
const BUREAU_ADDRESS_KEYS = ['ADRESSE', 'ADDRESS'];
const BUREAU_HOURS_KEYS = [
  'HEURE_DE_FONCTIONNEMENT',
  'HEURES_DE_FONCTIONNEMENT',
  'HORAIRE',
  'HEURES',
];
const BUREAU_CONTACT_KEYS = ['PERSONNE_DE_CONTACT', 'CONTACT', 'RESPONSABLE'];
const BUREAU_PHONE_KEYS = ['TELEPHONE', 'TEL', 'PHONE'];
const BUREAU_STATUS_KEYS = ['STATUT', 'STATUS'];
const BUREAU_LAT_PRIMARY_KEYS = ['LATITUDE', 'LAT'];
const BUREAU_LAT_ALT_KEYS = ['LATITUDE_Y', 'Y'];
const BUREAU_LNG_PRIMARY_KEYS = ['LONGITUDE', 'LON', 'LNG'];
const BUREAU_LNG_ALT_KEYS = ['LONGITUDE_X', 'X'];
const BUREAU_STATIONS_KEYS = [
  'TOTAL_POSTES',
  'POSTES',
  'STATIONS',
  'TOTAL_STATIONS',
  'TOTAL_KITS',
  'KITS',
  'NB_POSTES',
];
const BUREAU_CAPACITY_KEYS = ['CAPACITE', 'TOTAL_CAPACITE', 'DAILY_CAPACITY'];
const BUREAU_DELIVERIES_KEYS = [
  'TOTAL_LIVRES',
  'TOTAL_LIVRAISONS',
  'LIVRAISONS',
  'LIVRES',
  'TODAY_DELIVERIES',
  'TOTAL_LIVRE',
];
const BUREAU_INSCRIPTIONS_KEYS = [
  'TOTAL_INSCRITS',
  'INSCRITS',
  'TODAY_INSCRIPTIONS',
  'TOTAL_GENERAL',
  'TOTAL',
  'TOTAL_NOUVELLES',
  'TOTAL_NOUVEAU',
  'TOTAL_N',
];

function parseCoordinate(
  raw: unknown,
  min: number,
  max: number
): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < min || raw > max || raw === 0) return null;
    return raw;
  }
  const str = String(raw).trim().replace(/\u00a0/g, '').replace(/\s+/g, '');
  if (!str) return null;
  const normalized = str.replace(',', '.');
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < min || num > max || num === 0) return null;
  return num;
}

function normalizeBureauStatus(raw: unknown): 'active' | 'maintenance' | 'high_load' {
  const norm = normalizeTerritoryText(String(raw ?? ''));
  if (!norm) return 'active';
  if (
    norm.includes('MAINTENANCE') ||
    norm.includes('FERME') ||
    norm.includes('INACTIF') ||
    norm.includes('PANNE')
  ) {
    return 'maintenance';
  }
  if (
    norm.includes('AFFLUENCE') ||
    norm.includes('HIGH') ||
    norm.includes('SATURE') ||
    norm.includes('CHARGE')
  ) {
    return 'high_load';
  }
  return 'active';
}

function buildFallbackBureauCode(
  departementCode: string,
  bureauName: string,
  index: number
): string {
  const deptPart = departementCode.replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'ONI';
  const namePart = normalizeTerritoryText(bureauName)
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4) || 'SITE';
  return `ONI-${deptPart}-${namePart}-${String(index).padStart(2, '0')}`;
}

/**
 * Parses rows from the Réseau des Bureaux Excel/CSV format:
 * Headers: LONGITUDE X | LATITUDE Y | BUREAU | DEPARTEMENT | COMMUNE | ID_Bureau |
 *          TOTAL ... | Adresse | Heure de Fonctionnement | Personne de Contact | Téléphone | Latitude | Longitude
 */
export function parseBureauRows(
  rows: Record<string, unknown>[]
): ParsedBureauResult {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Le fichier du réseau des bureaux est vide ou ne contient aucune ligne.');
  }

  const firstNonEmpty = rows.find((r) => !isBlankRow(r));
  if (!firstNonEmpty) {
    throw new Error('Le fichier du réseau des bureaux ne contient aucune ligne valide.');
  }

  const headerMap = buildNormalizedRowMap(firstNonEmpty);
  const hasBureau = pickColumn(headerMap, BUREAU_NAME_KEYS).found;
  const hasDept = pickColumn(headerMap, BUREAU_DEPT_KEYS).found;
  const hasCommune = pickColumn(headerMap, BUREAU_COMMUNE_KEYS).found;

  if (!hasBureau || !hasDept || !hasCommune) {
    throw new Error(
      'En-têtes invalides pour les bureaux. Colonnes attendues : "BUREAU", "DEPARTEMENT", "COMMUNE", "ID_Bureau", "Adresse", "Heure de Fonctionnement", "Personne de Contact", "Téléphone", "Latitude", "Longitude" (ou "LATITUDE Y" / "LONGITUDE X").'
    );
  }

  const byCode = new Map<string, ParsedBureauItem>();
  const warnings: string[] = [];
  let rowsRead = 0;
  let skippedRows = 0;

  rows.forEach((rawRow, idx) => {
    const rowNum = idx + 2;
    if (isBlankRow(rawRow)) {
      skippedRows++;
      return;
    }

    const map = buildNormalizedRowMap(rawRow);
    const nameRaw = sanitizeImportedText(
      String(pickColumn(map, BUREAU_NAME_KEYS).value ?? '')
    );
    const deptRaw = pickColumn(map, BUREAU_DEPT_KEYS).value;
    const communeRaw = pickColumn(map, BUREAU_COMMUNE_KEYS).value;

    if (!nameRaw) {
      skippedRows++;
      warnings.push(`Ligne ${rowNum} ignorée : colonne "BUREAU" vide.`);
      return;
    }

    const nameUpper = normalizeTerritoryText(nameRaw);
    if (
      nameUpper === 'TOTAL' ||
      nameUpper === 'GRAND TOTAL' ||
      nameUpper === 'TOTAL GENERAL'
    ) {
      skippedRows++;
      return;
    }

    const departementCode = canonicalizeDepartement(deptRaw);
    const communeName = canonicalizeCommune(communeRaw) || nameUpper;
    const rawCode = sanitizeImportedText(
      String(pickColumn(map, BUREAU_ID_KEYS).value ?? '')
    );
    const code = (rawCode || buildFallbackBureauCode(departementCode, nameRaw, rowsRead + 1))
      .toUpperCase()
      .slice(0, 64);

    const address =
      sanitizeImportedText(String(pickColumn(map, BUREAU_ADDRESS_KEYS).value ?? '')) ||
      communeName;
    const operatingHours = sanitizeImportedText(
      String(pickColumn(map, BUREAU_HOURS_KEYS).value ?? '')
    );
    const contactPerson = sanitizeImportedText(
      String(pickColumn(map, BUREAU_CONTACT_KEYS).value ?? '')
    );
    const phone = sanitizeImportedText(
      String(pickColumn(map, BUREAU_PHONE_KEYS).value ?? '')
    );
    const status = normalizeBureauStatus(
      pickColumn(map, BUREAU_STATUS_KEYS).value
    );

    const stationsRaw = pickColumn(map, BUREAU_STATIONS_KEYS);
    const stationsCount = stationsRaw.found
      ? Math.max(1, parseNonNegativeInt(stationsRaw.value, 'Postes', rowNum) || 4)
      : 4;

    const capRaw = pickColumn(map, BUREAU_CAPACITY_KEYS);
    const dailyCapacity = capRaw.found
      ? Math.max(1, parseNonNegativeInt(capRaw.value, 'Capacité', rowNum) || 250)
      : 250;

    const delivRaw = pickColumn(map, BUREAU_DELIVERIES_KEYS);
    const todayDeliveries = delivRaw.found
      ? parseNonNegativeInt(delivRaw.value, 'Total Livrées', rowNum)
      : 0;

    const inscRaw = pickColumn(map, BUREAU_INSCRIPTIONS_KEYS);
    const todayInscriptions = inscRaw.found
      ? parseNonNegativeInt(inscRaw.value, 'Total Inscriptions', rowNum)
      : 0;

    const latPrimary = parseCoordinate(
      pickColumn(map, BUREAU_LAT_PRIMARY_KEYS).value,
      -90,
      90
    );
    const latAlt = parseCoordinate(
      pickColumn(map, BUREAU_LAT_ALT_KEYS).value,
      -90,
      90
    );
    const lngPrimary = parseCoordinate(
      pickColumn(map, BUREAU_LNG_PRIMARY_KEYS).value,
      -180,
      180
    );
    const lngAlt = parseCoordinate(
      pickColumn(map, BUREAU_LNG_ALT_KEYS).value,
      -180,
      180
    );

    const latitude = latPrimary ?? latAlt;
    const longitude = lngPrimary ?? lngAlt;

    if (latitude === null || longitude === null) {
      warnings.push(
        `Ligne ${rowNum} (${nameRaw}) : coordonnées GPS manquantes ou invalides, position départementale utilisée.`
      );
    }

    if (byCode.has(code)) {
      warnings.push(
        `Ligne ${rowNum} : ID_Bureau "${code}" en double dans le fichier (dernière ligne conservée).`
      );
    }

    rowsRead++;
    byCode.set(code, {
      code,
      name: nameRaw,
      departementCode,
      communeName,
      address,
      operatingHours,
      contactPerson,
      phone,
      status,
      stationsCount,
      dailyCapacity,
      todayInscriptions,
      todayDeliveries,
      latitude,
      longitude,
    });
  });

  if (byCode.size === 0) {
    throw new Error('Aucun bureau exploitable trouvé dans le fichier.');
  }

  const items = Array.from(byCode.values());
  const totalStations = items.reduce((s, b) => s + b.stationsCount, 0);
  const totalInscriptions = items.reduce((s, b) => s + b.todayInscriptions, 0);
  const totalDeliveries = items.reduce((s, b) => s + b.todayDeliveries, 0);

  return {
    items,
    totalStations,
    totalInscriptions,
    totalDeliveries,
    rowsRead,
    skippedRows,
    warnings: warnings.slice(0, 20),
  };
}

export type AgeSexImportKind = 'inscriptions_age_sexe' | 'livraisons_age_sexe';

export interface ParsedAgeSexItem {
  ageGroup: string;
  femme: number;
  homme: number;
  total: number;
  sortOrder: number;
}

export interface ParsedAgeSexResult {
  kind: AgeSexImportKind;
  items: ParsedAgeSexItem[];
  rowsRead: number;
  totalFemme: number;
  totalHomme: number;
  totalQty: number;
  warnings: string[];
}

export function canonicalizeAgeGroup(raw: unknown): string {
  const preTrimmed = String(raw ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  const lessMatch = preTrimmed.match(/^(?:<|moins\s+de)\s*(\d{1,3})(?:\s*ans?)?$/i);
  if (lessMatch) {
    return `<${lessMatch[1]}`;
  }

  const rawStr = sanitizeImportedText(preTrimmed);
  const cleaned = normalizeTerritoryText(rawStr);
  if (!cleaned) return '';

  const rangeMatch = cleaned.match(
    /^(\d{1,3})\s*(?:-|A|AU|TO|–|—)\s*(\d{1,3})(?:\s*ANS?)?$/
  );
  if (rangeMatch) {
    return `${rangeMatch[1]}-${rangeMatch[2]}`;
  }

  const plusMatch = cleaned.match(
    /^(\d{1,3})\s*(?:ANS\s*)?(?:\+|ET\s*\+|ET\s+PLUS|AND\s+OVER|PLUS)$/
  );
  if (plusMatch) {
    return `${plusMatch[1]}+`;
  }

  const plusPrefixMatch = cleaned.match(/^(?:PLUS DE|\+)\s*(\d{1,3})(?:\s*ANS?)?$/);
  if (plusPrefixMatch) {
    return `${plusPrefixMatch[1]}+`;
  }

  return cleaned.replace(/\s*ANS$/i, '').trim();
}

export function canonicalizeSexe(raw: unknown): 'Femme' | 'Homme' | null {
  const cleaned = normalizeTerritoryText(String(raw ?? '')).replace(/[^A-Z]/g, '');
  if (!cleaned) return null;
  if (
    cleaned === 'F' ||
    cleaned === 'FEMME' ||
    cleaned === 'FEMMES' ||
    cleaned === 'FEMALE' ||
    cleaned === 'FEMININ' ||
    cleaned === 'FEMININE' ||
    cleaned === 'WOMAN' ||
    cleaned === 'WOMEN' ||
    cleaned === 'FANM'
  ) {
    return 'Femme';
  }
  if (
    cleaned === 'H' ||
    cleaned === 'M' ||
    cleaned === 'HOMME' ||
    cleaned === 'HOMMES' ||
    cleaned === 'MALE' ||
    cleaned === 'MASCULIN' ||
    cleaned === 'MASCULINE' ||
    cleaned === 'MAN' ||
    cleaned === 'MEN' ||
    cleaned === 'GASON'
  ) {
    return 'Homme';
  }
  return null;
}

const AGE_SEX_AGE_KEYS = [
  'TRANCHER_AGE',
  'TRANCHE_AGE',
  'TRANCHE_D_AGE',
  'TRANCHE_AGE_ANNEE',
  'TRANCHE',
  'AGE_GROUP',
  'AGE_BRACKET',
  'GROUPE_AGE',
  'AGE',
];

const AGE_SEX_SEX_KEYS = ['SEXE', 'SEX', 'GENRE', 'GENDER'];

const AGE_SEX_QTY_KEYS = [
  'QUANTITE',
  'QTY',
  'TOTAL',
  'NOMBRE',
  'VOLUME',
  'COUNT',
  'EFFECTIF',
  'INSCRITS',
  'LIVRES',
];

export function parseAgeSexRows(
  rows: Record<string, unknown>[],
  kind: AgeSexImportKind
): ParsedAgeSexResult {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Le fichier est vide.');
  }

  const firstNonEmpty = rows.find((r) => !isBlankRow(r));
  if (!firstNonEmpty) {
    throw new Error('Le fichier est vide.');
  }

  const headerMap = buildNormalizedRowMap(firstNonEmpty);
  const hasAge = pickColumn(headerMap, AGE_SEX_AGE_KEYS).found;
  const hasSex = pickColumn(headerMap, AGE_SEX_SEX_KEYS).found;
  const hasQty = pickColumn(headerMap, AGE_SEX_QTY_KEYS).found;

  if (!hasAge || !hasSex || !hasQty) {
    const label =
      kind === 'inscriptions_age_sexe'
        ? "inscriptions par tranche d'âge et sexe"
        : "livraisons par tranche d'âge et sexe";
    throw new Error(
      `En-têtes requis manquants pour ${label}. Colonnes attendues : trancher_age, sexe, quantite.`
    );
  }

  const grouped = new Map<string, ParsedAgeSexItem>();
  const warnings: string[] = [];
  let rowsRead = 0;
  let totalFemme = 0;
  let totalHomme = 0;

  rows.forEach((rawRow, idx) => {
    const lineNum = idx + 2;
    if (isBlankRow(rawRow)) {
      return;
    }

    const rowMap = buildNormalizedRowMap(rawRow);
    const ageGroup = canonicalizeAgeGroup(pickColumn(rowMap, AGE_SEX_AGE_KEYS).value);
    const rawSex = String(pickColumn(rowMap, AGE_SEX_SEX_KEYS).value ?? '').trim();
    const qtyRaw = pickColumn(rowMap, AGE_SEX_QTY_KEYS).value;

    if (
      ageGroup === 'TOTAL' ||
      ageGroup === 'GRAND TOTAL' ||
      ageGroup === 'TOTAL GENERAL'
    ) {
      return;
    }

    if (!ageGroup) {
      throw new Error(`Ligne ${lineNum} : tranche d'âge (trancher_age) manquante.`);
    }

    const sex = canonicalizeSexe(rawSex);
    if (!sex) {
      throw new Error(
        `Ligne ${lineNum} : valeur de sexe invalide ("${rawSex}"). Utilisez Femme (F) ou Homme (H/M).`
      );
    }

    const qty = parseNonNegativeInt(qtyRaw, 'quantite', lineNum);
    if (qty === 0) {
      warnings.push(
        `Ligne ${lineNum} : quantité nulle ignorée (${ageGroup}, ${sex}).`
      );
    }

    const existing = grouped.get(ageGroup) ?? {
      ageGroup,
      femme: 0,
      homme: 0,
      total: 0,
      sortOrder: extractAgeSortOrder(ageGroup),
    };

    if (sex === 'Femme') {
      existing.femme += qty;
      totalFemme += qty;
    } else {
      existing.homme += qty;
      totalHomme += qty;
    }
    existing.total = existing.femme + existing.homme;
    grouped.set(ageGroup, existing);
    rowsRead++;
  });

  const items = Array.from(grouped.values()).sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.ageGroup.localeCompare(b.ageGroup);
  });

  if (items.length === 0) {
    throw new Error(
      "Aucune ligne exploitable trouvée dans le fichier tranche d'âge / sexe."
    );
  }

  return {
    kind,
    items,
    rowsRead,
    totalFemme,
    totalHomme,
    totalQty: totalFemme + totalHomme,
    warnings: warnings.slice(0, 20),
  };
}



