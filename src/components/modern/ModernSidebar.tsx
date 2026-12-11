import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  LayoutGrid,
  PackageCheck,
  RotateCcw,
  Search,
  Shield,
  X,
} from 'lucide-react';
import { OniLogo } from '../OniAssets';
import type { CommuneDto, DepartementDto } from '../../utils/oniMetrics';
import type { CustomPageDto, SiteDesignConfig } from '../../utils/siteConfig';
import { CustomMenuIconGlyph } from './CustomMenuIconBadge';

export type ModernActiveView =
  | 'inscriptions'
  | 'livraison'
  | 'bureaus'
  | 'admin'
  | `page:${string}`;

interface ModernSidebarProps {
  activeView: ModernActiveView;
  onSelectView: (view: ModernActiveView) => void;
  design: SiteDesignConfig;
  sidebarIsDark?: boolean;
  customPages: CustomPageDto[];
  departements: DepartementDto[];
  selectedDepts: string[];
  selectedCommunes: string[];
  communeSearch: string;
  filteredCommunes: CommuneDto[];
  bureausCount: number;
  isAuthenticated: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onToggleDept: (code: string) => void;
  onClearDepts: () => void;
  onToggleCommune: (name: string) => void;
  onClearCommunes: () => void;
  onCommuneSearchChange: (val: string) => void;
  onReset: () => void;
  onOpenOperatorModal: () => void;
}

