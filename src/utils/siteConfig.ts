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

export interface SiteDesignConfig {
  appTitle: string;
  appSubtitle: string;
  bannerMessage: string;
  primaryColor: string;
  sidebarBgColor: string;
  accentColor: string;
  canvasBgColor: string;
  fontFamily: DesignFontFamily;
  cardRadius: DesignCardRadius;
  builtinMenuLabels: Record<BuiltinMenuKey, string>;
  hiddenBuiltinMenus: BuiltinMenuKey[];
}

export interface SiteConfigPayload {
  design: SiteDesignConfig;
  pages: CustomPageDto[];
}

export const DEFAULT_SITE_DESIGN: SiteDesignConfig = {
  appTitle: 'ONI Analytics',
  appSubtitle: "République d'Haïti",
  bannerMessage: '',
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
  hiddenBuiltinMenus: [],
};

export interface DesignPreset {
  id: string;
  label: string;
  description: string;
  patch: Pick<
    SiteDesignConfig,
    'primaryColor' | 'sidebarBgColor' | 'accentColor' | 'canvasBgColor'
  >;
}

export const DESIGN_PRESETS: DesignPreset[] = [
  {
    id: 'oni-classic',
    label: 'ONI Officiel',
    description: 'Marine nationale & orange civique',
    patch: {
      primaryColor: '#000863',
      sidebarBgColor: '#060D42',
      accentColor: '#F37321',
      canvasBgColor: '#F5F7FB',
    },
  },
  {
    id: 'institutional-blue',
    label: 'Bleu Institutionnel',
    description: 'Bleu profond & cyan administratif',
    patch: {
      primaryColor: '#0F2942',
      sidebarBgColor: '#0A192F',
      accentColor: '#0284C7',
      canvasBgColor: '#F1F5F9',
    },
  },
  {
    id: 'civic-emerald',
    label: 'Émeraude Civique',
    description: 'Ardoise sombre & vert validation',
    patch: {
      primaryColor: '#064E3B',
      sidebarBgColor: '#022C22',
      accentColor: '#10B981',
      canvasBgColor: '#F3FAF7',
    },
  },
  {
    id: 'executive-slate',
    label: 'Ardoise Moderne',
    description: 'Anthracite épuré & ambre doré',
    patch: {
      primaryColor: '#1E293B',
      sidebarBgColor: '#0F172A',
      accentColor: '#D97706',
      canvasBgColor: '#F8FAFC',
    },
  },
];

const RESERVED_SLUGS = new Set([
  'inscriptions',
  'livraison',
  'bureaus',
  'admin',
  'api',
]);

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value.trim());
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (isValidHexColor(value)) {
    return value.trim().toUpperCase();
  }
  return fallback;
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
  const rawLabels = input.builtinMenuLabels ?? ({} as Partial<Record<BuiltinMenuKey, string>>);
  const rawHidden = Array.isArray(input.hiddenBuiltinMenus)
    ? input.hiddenBuiltinMenus
    : [];

  const hiddenSet = new Set<BuiltinMenuKey>();
  for (const key of rawHidden) {
    if (key === 'inscriptions' || key === 'livraison' || key === 'bureaus') {
      hiddenSet.add(key);
    }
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
        typeof rawLabels.inscriptions === 'string' && rawLabels.inscriptions.trim()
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
    hiddenBuiltinMenus: Array.from(hiddenSet),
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
