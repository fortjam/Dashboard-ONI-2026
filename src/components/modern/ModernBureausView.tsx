import React, { useEffect, useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { InteractiveGeoMap } from './InteractiveGeoMap';
import { canonicalizeCommune } from '../../utils/oniImport';
import {
  BUREAU_STATUS_META,
  bureauToGeoPoint,
  communeToFallbackGeoPoint,
} from '../../utils/mapViewport';
import {
  formatIntegerCount,
  type BureauDto,
  type CommuneDto,
} from '../../utils/oniMetrics';
import {
  DEFAULT_SITE_DESIGN,
  getDashboardTemplateMeta,
  type DashboardTemplateMeta,
  type SiteDesignConfig,
} from '../../utils/siteConfig';

interface ModernBureausViewProps {
  bureaus: BureauDto[];
  communes?: CommuneDto[];
  templateMeta?: DashboardTemplateMeta;
  design?: SiteDesignConfig;
  selectedDepts: string[];
  selectedCommunes: string[];
  isAuthenticated: boolean;
  onUpdateStatus: (
    bureauId: number,
    status: 'active' | 'maintenance' | 'high_load'
  ) => Promise<void>;
  onRequireSignIn: () => void;
}

export function ModernBureausView({
  bureaus,
  communes = [],
  templateMeta = getDashboardTemplateMeta('oni-classic'),
  design = DEFAULT_SITE_DESIGN,
  selectedDepts,
  selectedCommunes,
  isAuthenticated,
  onUpdateStatus,
  onRequireSignIn,
}: ModernBureausViewProps) {
  const texts = design.sectionTexts;
  const isDark = templateMeta.isDark;
  const isColorblock = templateMeta.kpiStyle === 'solid-colorblock';

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [focusedBureauId, setFocusedBureauId] = useState<string | null>(null);

  const selectedCommuneSet = useMemo(
    () => new Set(selectedCommunes.map((c) => canonicalizeCommune(c)).filter(Boolean)),
    [selectedCommunes]
  );

  const selectionSignature = `${selectedDepts.join('|')}::${selectedCommunes.join('|')}`;
  useEffect(() => {
    setFocusedBureauId(null);
  }, [selectionSignature]);

  const deptScopedBureaus = useMemo(() => {
    return bureaus.filter((b) => {
      if (selectedDepts.length > 0 && !selectedDepts.includes(b.departementCode)) {
        return false;
      }
      if (
        selectedCommuneSet.size > 0 &&
        !selectedCommuneSet.has(canonicalizeCommune(b.communeName))
      ) {
        return false;
      }
      return true;
    });
  }, [bureaus, selectedDepts, selectedCommuneSet]);

  const stats = useMemo(() => {
    const active = deptScopedBureaus.filter((b) => b.status === 'active').length;
    const highLoad = deptScopedBureaus.filter((b) => b.status === 'high_load').length;
    const maintenance = deptScopedBureaus.filter((b) => b.status === 'maintenance').length;
    const totalStations = deptScopedBureaus.reduce((acc, b) => acc + b.stationsCount, 0);
    return { active, highLoad, maintenance, totalStations };
  }, [deptScopedBureaus]);

  const filteredBureaus = useMemo(() => {
    const q = search.trim().toUpperCase();
    return deptScopedBureaus.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.name.toUpperCase().includes(q) ||
        b.communeName.toUpperCase().includes(q) ||
        b.departementCode.toUpperCase().includes(q) ||
        b.code.toUpperCase().includes(q)
      );
    });
  }, [deptScopedBureaus, statusFilter, search]);

  const mapPoints = useMemo(() => {
    const bureauPoints = filteredBureaus.map(bureauToGeoPoint);
    if (selectedCommuneSet.size === 0) {
      return bureauPoints;
    }

    const matchingCommunePoints = communes
      .filter((c) => selectedCommuneSet.has(canonicalizeCommune(c.name)))
      .map(communeToFallbackGeoPoint);

    return [...matchingCommunePoints, ...bureauPoints];
  }, [filteredBureaus, communes, selectedCommuneSet]);

  const handleStatusChange = async (
    id: number,
    nextStatus: 'active' | 'maintenance' | 'high_load'
  ) => {
    if (!isAuthenticated) {
      onRequireSignIn();
      return;
    }
    setUpdatingId(id);
    try {
      await onUpdateStatus(id, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Network Summary KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div data-kpi-index="0" className="oni-kpi-card p-4">
          <div className="text-xs font-semibold oni-muted oni-kpi-label">
            {texts.bureausKpiActifs.title}
          </div>
          <div
            className="font-display text-2xl font-bold oni-kpi-value font-tabular mt-1"
            style={{
              color:
                isColorblock ||
                templateMeta.kpiStyle === 'hero-dark' ||
                templateMeta.kpiStyle === 'hero-emerald'
                  ? '#FFFFFF'
                  : isDark
                  ? '#34D399'
                  : '#15803D',
            }}
          >
            {stats.active}
          </div>
          <div className="text-[11px] oni-muted oni-kpi-sub">
            {texts.bureausKpiActifs.subtitle ||
              `sur ${deptScopedBureaus.length} centres`}
          </div>
        </div>

        <div data-kpi-index="1" className="oni-kpi-card p-4">
          <div className="text-xs font-semibold oni-muted oni-kpi-label">
            {texts.bureausKpiAffluence.title}
          </div>
          <div
            className="font-display text-2xl font-bold oni-kpi-value font-tabular mt-1"
            style={{
              color: isColorblock ? '#FFFFFF' : isDark ? '#FBBF24' : '#F37321',
            }}
          >
            {stats.highLoad}
          </div>
          <div className="text-[11px] oni-muted oni-kpi-sub">
            {texts.bureausKpiAffluence.subtitle || 'centres sous tension'}
          </div>
        </div>

        <div data-kpi-index="2" className="oni-kpi-card p-4">
          <div className="text-xs font-semibold oni-muted oni-kpi-label">
            {texts.bureausKpiMaintenance.title}
          </div>
          <div
            className="font-display text-2xl font-bold oni-kpi-value font-tabular mt-1"
            style={{
              color: isColorblock ? '#FFFFFF' : isDark ? '#F87171' : '#DC2626',
            }}
          >
            {stats.maintenance}
          </div>
          <div className="text-[11px] oni-muted oni-kpi-sub">
            {texts.bureausKpiMaintenance.subtitle || 'interventions techniques'}
          </div>
        </div>

        <div data-kpi-index="3" className="oni-kpi-card p-4">
          <div className="text-xs font-semibold oni-muted oni-kpi-label">
            {texts.bureausKpiPostes.title}
          </div>
          <div className="font-display text-2xl font-bold oni-heading oni-kpi-value font-tabular mt-1">
            {stats.totalStations}
          </div>
          <div className="text-[11px] oni-muted oni-kpi-sub">
            {texts.bureausKpiPostes.subtitle || 'stations déployées'}
          </div>
        </div>
      </section>

      {/* Filter Toolbar */}
      <div className="oni-card p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 oni-surface-sub p-1 rounded-lg">
          {[
            { id: 'all', label: 'Tous' },
            { id: 'active', label: 'Opérationnels' },
            { id: 'high_load', label: 'Forte affluence' },
            { id: 'maintenance', label: 'Maintenance' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === item.id
                  ? 'oni-theme-primary-bg shadow-xs'
                  : 'oni-muted hover:opacity-80'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[230px]">
          <Search className="w-4 h-4 oni-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrer bureau, commune, code..."
            aria-label="Filtrer les bureaux"
            className="w-full oni-input rounded-lg pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
          />
        </div>
      </div>

      {/* Table-First Split: 7-col Table + 5-col Interactive Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 oni-card overflow-hidden flex flex-col h-[460px]">
          <div className="px-4 py-2.5 border-b oni-table-head flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold oni-heading truncate">
                {texts.bureausTable.title}
              </h2>
              <p className="text-[11px] oni-muted truncate">
                {texts.bureausTable.subtitle}
              </p>
            </div>
            {focusedBureauId && (
              <button
                type="button"
                onClick={() => setFocusedBureauId(null)}
                className="text-[11px] font-semibold oni-heading hover:text-[var(--oni-accent)] cursor-pointer shrink-0"
              >
                Vue d&apos;ensemble
              </button>
            )}
          </div>
          <div className="overflow-auto flex-1 oni-scroll">
            <table className="w-full text-left border-collapse">
              <thead className="oni-table-head sticky top-0 z-10 text-[11px] font-semibold">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">Bureau</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Département</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Postes</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Inscrits / Jour</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Livrées / Jour</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Statut</th>
                </tr>
              </thead>
              <tbody className="oni-table-divide text-xs">
                {filteredBureaus.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center oni-muted">
                      Aucun bureau ne correspond à votre filtre.
                    </td>
                  </tr>
                ) : (
                  filteredBureaus.map((b) => {
                    const meta = BUREAU_STATUS_META[b.status] ?? BUREAU_STATUS_META.active;
                    const pointKey = `bureau:${b.code}`;
                    const isFocused = focusedBureauId === pointKey;
                    return (
                      <tr
                        key={b.id}
                        onClick={() =>
                          setFocusedBureauId((prev) =>
                            prev === pointKey ? null : pointKey
                          )
                        }
                        className={`cursor-pointer transition-colors oni-table-row ${
                          isFocused ? 'oni-table-row-active' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3">
                          <div className="font-semibold oni-heading flex items-center gap-1.5">
                            <MapPin
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isFocused ? 'text-[var(--oni-accent)]' : 'oni-muted'
                              }`}
                              aria-hidden="true"
                            />
                            <span>{b.name}</span>
                          </div>
                          <div className="text-[11px] oni-muted pl-5">
                            {b.code} · {b.communeName}
                          </div>
                          {(b.operatingHours || b.contactPerson || b.phone) && (
                            <div className="text-[10px] oni-muted mt-0.5 pl-5">
                              {[b.operatingHours, b.contactPerson, b.phone]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 oni-muted font-medium">
                          {b.departementCode}
                        </td>
                        <td className="py-2.5 px-3 text-right font-tabular font-semibold oni-heading">
                          {b.stationsCount}
                        </td>
                        <td
                          className="py-2.5 px-3 text-right font-tabular font-semibold"
                          style={{ color: isDark ? '#FBBF24' : '#F37321' }}
                        >
                          {formatIntegerCount(b.todayInscriptions)}
                        </td>
                        <td
                          className="py-2.5 px-3 text-right font-tabular font-semibold"
                          style={{ color: isDark ? '#34D399' : '#15803D' }}
                        >
                          {formatIntegerCount(b.todayDeliveries)}
                        </td>
                        <td
                          className="py-2.5 px-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {isAuthenticated ? (
                            <select
                              aria-label={`Statut de ${b.name}`}
                              value={b.status}
                              disabled={updatingId === b.id}
                              onChange={(e) =>
                                handleStatusChange(
                                  b.id,
                                  e.target.value as 'active' | 'maintenance' | 'high_load'
                                )
                              }
                              className="text-xs font-semibold oni-input rounded px-2 py-1 cursor-pointer"
                            >
                              <option value="active">Opérationnel</option>
                              <option value="high_load">Forte affluence</option>
                              <option value="maintenance">Maintenance</option>
                            </select>
                          ) : (
                            <span className={`text-xs font-semibold whitespace-nowrap ${meta.textClass}`}>
                              {meta.label}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 oni-card p-3 flex flex-col h-[460px]">
          <div className="mb-2 px-1">
            <h2 className="font-display text-sm font-bold oni-heading truncate">
              {texts.bureausMap.title}
            </h2>
            <p className="text-[11px] oni-muted truncate">
              {texts.bureausMap.subtitle}
            </p>
          </div>
          <InteractiveGeoMap
            points={mapPoints}
            selectedDepts={selectedDepts}
            selectedCommunes={selectedCommunes}
            focusedPointId={focusedBureauId}
            onFocusPointChange={setFocusedBureauId}
            defaultScope="world"
            autoScopeDomestic={true}
            testId="modern-bureaus-geo-map"
            ariaLabel="Carte interactive des bureaux ONI"
            heightClass="flex-1"
            footerContent={
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
                  Opérationnel
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#F37321]" aria-hidden="true" />
                  Affluence
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
                  Maintenance
                </span>
              </div>
            }
          />
        </div>
      </div>
    </div>
  );
}
