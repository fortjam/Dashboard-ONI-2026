export interface DepartementDto {
  code: string;
  label: string;
  livraisonLabel: string;
  category: string;
  colorDonut: string;
  colorTreemap: string;
  sortOrder: number;
}

export interface CommuneDto {
  id: number;
  departementCode: string;
  codDepartement?: string;
  codCommune?: string;
  name: string;
  femmeCount: number;
  hommeCount: number;
  totalInscrits: number;
  totalLivres: number;
  latitude: number;
  longitude: number;
  updatedAt?: string;
}

export interface AgeSexDemographicDto {
  id: number;
  ageGroup: string;
  femmeInscrits: number;
  hommeInscrits: number;
  totalInscrits: number;
  femmeLivres: number;
  hommeLivres: number;
  totalLivres: number;
  pourcentageLivre: number;
  sortOrder: number;
  updatedAt?: string;
}

export type ImportType =
  | 'livraisons'
  | 'inscriptions'
  | 'bureaus'
  | 'inscriptions_age_sexe'
  | 'livraisons_age_sexe';

export interface ImportBatchDto {
  id: number;
  importType: ImportType;
  mode: 'replace' | 'add';
  fileName: string;
  rowsProcessed: number;
  communesAffected: number;
  totalQuantity: number;
  userEmail: string;
  warnings: string[];
  createdAt: string;
}

export interface BureauDto {
  id: number;
  code: string;
  name: string;
  departementCode: string;
  communeName: string;
  address: string;
  operatingHours?: string;
  contactPerson?: string;
  phone?: string;
  status: string;
  stationsCount: number;
  dailyCapacity: number;
  todayInscriptions: number;
  todayDeliveries: number;
  latitude: number;
  longitude: number;
  updatedAt?: string;
}

export interface DepartementBreakdown {
  code: string;
  label: string;
  livraisonLabel: string;
  category: string;
  colorDonut: string;
  colorTreemap: string;
  femme: number;
  homme: number;
  totalInscrits: number;
  totalLivres: number;
  totalNonLivres: number;
  pourcentageLivre: number;
}

export interface DashboardSummary {
  totals: {
    femme: number;
    homme: number;
    totalInscrits: number;
    totalLivres: number;
    totalNonLivres: number;
    pourcentageLivre: number;
  };
  departementBreakdowns: DepartementBreakdown[];
  communes: CommuneDto[];
  allCommuneNames: string[];
  filteredCommunes: CommuneDto[];
  geoPoints: Array<{
    name: string;
    departementCode: string;
    value: [number, number, number];
    totalLivres: number;
    pourcentageLivre: number;
    color: string;
  }>;
  ageSexStats: AgeSexDemographicDto[];
  lastUpdated: string;
}

export function extractAgeSortOrder(ageGroup: string): number {
  const cleaned = ageGroup.trim().toUpperCase();
  if (!cleaned || cleaned.includes('NON SPEC') || cleaned === '(BLANK)') {
    return 9999;
  }
  const match = cleaned.match(/\d+/);
  if (match) {
    const base = Number(match[0]);
    if (cleaned.startsWith('<') || cleaned.includes('MOINS')) {
      return Math.max(0, base - 1);
    }
    if (cleaned.includes('+') || cleaned.includes('PLUS')) {
      return base * 10 + 5;
    }
    return base * 10;
  }
  return 9000;
}

export function sortAgeSexStats(
  rows: AgeSexDemographicDto[]
): AgeSexDemographicDto[] {
  return [...rows].sort((a, b) => {
    const orderA = a.sortOrder > 0 ? a.sortOrder : extractAgeSortOrder(a.ageGroup);
    const orderB = b.sortOrder > 0 ? b.sortOrder : extractAgeSortOrder(b.ageGroup);
    if (orderA !== orderB) return orderA - orderB;
    return a.ageGroup.localeCompare(b.ageGroup);
  });
}

