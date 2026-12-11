export type CustomMenuIcon =
  | 'file'
  | 'info'
  | 'bar-chart'
  | 'map'
  | 'shield'
  | 'users'
  | 'calendar'
  | 'megaphone';

export type CustomPageLayout = 'cards' | 'editorial' | 'split';
export type BuiltinMenuKey = 'inscriptions' | 'livraison' | 'bureaus';
export type DesignFontFamily = 'plus-jakarta' | 'outfit' | 'system';
export type DesignCardRadius = 'sharp' | 'rounded' | 'soft';

export type DashboardTemplateId =
  | 'oni-classic'
  | 'finovate-dark'
  | 'fleet-dark'
  | 'quantro-gold'
  | 'civic-colorblock'
  | 'donezo-emerald';

export type KpiLayoutStyle =
  | 'standard'
  | 'glass-neon'
  | 'border-glow'
  | 'hero-dark'
  | 'solid-colorblock'
  | 'hero-emerald';

export interface CustomPageBlock {
  id: string;
  heading: string;
  body: string;
  badge?: string;
  metricValue?: string;
  metricLabel?: string;
}

export interface CustomPageDto {
  id: number;
  slug: string;
  menuLabel: string;
  icon: CustomMenuIcon;
  title: string;
  subtitle: string;
  layout: CustomPageLayout;
  blocks: CustomPageBlock[];
  visible: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface TitleSubtitlePair {
  title: string;
  subtitle: string;
}

export type DashboardSectionTextKey =
  | 'menuAdmin'
  | 'sidebarFilters'
  | 'overviewKpiTotal'
  | 'overviewKpiFemme'
  | 'overviewKpiHomme'
  | 'overviewKpiLivres'
  | 'overviewHeroBar'
  | 'overviewDonut'
  | 'overviewMap'
  | 'overviewTable'
  | 'livraisonKpiInscrits'
  | 'livraisonKpiLivres'
  | 'livraisonKpiAttente'
  | 'livraisonKpiTaux'
  | 'livraisonTreemap'
  | 'livraisonStacked'
  | 'livraisonMap'
  | 'livraisonZoneTable'
  | 'livraisonAgeChart'
  | 'livraisonAgeTable'
  | 'bureausKpiActifs'
  | 'bureausKpiAffluence'
  | 'bureausKpiMaintenance'
  | 'bureausKpiPostes'
  | 'bureausTable'
  | 'bureausMap';

export type DashboardTextGroup =
  | 'menus'
  | 'inscriptions'
  | 'livraison'
  | 'bureaus';

export interface DashboardTextCatalogItem {
  key: DashboardSectionTextKey;
  group: DashboardTextGroup;
  kind: 'Menu' | 'Partie / Filtre' | 'Indicateur KPI' | 'Diagramme' | 'Carte' | 'Tableau';
  label: string;
  subtitlePlaceholder?: string;
}

export interface SiteDesignConfig {
  appTitle: string;
  appSubtitle: string;
  bannerMessage: string;
  dashboardTemplate: DashboardTemplateId;
  primaryColor: string;
  sidebarBgColor: string;
  accentColor: string;
  canvasBgColor: string;
  fontFamily: DesignFontFamily;
  cardRadius: DesignCardRadius;
  builtinMenuLabels: Record<BuiltinMenuKey, string>;
  builtinMenuSubtitles: Record<BuiltinMenuKey, string>;
  hiddenBuiltinMenus: BuiltinMenuKey[];
  sectionTexts: Record<DashboardSectionTextKey, TitleSubtitlePair>;
}

export interface SiteConfigPayload {
  design: SiteDesignConfig;
  pages: CustomPageDto[];
}

export interface DashboardTemplateMeta {
  id: DashboardTemplateId;
  label: string;
  subtitle: string;
  description: string;
  modeLabel: 'Clair' | 'Sombre';
  isDark: boolean;
  kpiStyle: KpiLayoutStyle;
  headerStyle: 'clean' | 'glass' | 'vivid-banner';
  surfaceBg: string;
  surfaceAltBg: string;
  borderColor: string;
  textPrimary: string;
  textMuted: string;
  chartColors: {
    femme: string;
    homme: string;
    delivered: string;
    pending: string;
  };
  patch: Pick<
    SiteDesignConfig,
    | 'dashboardTemplate'
    | 'primaryColor'
    | 'sidebarBgColor'
    | 'accentColor'
    | 'canvasBgColor'
    | 'fontFamily'
    | 'cardRadius'
  >;
}

export const DASHBOARD_TEMPLATES: DashboardTemplateMeta[] = [
  {
    id: 'oni-classic',
    label: 'ONI Officiel',
    subtitle: 'Institutionnel',
    description: 'Marine nationale, cartes blanches et accents orange civique',
    modeLabel: 'Clair',
    isDark: false,
    kpiStyle: 'standard',
    headerStyle: 'clean',
    surfaceBg: '#FFFFFF',
    surfaceAltBg: '#F8FAFC',
    borderColor: '#E2E8F0',
    textPrimary: '#000863',
    textMuted: '#64748B',
    chartColors: {
      femme: '#F37321',
      homme: '#1E73E8',
      delivered: '#10B981',
      pending: '#0EA5E9',
    },
    patch: {
      dashboardTemplate: 'oni-classic',
      primaryColor: '#000863',
      sidebarBgColor: '#060D42',
      accentColor: '#F37321',
      canvasBgColor: '#F5F7FB',
      fontFamily: 'plus-jakarta',
      cardRadius: 'rounded',
    },
  },
  {
    id: 'finovate-dark',
    label: 'Finovate Glass',
    subtitle: 'Sombre Fintech',
    description: 'Nuit profonde #050B18, cartes vitrées cyan/indigo & courbes lumineuses',
    modeLabel: 'Sombre',
    isDark: true,
    kpiStyle: 'glass-neon',
    headerStyle: 'glass',
    surfaceBg: '#0B152A',
    surfaceAltBg: '#111F3C',
    borderColor: '#1E3A5F',
    textPrimary: '#F1F5F9',
    textMuted: '#94A3B8',
    chartColors: {
      femme: '#22D3EE',
      homme: '#8B5CF6',
      delivered: '#2DD4BF',
      pending: '#6366F1',
    },
    patch: {
      dashboardTemplate: 'finovate-dark',
      primaryColor: '#38BDF8',
      sidebarBgColor: '#071022',
      accentColor: '#2563EB',
      canvasBgColor: '#050B18',
      fontFamily: 'outfit',
      cardRadius: 'soft',
    },
  },
  {
    id: 'fleet-dark',
    label: 'Fleet Command',
    subtitle: 'Sombre Tactique',
    description: 'Centre de contrôle sombre avec bordures KPI néon multicolores',
    modeLabel: 'Sombre',
    isDark: true,
    kpiStyle: 'border-glow',
    headerStyle: 'glass',
    surfaceBg: '#101B36',
    surfaceAltBg: '#172549',
    borderColor: '#23355E',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    chartColors: {
      femme: '#10B981',
      homme: '#38BDF8',
      delivered: '#22C55E',
      pending: '#F59E0B',
    },
    patch: {
      dashboardTemplate: 'fleet-dark',
      primaryColor: '#38BDF8',
      sidebarBgColor: '#0B1328',
      accentColor: '#10B981',
      canvasBgColor: '#091022',
      fontFamily: 'outfit',
      cardRadius: 'rounded',
    },
  },
  {
    id: 'quantro-gold',
    label: 'Quantro Prestige',
    subtitle: 'Anthracite & Or',
    description: 'Menu anthracite, 1re carte sombre inversée et graphiques ambre doré',
    modeLabel: 'Clair',
    isDark: false,
    kpiStyle: 'hero-dark',
    headerStyle: 'clean',
    surfaceBg: '#FFFFFF',
    surfaceAltBg: '#F4F3EF',
    borderColor: '#E7E5DF',
    textPrimary: '#18181B',
    textMuted: '#71717A',
    chartColors: {
      femme: '#F59E0B',
      homme: '#18181B',
      delivered: '#F59E0B',
      pending: '#71717A',
    },
    patch: {
      dashboardTemplate: 'quantro-gold',
      primaryColor: '#18181B',
      sidebarBgColor: '#141414',
      accentColor: '#F59E0B',
      canvasBgColor: '#F7F6F2',
      fontFamily: 'plus-jakarta',
      cardRadius: 'soft',
    },
  },
  {
    id: 'civic-colorblock',
    label: 'Vivid Colorblock',
    subtitle: 'Blocs Couleurs',
    description: 'Bannière bleu cobalt & 4 tuiles KPI pleines couleurs haute lisibilité',
    modeLabel: 'Clair',
    isDark: false,
    kpiStyle: 'solid-colorblock',
    headerStyle: 'vivid-banner',
    surfaceBg: '#FFFFFF',
    surfaceAltBg: '#F1F5F9',
    borderColor: '#E2E8F0',
    textPrimary: '#0F172A',
    textMuted: '#64748B',
    chartColors: {
      femme: '#8B5CF6',
      homme: '#0EA5E9',
      delivered: '#10B981',
      pending: '#F97316',
    },
    patch: {
      dashboardTemplate: 'civic-colorblock',
      primaryColor: '#1D4ED8',
      sidebarBgColor: '#1E293B',
      accentColor: '#2563EB',
      canvasBgColor: '#F7F8FC',
      fontFamily: 'outfit',
      cardRadius: 'rounded',
    },
  },
  {
    id: 'donezo-emerald',
    label: 'Donezo Émeraude',
    subtitle: 'Minimal Vert',
    description: 'Menu clair épuré, 1re carte vert forêt et angles arrondis doux',
    modeLabel: 'Clair',
    isDark: false,
    kpiStyle: 'hero-emerald',
    headerStyle: 'clean',
    surfaceBg: '#FFFFFF',
    surfaceAltBg: '#F9FAFB',
    borderColor: '#E5E7EB',
    textPrimary: '#111827',
    textMuted: '#6B7280',
    chartColors: {
      femme: '#15803D',
      homme: '#34D399',
      delivered: '#15803D',
      pending: '#86EFAC',
    },
    patch: {
      dashboardTemplate: 'donezo-emerald',
      primaryColor: '#14532D',
      sidebarBgColor: '#F8FAFC',
      accentColor: '#15803D',
      canvasBgColor: '#F3F4F6',
      fontFamily: 'plus-jakarta',
      cardRadius: 'soft',
    },
  },
];

export const DEFAULT_SECTION_TEXTS: Record<
  DashboardSectionTextKey,
  TitleSubtitlePair
> = {
  menuAdmin: {
    title: 'Administration',
    subtitle: 'Données, menus & apparence',
  },
  sidebarFilters: {
    title: 'Filtres Territoriaux',
    subtitle: 'Département / Diaspora',
  },
  overviewKpiTotal: {
    title: 'Total Inscrits',
    subtitle: '',
  },
  overviewKpiFemme: {
    title: 'Femmes Inscrites',
    subtitle: 'Citoyennes enregistrées au registre',
  },
  overviewKpiHomme: {
    title: 'Hommes Inscrits',
    subtitle: 'Citoyens enregistrés au registre',
  },
  overviewKpiLivres: {
    title: 'Cartes Livrées',
    subtitle: '',
  },
  overviewHeroBar: {
    title: 'Dynamique des Inscriptions par Département',
    subtitle: 'Cliquez sur un département pour afficher ses communes',
  },
  overviewDonut: {
    title: 'Part par Département',
    subtitle: 'Sélectionnez un segment ou une ligne pour filtrer',
  },
  overviewMap: {
    title: 'Carte Mondiale & Nationale Interactive',
    subtitle: 'Zoomez, déplacez ou cliquez sur une zone',
  },
  overviewTable: {
    title: 'Classement par Département & Diaspora',
    subtitle: 'Cliquez sur une ligne pour filtrer les graphiques',
  },
  livraisonKpiInscrits: {
    title: 'Volume Total Inscrits',
    subtitle: 'dossiers enregistrés',
  },
  livraisonKpiLivres: {
    title: 'Cartes Livrées',
    subtitle: 'cartes remises',
  },
  livraisonKpiAttente: {
    title: 'En Attente de Remise',
    subtitle: 'cartes en stock / transit',
  },
  livraisonKpiTaux: {
    title: 'Taux de Livraison',
    subtitle: 'Cible 95%',
  },
  livraisonTreemap: {
    title: 'Volumes Territoriaux (Treemap)',
    subtitle: 'Proportion des inscriptions et clics interactifs par zone',
  },
  livraisonStacked: {
    title: 'Exécution Livrées vs En Attente',
    subtitle: 'Top 8 zones selon le volume actif',
  },
  livraisonMap: {
    title: 'Carte Mondiale des Livraisons',
    subtitle: 'Zones géographiques actives · Zoom et déplacement interactifs',
  },
  livraisonZoneTable: {
    title: 'Suivi de Remise par Zone',
    subtitle: 'Cartes remises et reliquat par territoire',
  },
  livraisonAgeChart: {
    title: "Pyramide par Tranche d'Âge & Sexe",
    subtitle:
      'Femmes à gauche · Hommes à droite · Comparaison Inscriptions & Livraisons',
  },
  livraisonAgeTable: {
    title: 'Inscriptions & Livraisons par Âge / Sexe',
    subtitle: "Comparatif détaillé Femmes / Hommes par tranche d'âge",
  },
  bureausKpiActifs: {
    title: 'Bureaux Actifs',
    subtitle: '',
  },
  bureausKpiAffluence: {
    title: 'Forte Affluence',
    subtitle: 'centres sous tension',
  },
  bureausKpiMaintenance: {
    title: 'Maintenance',
    subtitle: 'interventions techniques',
  },
  bureausKpiPostes: {
    title: 'Postes Biométriques',
    subtitle: 'stations déployées',
  },
  bureausTable: {
    title: 'Réseau des Centres & Bureaux ONI',
    subtitle:
      'Cliquez sur un bureau pour zoomer et afficher sa fiche sur la carte',
  },
  bureausMap: {
    title: 'Carte Interactive des Bureaux',
    subtitle: 'Localisation GPS et statuts opérationnels en direct',
  },
};

export const DASHBOARD_TEXT_CATALOG: DashboardTextCatalogItem[] = [
  // Menus & Sidebar
  {
    key: 'menuAdmin',
    group: 'menus',
    kind: 'Menu',
    label: 'Menu Administration',
  },
  {
    key: 'sidebarFilters',
    group: 'menus',
    kind: 'Partie / Filtre',
    label: 'Bloc des Filtres Territoriaux (barre latérale)',
  },
  // Vue Globale
  {
    key: 'overviewKpiTotal',
    group: 'inscriptions',
    kind: 'Indicateur KPI',
    label: 'Carte KPI 1 · Total Inscrits',
    subtitlePlaceholder: 'Laisser vide pour afficher % Femmes / Hommes',
  },
  {
    key: 'overviewKpiFemme',
    group: 'inscriptions',
    kind: 'Indicateur KPI',
    label: 'Carte KPI 2 · Femmes Inscrites',
  },
  {
    key: 'overviewKpiHomme',
    group: 'inscriptions',
    kind: 'Indicateur KPI',
    label: 'Carte KPI 3 · Hommes Inscrits',
  },
  {
    key: 'overviewKpiLivres',
    group: 'inscriptions',
    kind: 'Indicateur KPI',
    label: 'Carte KPI 4 · Cartes Livrées',
    subtitlePlaceholder: 'Laisser vide pour afficher le reste en attente',
  },
  {
    key: 'overviewHeroBar',
    group: 'inscriptions',
    kind: 'Diagramme',
    label: 'Diagramme en Barres Principal (Départements / Communes)',
  },
  {
    key: 'overviewDonut',
    group: 'inscriptions',
    kind: 'Diagramme',
    label: 'Diagramme Anneau / Donut (Répartition)',
  },
  {
    key: 'overviewMap',
    group: 'inscriptions',
    kind: 'Carte',
    label: 'Carte Mondiale & Nationale Interactive',
  },
  {
    key: 'overviewTable',
    group: 'inscriptions',
    kind: 'Tableau',
    label: 'Tableau Classement par Département & Diaspora',
  },
  // Production & Livraison
  {
    key: 'livraisonKpiInscrits',
    group: 'livraison',
    kind: 'Indicateur KPI',
    label: 'Carte KPI 1 · Volume Total Inscrits',
  },
  {
    key: 'livraisonKpiLivres',
    group: 'livraison',
    kind: 'Indicateur KPI',
    label: 'Carte KPI 2 · Cartes Livrées',
  },
  {
    key: 'livraisonKpiAttente',
    group: 'livraison',
    kind: 'Indicateur KPI',
    label: 'Carte KPI 3 · En Attente de Remise',
  },
  {
    key: 'livraisonKpiTaux',
    group: 'livraison',
    kind: 'Indicateur KPI',
    label: 'Carte KPI 4 · Taux de Livraison',
  },
  {
    key: 'livraisonTreemap',
    group: 'livraison',
    kind: 'Diagramme',
    label: 'Diagramme Treemap (Volumes Territoriaux)',
  },
  {
    key: 'livraisonStacked',
    group: 'livraison',
    kind: 'Diagramme',
    label: 'Diagramme Barres Empilées (Livrées vs En Attente)',
  },
  {
    key: 'livraisonMap',
    group: 'livraison',
    kind: 'Carte',
    label: 'Carte Mondiale des Livraisons',
  },
  {
    key: 'livraisonZoneTable',
    group: 'livraison',
    kind: 'Tableau',
    label: 'Tableau Suivi de Remise par Zone',
  },
  {
    key: 'livraisonAgeChart',
    group: 'livraison',
    kind: 'Diagramme',
    label: "Pyramide & Comparatif par Tranche d'Âge & Sexe",
  },
  {
    key: 'livraisonAgeTable',
    group: 'livraison',
    kind: 'Tableau',
    label: 'Tableau Inscriptions & Livraisons par Âge / Sexe',
  },
  // Réseau des Bureaux
  {
    key: 'bureausKpiActifs',
    group: 'bureaus',
    kind: 'Indicateur KPI',
    label: 'Carte KPI 1 · Bureaux Actifs',
    subtitlePlaceholder: 'Laisser vide pour afficher le total des centres',
  },
  {
    key: 'bureausKpiAffluence',
    group: 'bureaus',
    kind: 'Indicateur KPI',
    label: 'Carte KPI 2 · Forte Affluence',
  },
  {
    key: 'bureausKpiMaintenance',
    group: 'bureaus',
    kind: 'Indicateur KPI',
    label: 'Carte KPI 3 · Maintenance',
  },
  {
    key: 'bureausKpiPostes',
    group: 'bureaus',
    kind: 'Indicateur KPI',
    label: 'Carte KPI 4 · Postes Biométriques',
  },
  {
    key: 'bureausTable',
    group: 'bureaus',
    kind: 'Tableau',
    label: 'Tableau du Réseau des Bureaux',
  },
  {
    key: 'bureausMap',
    group: 'bureaus',
    kind: 'Carte',
    label: 'Carte Interactive des Bureaux',
  },
];

export const DEFAULT_SITE_DESIGN: SiteDesignConfig = {
  appTitle: 'ONI Analytics',
  appSubtitle: "République d'Haïti",
  bannerMessage: '',
  dashboardTemplate: 'oni-classic',
  primaryColor: '#000863',
  sidebarBgColor: '#060D42',
  accentColor: '#F37321',
  canvasBgColor: '#F5F7FB',
  fontFamily: 'plus-jakarta',
  cardRadius: 'rounded',
  builtinMenuLabels: {
    inscriptions: 'Vue Globale',
    livraison: 'Production & Livraison',
    bureaus: 'Réseau des Bureaux',
  },
  builtinMenuSubtitles: {
    inscriptions: 'Synthèse nationale & genres',
    livraison: 'Remises & démographie',
    bureaus: 'Centres & capacité terrain',
  },
  hiddenBuiltinMenus: [],
  sectionTexts: DEFAULT_SECTION_TEXTS,
};

export interface DesignPreset {
  id: string;
  label: string;
  description: string;
  patch: Pick<
    SiteDesignConfig,
    | 'dashboardTemplate'
    | 'primaryColor'
    | 'sidebarBgColor'
    | 'accentColor'
    | 'canvasBgColor'
    | 'fontFamily'
    | 'cardRadius'
  >;
}

export const DESIGN_PRESETS: DesignPreset[] = DASHBOARD_TEMPLATES.map((t) => ({
  id: t.id,
  label: t.label,
  description: t.description,
  patch: t.patch,
}));

const VALID_TEMPLATE_IDS = new Set<DashboardTemplateId>(
  DASHBOARD_TEMPLATES.map((t) => t.id)
);

const RESERVED_SLUGS = new Set([
  'inscriptions',
  'livraison',
  'bureaus',
  'admin',
  'api',
]);

export function isValidDashboardTemplate(
  value: unknown
): value is DashboardTemplateId {
  return (
    typeof value === 'string' &&
    VALID_TEMPLATE_IDS.has(value as DashboardTemplateId)
  );
}

export function getDashboardTemplateMeta(
  templateId: DashboardTemplateId | string | undefined
): DashboardTemplateMeta {
  return (
    DASHBOARD_TEMPLATES.find((t) => t.id === templateId) ??
    DASHBOARD_TEMPLATES[0]
  );
}

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value.trim());
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (isValidHexColor(value)) {
    return value.trim().toUpperCase();
  }
  return fallback;
}