export function ModernSidebar({
  activeView,
  onSelectView,
  design,
  sidebarIsDark = true,
  customPages,
  departements,
  selectedDepts,
  selectedCommunes,
  communeSearch,
  filteredCommunes,
  bureausCount,
  isAuthenticated,
  mobileOpen,
  onCloseMobile,
  onToggleDept,
  onClearDepts,
  onToggleCommune,
  onClearCommunes,
  onCommuneSearchChange,
  onReset,
  onOpenOperatorModal,
}: ModernSidebarProps) {
  const hasFilters =
    selectedDepts.length > 0 ||
    selectedCommunes.length > 0 ||
    communeSearch.trim() !== '';

  const [deptMenuOpen, setDeptMenuOpen] = useState(false);
  const deptMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!deptMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (deptMenuRef.current && !deptMenuRef.current.contains(e.target as Node)) {
        setDeptMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDeptMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [deptMenuOpen]);

  const hiddenBuiltins = new Set(design.hiddenBuiltinMenus);
  const visibleCustomPages = customPages.filter((p) => p.visible);

  const navItems: Array<{
    id: ModernActiveView;
    label: string;
    subtitle?: string;
    icon: React.ReactNode;
    meta?: string;
  }> = [
    ...(!hiddenBuiltins.has('inscriptions')
      ? [
          {
            id: 'inscriptions' as const,
            label: design.builtinMenuLabels.inscriptions,
            subtitle: design.builtinMenuSubtitles.inscriptions,
            icon: <LayoutGrid className="w-4 h-4 shrink-0" />,
          },
        ]
      : []),
    ...(!hiddenBuiltins.has('livraison')
      ? [
          {
            id: 'livraison' as const,
            label: design.builtinMenuLabels.livraison,
            subtitle: design.builtinMenuSubtitles.livraison,
            icon: <PackageCheck className="w-4 h-4 shrink-0" />,
          },
        ]
      : []),
    ...(!hiddenBuiltins.has('bureaus')
      ? [
          {
            id: 'bureaus' as const,
            label: design.builtinMenuLabels.bureaus,
            subtitle: design.builtinMenuSubtitles.bureaus,
            icon: <Building2 className="w-4 h-4 shrink-0" />,
            meta: String(bureausCount),
          },
        ]
      : []),
    ...visibleCustomPages.map((page) => ({
      id: `page:${page.slug}` as const,
      label: page.menuLabel,
      subtitle: page.subtitle,
      icon: <CustomMenuIconGlyph icon={page.icon} className="w-4 h-4 shrink-0" />,
    })),
    ...(isAuthenticated
      ? [
          {
            id: 'admin' as const,
            label: design.sectionTexts.menuAdmin.title,
            subtitle: design.sectionTexts.menuAdmin.subtitle,
            icon: <Shield className="w-4 h-4 shrink-0" />,
          },
        ]
      : []),
  ];

  const sortedDepts = [...departements].sort((a, b) =>
    a.label.localeCompare(b.label)
  );
  const activeDept = sortedDepts.find((d) => d.code === selectedDepts[0]);
  const activeDeptLabel = activeDept
    ? activeDept.label
    : `Tous les départements (${departements.length})`;

  const scrollClass = sidebarIsDark ? 'oni-scroll-dark' : 'oni-scroll';
  const inactiveNavClass = sidebarIsDark
    ? 'text-slate-200 hover:bg-white/10 hover:text-white'
    : 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900';

  const sidebarBody = (
    <div
      className="flex flex-col h-full oni-theme-sidebar select-none"
      style={{ color: 'var(--oni-sidebar-text)' }}
    >
      {/* Brand Header */}
      <div
        className="flex items-center justify-between gap-3 px-4 py-4 border-b"
        style={{ borderColor: 'var(--oni-sidebar-border)' }}
      >
        <button
          type="button"
          onClick={() => {
            onSelectView('inscriptions');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left cursor-pointer min-w-0"
        >
          <OniLogo className="w-10 h-10 shrink-0" />
          <div className="min-w-0">
            <div
              className="font-display text-sm font-bold tracking-tight truncate"
              style={{ color: 'var(--oni-sidebar-text)' }}
            >
              {design.appTitle}
            </div>
            <div
              className="text-[11px] truncate"
              style={{ color: 'var(--oni-sidebar-muted)' }}
            >
              {design.appSubtitle}
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fermer le menu"
          className={`lg:hidden p-1.5 rounded-lg cursor-pointer ${
            sidebarIsDark
              ? 'text-slate-300 hover:text-white hover:bg-white/10'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav
        aria-label="Navigation principale"
        className={`px-3 py-3 space-y-1 border-b max-h-[290px] overflow-y-auto ${scrollClass}`}
        style={{ borderColor: 'var(--oni-sidebar-border)' }}
      >
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                active ? 'oni-theme-accent-bg text-white shadow-xs' : inactiveNavClass
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0 flex-1">
                {item.icon}
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold truncate">
                    {item.label}
                  </span>
                  {item.subtitle && (
                    <span
                      className={`block text-[10px] font-normal truncate leading-tight ${
                        active ? 'text-white/85' : 'opacity-75'
                      }`}
                    >
                      {item.subtitle}
                    </span>
                  )}
                </span>
              </span>
              {item.meta && (
                <span
                  className={`text-[11px] font-mono-num shrink-0 ${
                    active
                      ? 'text-white/90'
                      : sidebarIsDark
                      ? 'text-slate-400'
                      : 'text-slate-500'
                  }`}
                >
                  {item.meta}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Territory Filters */}
      <div className="flex-1 flex flex-col min-h-0 px-3 py-3 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-xs font-semibold truncate"
            style={{ color: 'var(--oni-sidebar-muted)' }}
          >
            {design.sectionTexts.sidebarFilters.title}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--oni-accent)] hover:opacity-85 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              Réinitialiser
            </button>
          )}
        </div>

        {/* Département Select */}
        <div className="space-y-1 relative" ref={deptMenuRef}>
          <label
            htmlFor="modern-dept-select"
            className="block text-[11px] font-medium truncate"
            style={{ color: 'var(--oni-sidebar-muted)' }}
          >
            {design.sectionTexts.sidebarFilters.subtitle || 'Département / Diaspora'}
          </label>
          <button
            id="modern-dept-select"
            type="button"
            aria-haspopup="listbox"
            aria-expanded={deptMenuOpen}
            onClick={() => setDeptMenuOpen((prev) => !prev)}
            data-testid="dept-dropdown-trigger"
            className="w-full flex items-center justify-between gap-2 border rounded-lg px-2.5 py-2 text-xs focus:outline-none focus:border-[var(--oni-accent)] cursor-pointer text-left"
            style={{
              backgroundColor: 'var(--oni-sidebar-input-bg)',
              borderColor: 'var(--oni-sidebar-border)',
              color: 'var(--oni-sidebar-text)',
            }}
          >
            <span className="truncate">{activeDeptLabel}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                deptMenuOpen ? 'rotate-180' : ''
              }`}
              style={{ color: 'var(--oni-sidebar-muted)' }}
              aria-hidden="true"
            />
          </button>

          {deptMenuOpen && (
            <div
              role="listbox"
              aria-label="Département / Diaspora"
              data-testid="dept-dropdown-menu"
              className={`absolute left-0 right-0 top-full mt-1 z-40 oni-theme-sidebar border rounded-lg shadow-2xl max-h-64 overflow-y-auto ${scrollClass} py-1`}
              style={{ borderColor: 'var(--oni-sidebar-border)' }}
            >
              <button
                type="button"
                role="option"
                aria-selected={selectedDepts.length === 0}
                onClick={() => {
                  onClearDepts();
                  setDeptMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-left cursor-pointer transition-colors ${
                  selectedDepts.length === 0
                    ? 'oni-theme-accent-bg text-white font-semibold'
                    : inactiveNavClass
                }`}
              >
                <span className="truncate">
                  Tous les départements ({departements.length})
                </span>
                {selectedDepts.length === 0 && (
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>
              {sortedDepts.map((d) => {
                const isSelected = selectedDepts[0] === d.code;
                return (
                  <button
                    key={d.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onToggleDept(d.code);
                      setDeptMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-xs text-left cursor-pointer transition-colors ${
                      isSelected
                        ? 'oni-theme-accent-bg text-white font-semibold'
                        : inactiveNavClass
                    }`}
                  >
                    <span className="truncate">{d.label}</span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Commune Multi-Select */}
        <div className="flex-1 flex flex-col min-h-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[11px] font-medium"
              style={{ color: 'var(--oni-sidebar-muted)' }}
            >
              Communes ({filteredCommunes.length})
            </span>
            {selectedCommunes.length > 0 && (
              <button
                type="button"
                onClick={onClearCommunes}
                className="text-[11px] font-semibold text-[var(--oni-accent)] hover:underline cursor-pointer"
              >
                Effacer ({selectedCommunes.length})
              </button>
            )}
          </div>

          <div className="relative">
            <Search
              className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--oni-sidebar-muted)' }}
            />
            <input
              type="text"
              value={communeSearch}
              onChange={(e) => onCommuneSearchChange(e.target.value)}
              placeholder="Rechercher une commune..."
              aria-label="Rechercher une commune"
              className="w-full border rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
              style={{
                backgroundColor: 'var(--oni-sidebar-input-bg)',
                borderColor: 'var(--oni-sidebar-border)',
                color: 'var(--oni-sidebar-text)',
              }}
            />
          </div>

          <div className={`flex-1 overflow-y-auto ${scrollClass} space-y-0.5 pr-1`}>
            {filteredCommunes.length === 0 ? (
              <div
                className="text-xs py-4 text-center"
                style={{ color: 'var(--oni-sidebar-muted)' }}
              >
                Aucune commune trouvée.
              </div>
            ) : (
              filteredCommunes.map((c) => {
                const checked = selectedCommunes.includes(c.name);
                return (
                  <label
                    key={c.id}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
                      checked
                        ? sidebarIsDark
                          ? 'bg-white/15 text-white font-semibold'
                          : 'bg-slate-200/80 text-slate-900 font-semibold'
                        : sidebarIsDark
                        ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                        : 'text-slate-700 hover:bg-slate-200/60 hover:text-slate-900'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleCommune(c.name)}
                      className="w-3.5 h-3.5 rounded accent-[var(--oni-accent)] cursor-pointer shrink-0"
                    />
                    <span className="truncate">{c.name}</span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Footer Admin CTA */}
      <div
        className="p-3 border-t"
        style={{ borderColor: 'var(--oni-sidebar-border)' }}
      >
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            if (isAuthenticated) {
              onSelectView('admin');
            } else {
              onOpenOperatorModal();
            }
          }}
          data-testid="sidebar-admin-btn"
          className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            sidebarIsDark
              ? 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
              : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-900 shadow-2xs'
          }`}
        >
          <Shield className="w-3.5 h-3.5 text-[var(--oni-accent)] shrink-0" />
          <span>
            {isAuthenticated
              ? design.sectionTexts.menuAdmin.title
              : 'Connexion Admin'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen border-r"
        style={{ borderColor: 'var(--oni-sidebar-border)' }}
      >
        {sidebarBody}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[276px] max-w-[85vw] h-full shadow-2xl z-10">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
