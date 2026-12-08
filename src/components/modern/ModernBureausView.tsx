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

interface ModernBureausViewProps {
  bureaus: BureauDto[];
  communes?: CommuneDto[];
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
  selectedDepts,
  selectedCommunes,
  isAuthenticated,
  onUpdateStatus,
  onRequireSignIn,
}: ModernBureausViewProps) {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [focusedBureauId, setFocusedBureauId] = useState<string | null>(null);

  const selectedCommuneSet = useMemo(
    () => new Set(selectedCommunes.map((c) => canonicalizeCommune(c)).filter(Boolean)),
    [selectedCommunes]
  );

  // Clear clicked bureau focus when sidebar territory filter changes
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

    // Include selected commune marker(s) so the map zooms onto BOTH the commune and its bureau(x)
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
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Bureaux Actifs</div>
          <div className="font-display text-2xl font-bold text-[#15803D] font-tabular mt-1">
            {stats.active}
          </div>
          <div className="text-[11px] text-slate-500">sur {deptScopedBureaus.length} centres</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Forte Affluence</div>
          <div className="font-display text-2xl font-bold text-[#F37321] font-tabular mt-1">
            {stats.highLoad}
          </div>
          <div className="text-[11px] text-slate-500">centres sous tension</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Maintenance</div>
          <div className="font-display text-2xl font-bold text-[#DC2626] font-tabular mt-1">
            {stats.maintenance}
          </div>
          <div className="text-[11px] text-slate-500">interventions techniques</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Postes Biométriques</div>
          <div className="font-display text-2xl font-bold text-[#000863] font-tabular mt-1">
            {stats.totalStations}
          </div>
          <div className="text-[11px] text-slate-500">stations déployées</div>
        </div>
      </section>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg">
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
                  ? 'bg-white text-[#000863] shadow-xs'
                  : 'text-slate-600 hover:text-[#000863]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[230px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrer bureau, commune, code..."
            aria-label="Filtrer les bureaux"
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#000863] placeholder:text-slate-400 focus:outline-none focus:border-[#000863]"
          />
        </div>
      </div>

      {/* Table-First Split: 7-col Table + 5-col Interactive Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col h-[430px]">
          <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between text-[11px] text-slate-500">
            <span>Cliquez sur un bureau pour zoomer et afficher sa fiche sur la carte</span>
            {focusedBureauId && (
              <button
                type="button"
                onClick={() => setFocusedBureauId(null)}
                className="font-semibold text-[#000863] hover:text-[#F37321] cursor-pointer"
              >
                Vue d&apos;ensemble
              </button>
            )}
          </div>
          <div className="overflow-auto flex-1 oni-scroll">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">Bureau</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Département</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Postes</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Inscrits / Jour</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Livrées / Jour</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredBureaus.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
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
                        className={`cursor-pointer transition-colors ${
                          isFocused ? 'bg-orange-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-[#000863] flex items-center gap-1.5">
                            <MapPin
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isFocused ? 'text-[#F37321]' : 'text-slate-400'
                              }`}
                              aria-hidden="true"
                            />
                            <span>{b.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 pl-5">
                            {b.code} · {b.communeName}
                          </div>
                          {(b.operatingHours || b.contactPerson || b.phone) && (
                            <div className="text-[10px] text-slate-500 mt-0.5 pl-5">
                              {[b.operatingHours, b.contactPerson, b.phone]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 font-medium">
                          {b.departementCode}
                        </td>
                        <td className="py-2.5 px-3 text-right font-tabular font-semibold text-[#000863]">
                          {b.stationsCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-tabular font-semibold text-[#F37321]">
                          {formatIntegerCount(b.todayInscriptions)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-tabular font-semibold text-[#15803D]">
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
                              className="text-xs font-semibold border border-slate-200 rounded px-2 py-1 bg-white text-[#000863] cursor-pointer"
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

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-3 flex flex-col h-[430px]">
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