export function formatIntegerCount(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function formatDecimalCount(value: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatCompactK(value: number): string {
  const inK = value / 1000;
  return `${inK.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}K`;
}

export function formatCompactM(value: number): string {
  const inM = value / 1_000_000;
  return `${inM.toFixed(2)}M`;
}

export function computeDeliveryRate(totalInscrits: number, totalLivres: number): number {
  if (totalInscrits <= 0) return 0;
  const raw = (totalLivres / totalInscrits) * 100;
  return Math.round(raw * 100) / 100;
}

export function computeGenderShares(
  femme: number,
  homme: number
): { femmePct: number; hommePct: number } {
  const total = femme + homme;
  if (total <= 0) {
    return { femmePct: 0, hommePct: 0 };
  }
  const femmePct = Math.round((femme / total) * 1000) / 10;
  const hommePct = Math.round((100 - femmePct) * 10) / 10;
  return { femmePct, hommePct };
}

export function aggregateDashboardStats(
  departements: DepartementDto[],
  communes: CommuneDto[],
  selectedDepartements: string[] = [],
  selectedCommunes: string[] = [],
  communeSearch = '',
  ageSexStats: AgeSexDemographicDto[] = []
): DashboardSummary {
  const deptSet = new Set(selectedDepartements.map((d) => d.trim()).filter(Boolean));
  const communeSet = new Set(selectedCommunes.map((c) => c.trim()).filter(Boolean));
  const searchUpper = communeSearch.trim().toUpperCase();

  const deptByCode = new Map<string, DepartementDto>();
  for (const d of departements) {
    deptByCode.set(d.code, d);
  }

  // Communes matching the active département filter (used for the right-hand commune list)
  const deptScopedCommunes = communes.filter((c) => {
    if (deptSet.size > 0 && !deptSet.has(c.departementCode)) return false;
    return true;
  });

  // Communes matching both département and commune filters (used for KPIs & charts)
  const activeCommunes = deptScopedCommunes.filter((c) => {
    if (communeSet.size > 0 && !communeSet.has(c.name)) return false;
    return true;
  });

  let femme = 0;
  let homme = 0;
  let totalInscrits = 0;
  let totalLivres = 0;

  const breakdownMap = new Map<string, DepartementBreakdown>();
  for (const d of departements) {
    breakdownMap.set(d.code, {
      code: d.code,
      label: d.label,
      livraisonLabel: d.livraisonLabel,
      category: d.category,
      colorDonut: d.colorDonut,
      colorTreemap: d.colorTreemap,
      femme: 0,
      homme: 0,
      totalInscrits: 0,
      totalLivres: 0,
      totalNonLivres: 0,
      pourcentageLivre: 0,
    });
  }

  for (const c of activeCommunes) {
    femme += c.femmeCount;
    homme += c.hommeCount;
    totalInscrits += c.totalInscrits;
    totalLivres += c.totalLivres;

    const entry = breakdownMap.get(c.departementCode);
    if (entry) {
      entry.femme += c.femmeCount;
      entry.homme += c.hommeCount;
      entry.totalInscrits += c.totalInscrits;
      entry.totalLivres += c.totalLivres;
    }
  }

  const departementBreakdowns: DepartementBreakdown[] = [];
  for (const b of breakdownMap.values()) {
    if (b.totalInscrits > 0 || b.totalLivres > 0) {
      b.totalNonLivres = Math.max(0, b.totalInscrits - b.totalLivres);
      b.pourcentageLivre = computeDeliveryRate(b.totalInscrits, b.totalLivres);
      departementBreakdowns.push(b);
    }
  }

  departementBreakdowns.sort((a, b) => a.label.localeCompare(b.label));

  const totalNonLivres = Math.max(0, totalInscrits - totalLivres);
  const pourcentageLivre = computeDeliveryRate(totalInscrits, totalLivres);

  const sortedCommunes = [...activeCommunes].sort(
    (a, b) => b.totalInscrits - a.totalInscrits || b.totalLivres - a.totalLivres
  );

  const visibleCommunesInList = deptScopedCommunes
    .filter((c) => !searchUpper || c.name.toUpperCase().includes(searchUpper))
    .sort((a, b) => a.name.localeCompare(b.name));

  const geoPoints = activeCommunes
    .filter((c) => Number.isFinite(c.latitude) && Number.isFinite(c.longitude) && c.departementCode !== '(Blank)')
    .map((c) => {
      const dept = deptByCode.get(c.departementCode);
      return {
        name: c.name,
        departementCode: c.departementCode,
        value: [c.longitude, c.latitude, c.totalInscrits] as [number, number, number],
        totalLivres: c.totalLivres,
        pourcentageLivre: computeDeliveryRate(c.totalInscrits, c.totalLivres),
        color: dept?.colorTreemap ?? '#F37321',
      };
    });

  return {
    totals: {
      femme,
      homme,
      totalInscrits,
      totalLivres,
      totalNonLivres,
      pourcentageLivre,
    },
    departementBreakdowns,
    communes: sortedCommunes,
    allCommuneNames: visibleCommunesInList.map((c) => c.name),
    filteredCommunes: visibleCommunesInList,
    geoPoints,
    ageSexStats: sortAgeSexStats(ageSexStats),
    lastUpdated: new Date().toISOString(),
  };
}

export function formatCompactValue(value: number): string {
  if (value >= 1_000_000) {
    return formatCompactM(value);
  }
  return formatCompactK(value);
}

const DRILLDOWN_DONUT_PALETTE = [
  '#F37321',
  '#004B57',
  '#C8A812',
  '#4B4B4B',
  '#D62828',
  '#38A3B8',
  '#557A1A',
  '#FB923C',
  '#1F5E66',
  '#6E7BF2',
  '#EAB308',
  '#3B82F6',
  '#A5D8DD',
  '#94A3B8',
];

const DRILLDOWN_TREEMAP_PALETTE = [
  '#E5C11A',
  '#00B8D9',
  '#52B755',
  '#F5A6A6',
  '#8FD14F',
  '#D04FD8',
  '#6E7BF2',
  '#72F1CE',
  '#F97316',
  '#A6A6A6',
  '#38BDF8',
  '#E5E54D',
];

export interface ChartSliceItem {
  name: string;
  value: number;
  kind: 'departement' | 'commune';
  code: string;
  totalInscrits: number;
  totalLivres: number;
  pourcentageLivre: number;
  color: string;
}

export function buildDonutSeriesData(
  summary: DashboardSummary,
  selectedDepartements: string[]
): ChartSliceItem[] {
  if (selectedDepartements.length > 0) {
    return summary.communes.map((c, idx) => ({
      name: c.name,
      value: c.totalInscrits > 0 ? c.totalInscrits : c.totalLivres,
      kind: 'commune' as const,
      code: c.name,
      totalInscrits: c.totalInscrits,
      totalLivres: c.totalLivres,
      pourcentageLivre: computeDeliveryRate(c.totalInscrits, c.totalLivres),
      color: DRILLDOWN_DONUT_PALETTE[idx % DRILLDOWN_DONUT_PALETTE.length],
    }));
  }

  return summary.departementBreakdowns
    .filter((d) => d.code !== '(Blank)')
    .sort((a, b) => b.totalInscrits - a.totalInscrits || b.totalLivres - a.totalLivres)
    .map((d) => ({
      name: d.label,
      value: d.totalInscrits > 0 ? d.totalInscrits : d.totalLivres,
      kind: 'departement' as const,
      code: d.code,
      totalInscrits: d.totalInscrits,
      totalLivres: d.totalLivres,
      pourcentageLivre: d.pourcentageLivre,
      color: d.colorDonut,
    }));
}

export function buildTreemapSeriesData(
  summary: DashboardSummary,
  selectedDepartements: string[]
): ChartSliceItem[] {
  if (selectedDepartements.length > 0) {
    return summary.communes.map((c, idx) => ({
      name: c.name,
      value: c.totalInscrits > 0 ? c.totalInscrits : c.totalLivres,
      kind: 'commune' as const,
      code: c.name,
      totalInscrits: c.totalInscrits,
      totalLivres: c.totalLivres,
      pourcentageLivre: computeDeliveryRate(c.totalInscrits, c.totalLivres),
      color: DRILLDOWN_TREEMAP_PALETTE[idx % DRILLDOWN_TREEMAP_PALETTE.length],
    }));
  }

  return summary.departementBreakdowns
    .filter((d) => d.code !== '(Blank)')
    .sort((a, b) => b.totalInscrits - a.totalInscrits || b.totalLivres - a.totalLivres)
    .map((d) => ({
      name: d.livraisonLabel,
      value: d.totalInscrits > 0 ? d.totalInscrits : d.totalLivres,
      kind: 'departement' as const,
      code: d.code,
      totalInscrits: d.totalInscrits,
      totalLivres: d.totalLivres,
      pourcentageLivre: d.pourcentageLivre,
      color: d.colorTreemap,
    }));
}

export interface HeroBarItem {
  code: string;
  label: string;
  kind: 'departement' | 'commune';
  femme: number;
  homme: number;
  totalInscrits: number;
  totalLivres: number;
  totalNonLivres: number;
}

export function buildHeroBarData(
  summary: DashboardSummary,
  selectedDepartements: string[]
): HeroBarItem[] {
  if (selectedDepartements.length > 0) {
    const showBlank = selectedDepartements.includes('(Blank)');
    return summary.communes
      .filter((c) => showBlank || c.departementCode !== '(Blank)')
      .map((c) => ({
        code: c.name,
        label: c.name,
        kind: 'commune' as const,
        femme: c.femmeCount,
        homme: c.hommeCount,
        totalInscrits: c.totalInscrits,
        totalLivres: c.totalLivres,
        totalNonLivres: Math.max(0, c.totalInscrits - c.totalLivres),
      }));
  }

  return summary.departementBreakdowns
    .filter((d) => d.code !== '(Blank)')
    .sort((a, b) => b.totalInscrits - a.totalInscrits)
    .map((d) => ({
      code: d.code,
      label: d.label,
      kind: 'departement' as const,
      femme: d.femme,
      homme: d.homme,
      totalInscrits: d.totalInscrits,
      totalLivres: d.totalLivres,
      totalNonLivres: d.totalNonLivres,
    }));
}

export function sanitizeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const trimmed = str.trimStart();
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

