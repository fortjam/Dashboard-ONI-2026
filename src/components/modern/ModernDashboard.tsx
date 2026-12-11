import React, { useEffect, useState } from 'react';
import { Megaphone, Menu, RefreshCw } from 'lucide-react';
import { ModernSidebar, type ModernActiveView } from './ModernSidebar';
import { ModernInscriptionsView } from './ModernInscriptionsView';
import { ModernLivraisonView } from './ModernLivraisonView';
import { ModernBureausView } from './ModernBureausView';
import { ModernAdminView, type AdminSectionTab } from './ModernAdminView';
import { CustomPageView } from './CustomPageView';
import type { OperatorUser } from '../../context/AuthContext';
import type {
  BureauDto,
  DashboardSummary,
  DepartementDto,
} from '../../utils/oniMetrics';
import {
  getBodyFontStack,
  getCardRadiusPx,
  getDashboardTemplateMeta,
  isHexColorDark,
  type CustomPageDto,
  type SiteDesignConfig,
} from '../../utils/siteConfig';

interface ModernDashboardProps {
  activeView: ModernActiveView;
  onSelectView: (view: ModernActiveView) => void;
  design: SiteDesignConfig;
  customPages: CustomPageDto[];
  departements: DepartementDto[];
  summary: DashboardSummary | null;
  bureaus: BureauDto[];
  loading: boolean;
  error: string | null;
  liveConnected: boolean;
  isAuthenticated: boolean;
  user: OperatorUser | null;
  hasEnvAdmin?: boolean;
  getFreshToken: () => Promise<string | null>;
  selectedDepts: string[];
  selectedCommunes: string[];
  communeSearch: string;
  onToggleDept: (code: string) => void;
  onClearDepts: () => void;
  onToggleCommune: (name: string) => void;
  onClearCommunes: () => void;
  onCommuneSearchChange: (val: string) => void;
  onReset: () => void;
  onRefresh: () => void;
  onConfigUpdated: () => Promise<void> | void;
  onOpenOperatorModal: () => void;
  onLogout: () => Promise<void> | void;
  onResetAdmin: () => Promise<{
    ok: boolean;
    needsInitialAdmin: boolean;
    hasEnvAdmin: boolean;
    error?: string;
  }>;
  onUpdateBureauStatus: (
    bureauId: number,
    status: 'active' | 'maintenance' | 'high_load'
  ) => Promise<void>;
}