export function isHexColorDark(hex: string): boolean {
  if (!isValidHexColor(hex)) return true;
  const clean = hex.trim().slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance < 0.52;
}

export function slugifyMenuLabel(raw: string): string {
  const base = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  if (!base) return 'page-oni';
  if (RESERVED_SLUGS.has(base)) return `${base}-custom`;
  return base;
}

export function mergeDesignConfig(
  raw: Partial<SiteDesignConfig> | null | undefined
): SiteDesignConfig {
  const input = raw ?? {};
  const rawLabels =
    input.builtinMenuLabels ?? ({} as Partial<Record<BuiltinMenuKey, string>>);
  const rawMenuSubtitles =
    input.builtinMenuSubtitles ??
    ({} as Partial<Record<BuiltinMenuKey, string>>);
  const rawSectionTexts =
    input.sectionTexts ??
    ({} as Partial<Record<DashboardSectionTextKey, Partial<TitleSubtitlePair>>>);
  const rawHidden = Array.isArray(input.hiddenBuiltinMenus)
    ? input.hiddenBuiltinMenus
    : [];

  const hiddenSet = new Set<BuiltinMenuKey>();
  for (const key of rawHidden) {
    if (key === 'inscriptions' || key === 'livraison' || key === 'bureaus') {
      hiddenSet.add(key);
    }
  }

  const templateId = isValidDashboardTemplate(input.dashboardTemplate)
    ? input.dashboardTemplate
    : DEFAULT_SITE_DESIGN.dashboardTemplate;

  const sectionTexts = {} as Record<DashboardSectionTextKey, TitleSubtitlePair>;
  for (const key of Object.keys(
    DEFAULT_SECTION_TEXTS
  ) as DashboardSectionTextKey[]) {
    const def = DEFAULT_SECTION_TEXTS[key];
    const incoming = rawSectionTexts[key];
    sectionTexts[key] = {
      title:
        typeof incoming?.title === 'string' && incoming.title.trim()
          ? incoming.title.trim().slice(0, 90)
          : def.title,
      subtitle:
        typeof incoming?.subtitle === 'string'
          ? incoming.subtitle.trim().slice(0, 140)
          : def.subtitle,
    };
  }

  return {
    appTitle:
      typeof input.appTitle === 'string' && input.appTitle.trim()
        ? input.appTitle.trim().slice(0, 60)
        : DEFAULT_SITE_DESIGN.appTitle,
    appSubtitle:
      typeof input.appSubtitle === 'string' && input.appSubtitle.trim()
        ? input.appSubtitle.trim().slice(0, 80)
        : DEFAULT_SITE_DESIGN.appSubtitle,
    bannerMessage:
      typeof input.bannerMessage === 'string'
        ? input.bannerMessage.trim().slice(0, 220)
        : DEFAULT_SITE_DESIGN.bannerMessage,
    dashboardTemplate: templateId,
    primaryColor: sanitizeHexColor(
      input.primaryColor,
      DEFAULT_SITE_DESIGN.primaryColor
    ),
    sidebarBgColor: sanitizeHexColor(
      input.sidebarBgColor,
      DEFAULT_SITE_DESIGN.sidebarBgColor
    ),
    accentColor: sanitizeHexColor(
      input.accentColor,
      DEFAULT_SITE_DESIGN.accentColor
    ),
    canvasBgColor: sanitizeHexColor(
      input.canvasBgColor,
      DEFAULT_SITE_DESIGN.canvasBgColor
    ),
    fontFamily:
      input.fontFamily === 'outfit' || input.fontFamily === 'system'
        ? input.fontFamily
        : 'plus-jakarta',
    cardRadius:
      input.cardRadius === 'sharp' || input.cardRadius === 'soft'
        ? input.cardRadius
        : 'rounded',
    builtinMenuLabels: {
      inscriptions:
        typeof rawLabels.inscriptions === 'string' &&
        rawLabels.inscriptions.trim()
          ? rawLabels.inscriptions.trim().slice(0, 40)
          : DEFAULT_SITE_DESIGN.builtinMenuLabels.inscriptions,
      livraison:
        typeof rawLabels.livraison === 'string' && rawLabels.livraison.trim()
          ? rawLabels.livraison.trim().slice(0, 40)
          : DEFAULT_SITE_DESIGN.builtinMenuLabels.livraison,
      bureaus:
        typeof rawLabels.bureaus === 'string' && rawLabels.bureaus.trim()
          ? rawLabels.bureaus.trim().slice(0, 40)
          : DEFAULT_SITE_DESIGN.builtinMenuLabels.bureaus,
    },
    builtinMenuSubtitles: {
      inscriptions:
        typeof rawMenuSubtitles.inscriptions === 'string'
          ? rawMenuSubtitles.inscriptions.trim().slice(0, 80)
          : DEFAULT_SITE_DESIGN.builtinMenuSubtitles.inscriptions,
      livraison:
        typeof rawMenuSubtitles.livraison === 'string'
          ? rawMenuSubtitles.livraison.trim().slice(0, 80)
          : DEFAULT_SITE_DESIGN.builtinMenuSubtitles.livraison,
      bureaus:
        typeof rawMenuSubtitles.bureaus === 'string'
          ? rawMenuSubtitles.bureaus.trim().slice(0, 80)
          : DEFAULT_SITE_DESIGN.builtinMenuSubtitles.bureaus,
    },
    hiddenBuiltinMenus: Array.from(hiddenSet),
    sectionTexts,
  };
}

export function getCardRadiusPx(cardRadius: DesignCardRadius): string {
  switch (cardRadius) {
    case 'sharp':
      return '6px';
    case 'soft':
      return '20px';
    case 'rounded':
    default:
      return '12px';
  }
}

export function getBodyFontStack(fontFamily: DesignFontFamily): string {
  switch (fontFamily) {
    case 'outfit':
      return '"Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
    case 'system':
      return 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    case 'plus-jakarta':
    default:
      return '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  }
}