export function ModernDashboard({
  activeView,
  onSelectView,
  design,
  customPages,
  departements,
  summary,
  bureaus,
  loading,
  error,
  liveConnected,
  isAuthenticated,
  user,
  hasEnvAdmin = false,
  getFreshToken,
  selectedDepts,
  selectedCommunes,
  communeSearch,
  onToggleDept,
  onClearDepts,
  onToggleCommune,
  onClearCommunes,
  onCommuneSearchChange,
  onReset,
  onRefresh,
  onConfigUpdated,
  onOpenOperatorModal,
  onLogout,
  onResetAdmin,
  onUpdateBureauStatus,
}: ModernDashboardProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] =
    useState<AdminSectionTab>('imports');

  const templateMeta = getDashboardTemplateMeta(design.dashboardTemplate);
  const sidebarIsDark = isHexColorDark(design.sidebarBgColor);

  // Apply live admin theme tokens & dashboard template attribute onto document root
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.dashboardTemplate = design.dashboardTemplate;
    const rootStyle = root.style;
    rootStyle.setProperty('--oni-primary', design.primaryColor);
    rootStyle.setProperty(
      '--oni-primary-contrast',
      isHexColorDark(design.primaryColor) ? '#FFFFFF' : '#091022'
    );
    rootStyle.setProperty('--oni-sidebar-bg', design.sidebarBgColor);
    rootStyle.setProperty('--oni-accent', design.accentColor);
    rootStyle.setProperty(
      '--oni-accent-contrast',
      isHexColorDark(design.accentColor) ? '#FFFFFF' : '#091022'
    );
    rootStyle.setProperty('--oni-canvas-bg', design.canvasBgColor);
    rootStyle.setProperty('--oni-card-radius', getCardRadiusPx(design.cardRadius));
    rootStyle.setProperty('--oni-font-body', getBodyFontStack(design.fontFamily));

    if (sidebarIsDark) {
      rootStyle.setProperty('--oni-sidebar-text', '#FFFFFF');
      rootStyle.setProperty('--oni-sidebar-muted', '#CBD5E1');
      rootStyle.setProperty('--oni-sidebar-border', 'rgba(255, 255, 255, 0.12)');
      rootStyle.setProperty('--oni-sidebar-input-bg', 'rgba(0, 0, 0, 0.25)');
      rootStyle.setProperty('--oni-sidebar-hover', 'rgba(255, 255, 255, 0.10)');
      rootStyle.setProperty('--oni-sidebar-active-text', '#FFFFFF');
    } else {
      rootStyle.setProperty('--oni-sidebar-text', '#0F172A');
      rootStyle.setProperty('--oni-sidebar-muted', '#64748B');
      rootStyle.setProperty('--oni-sidebar-border', '#E2E8F0');
      rootStyle.setProperty('--oni-sidebar-input-bg', '#FFFFFF');
      rootStyle.setProperty('--oni-sidebar-hover', 'rgba(15, 23, 42, 0.05)');
      rootStyle.setProperty('--oni-sidebar-active-text', '#FFFFFF');
    }
  }, [design, sidebarIsDark]);

  const activeCustomSlug = activeView.startsWith('page:')
    ? activeView.slice(5)
    : null;
  const activeCustomPage = activeCustomSlug
    ? customPages.find((p) => p.slug === activeCustomSlug && p.visible) ?? null
    : null;

  let currentView: ModernActiveView =
    activeView === 'admin' && !isAuthenticated ? 'inscriptions' : activeView;
  if (activeCustomSlug && !activeCustomPage) {
    currentView = 'inscriptions';
  }

  const resolveViewTitle = () => {
    if (currentView === 'admin') return design.sectionTexts.menuAdmin.title;
    if (currentView === 'inscriptions') return design.builtinMenuLabels.inscriptions;
    if (currentView === 'livraison') return design.builtinMenuLabels.livraison;
    if (currentView === 'bureaus') return design.builtinMenuLabels.bureaus;
    if (activeCustomPage) return activeCustomPage.menuLabel;
    return design.builtinMenuLabels.inscriptions;
  };

  const resolveViewSubtitle = () => {
    if (currentView === 'admin') return design.sectionTexts.menuAdmin.subtitle;
    if (currentView === 'inscriptions') return design.builtinMenuSubtitles.inscriptions;
    if (currentView === 'livraison') return design.builtinMenuSubtitles.livraison;
    if (currentView === 'bureaus') return design.builtinMenuSubtitles.bureaus;
    if (activeCustomPage) return activeCustomPage.subtitle;
    return design.builtinMenuSubtitles.inscriptions;
  };
  const activeViewSubtitle = resolveViewSubtitle();

  const scopeLabel =
    selectedDepts.length > 0
      ? selectedCommunes.length > 0
        ? `${selectedDepts[0]} · ${selectedCommunes.length} commune(s)`
        : selectedDepts[0]
      : selectedCommunes.length > 0
      ? `${selectedCommunes.length} commune(s)`
      : 'National & Diaspora';

  const sidebarDepartements = React.useMemo(() => {
    if (currentView !== 'bureaus') return departements;
    const seen = new Set(departements.map((d) => d.code));
    const extras: DepartementDto[] = [];
    for (const b of bureaus) {
      if (!seen.has(b.departementCode)) {
        seen.add(b.departementCode);
        extras.push({
          code: b.departementCode,
          label: b.departementCode,
          livraisonLabel: b.departementCode,
          category: 'national',
          colorDonut: '#1E73E8',
          colorTreemap: '#38BDF8',
          sortOrder: 999,
        });
      }
    }
    return extras.length > 0 ? [...departements, ...extras] : departements;
  }, [currentView, departements, bureaus]);

  return (
    <div
      className="min-h-screen oni-theme-canvas flex"
      data-template-mode={templateMeta.isDark ? 'dark' : 'light'}
    >
      <ModernSidebar
        activeView={currentView}
        onSelectView={onSelectView}
        design={design}
        sidebarIsDark={sidebarIsDark}
        customPages={customPages}
        departements={sidebarDepartements}
        selectedDepts={selectedDepts}
        selectedCommunes={selectedCommunes}
        communeSearch={communeSearch}
        filteredCommunes={summary?.filteredCommunes ?? []}
        bureausCount={bureaus.length}
        isAuthenticated={isAuthenticated}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onToggleDept={onToggleDept}
        onClearDepts={onClearDepts}
        onToggleCommune={onToggleCommune}
        onClearCommunes={onClearCommunes}
        onCommuneSearchChange={onCommuneSearchChange}
        onReset={onReset}
        onOpenOperatorModal={onOpenOperatorModal}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header */}
        <header className="oni-header-bar px-4 sm:px-6 py-3 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu latéral"
              className="lg:hidden p-2 rounded-lg border oni-header-btn cursor-pointer shrink-0"
              style={{
                borderColor: 'var(--oni-border)',
              }}
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs oni-header-muted oni-muted truncate">
                <span className="font-semibold oni-header-title oni-heading whitespace-nowrap">
                  {design.appTitle}
                </span>
                <span className="hidden sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="hidden sm:inline truncate">
                  {resolveViewTitle()}
                </span>
                {activeViewSubtitle && (
                  <>
                    <span className="hidden xl:inline" aria-hidden="true">
                      —
                    </span>
                    <span className="hidden xl:inline truncate opacity-85">
                      {activeViewSubtitle}
                    </span>
                  </>
                )}
                <span className="hidden md:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden md:inline truncate">{scopeLabel}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {liveConnected && (
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs oni-header-muted oni-muted whitespace-nowrap">
                <span
                  className="w-2 h-2 rounded-full bg-[#10B981]"
                  aria-hidden="true"
                />
                Synchronisé
              </span>
            )}

            <button
              type="button"
              onClick={onRefresh}
              aria-label="Actualiser les données SQL"
              title="Actualiser les données SQL"
              className="p-2 rounded-lg border oni-header-btn transition-colors cursor-pointer shrink-0 hover:opacity-80"
              style={{
                borderColor: 'var(--oni-border)',
              }}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Optional Announcement Banner configured in Admin Design */}
        {design.bannerMessage && (
          <div
            data-testid="site-announcement-banner"
            className="oni-theme-primary-bg text-white px-4 sm:px-6 py-2 text-xs flex items-start sm:items-center gap-2 border-b border-white/15"
          >
            <Megaphone
              className="w-3.5 h-3.5 text-[var(--oni-accent)] shrink-0 mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <span className="leading-snug">{design.bannerMessage}</span>
          </div>
        )}

        {/* Main Analytical Canvas */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {error && (
            <div
              role="alert"
              className="mb-4 bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-3"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={onRefresh}
                className="px-3 py-1 rounded bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                Réessayer
              </button>
            </div>
          )}

          {loading || !summary ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="h-28 oni-card opacity-60 animate-pulse" />
                <div className="h-28 oni-card opacity-60 animate-pulse" />
                <div className="h-28 oni-card opacity-60 animate-pulse" />
                <div className="h-28 oni-card opacity-60 animate-pulse" />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8 h-[360px] oni-card opacity-60 animate-pulse" />
                <div className="lg:col-span-4 h-[360px] oni-card opacity-60 animate-pulse" />
              </div>
            </div>
          ) : (
            <>
              {currentView === 'inscriptions' && (
                <ModernInscriptionsView
                  summary={summary}
                  bureaus={bureaus}
                  templateMeta={templateMeta}
                  design={design}
                  selectedDepts={selectedDepts}
                  selectedCommunes={selectedCommunes}
                  onToggleDept={onToggleDept}
                  onToggleCommune={onToggleCommune}
                  onNavigateLivraison={() => onSelectView('livraison')}
                />
              )}

              {currentView === 'livraison' && (
                <ModernLivraisonView
                  summary={summary}
                  bureaus={bureaus}
                  templateMeta={templateMeta}
                  design={design}
                  selectedDepts={selectedDepts}
                  selectedCommunes={selectedCommunes}
                  onToggleDept={onToggleDept}
                  onToggleCommune={onToggleCommune}
                />
              )}

              {currentView === 'bureaus' && (
                <ModernBureausView
                  bureaus={bureaus}
                  communes={summary.communes}
                  templateMeta={templateMeta}
                  design={design}
                  selectedDepts={selectedDepts}
                  selectedCommunes={selectedCommunes}
                  isAuthenticated={isAuthenticated}
                  onUpdateStatus={onUpdateBureauStatus}
                  onRequireSignIn={onOpenOperatorModal}
                />
              )}

              {currentView.startsWith('page:') && activeCustomPage && (
                <CustomPageView
                  page={activeCustomPage}
                  isAuthenticated={isAuthenticated}
                  onEditInAdmin={() => {
                    setAdminInitialTab('menus');
                    onSelectView('admin');
                  }}
                />
              )}

              {currentView === 'admin' && isAuthenticated && user && (
                <ModernAdminView
                  user={user}
                  hasEnvAdmin={hasEnvAdmin}
                  initialTab={adminInitialTab}
                  design={design}
                  pages={customPages}
                  getFreshToken={getFreshToken}
                  onOpenOperatorModal={onOpenOperatorModal}
                  onImportSuccess={() => {
                    onReset();
                    return onRefresh();
                  }}
                  onConfigUpdated={onConfigUpdated}
                  onPreviewPage={(slug) => onSelectView(`page:${slug}`)}
                  onLogout={onLogout}
                  onResetAdmin={onResetAdmin}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
