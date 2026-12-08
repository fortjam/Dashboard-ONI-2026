import React, { useMemo, useState } from 'react';
import { IdCard } from 'lucide-react';
import { EChartBox } from '../EChartBox';
import {
  CoupleSilhouetteIcon,
  FemaleSilhouetteIcon,
  MaleSilhouetteIcon,
} from '../OniAssets';
import { InteractiveGeoMap } from './InteractiveGeoMap';
import { buildOverviewGeoPoints } from '../../utils/mapViewport';
import {
  buildDonutSeriesData,
  buildHeroBarData,
  computeDeliveryRate,
  computeGenderShares,
  formatCompactValue,
  formatIntegerCount,
  type BureauDto,
  type DashboardSummary,
} from '../../utils/oniMetrics';

interface ModernInscriptionsViewProps {
  summary: DashboardSummary;
  bureaus?: BureauDto[];
  selectedDepts: string[];
  selectedCommunes: string[];
  onToggleDept: (code: string) => void;
  onToggleCommune: (name: string) => void;
  onNavigateLivraison: () => void;
}

type ChartMetricMode = 'gender' | 'delivery';

export function ModernInscriptionsView({
  summary,
  bureaus = [],
  selectedDepts,
  selectedCommunes,
  onToggleDept,
  onToggleCommune,
  onNavigateLivraison,
}: ModernInscriptionsViewProps) {
  const [barMode, setBarMode] = useState<ChartMetricMode>('gender');

  const isDeptSelected = selectedDepts.length > 0;
  const overviewGeoPoints = useMemo(
    () =>
      buildOverviewGeoPoints(
        summary.geoPoints,
        bureaus,
        selectedDepts,
        selectedCommunes
      ),
    [summary.geoPoints, bureaus, selectedDepts, selectedCommunes]
  );
  const visibleBureauCount = useMemo(
    () => overviewGeoPoints.filter((pt) => pt.kind === 'bureau').length,
    [overviewGeoPoints]
  );
  const genderShares = computeGenderShares(summary.totals.femme, summary.totals.homme);

  const heroBarItems = useMemo(
    () => buildHeroBarData(summary, selectedDepts),
    [summary, selectedDepts]
  );

  const heroBarOption = useMemo(() => {
    const categories = heroBarItems.map((item) => item.label);
    const maxVisibleBars = isDeptSelected ? 16 : 15;
    const endPercent =
      categories.length > maxVisibleBars
        ? Math.round((maxVisibleBars / categories.length) * 100)
        : 100;

    const series =
      barMode === 'gender'
        ? [
            {
              name: 'Femmes',
              type: 'bar',
              barMaxWidth: 18,
              barGap: '18%',
              itemStyle: { color: '#F37321', borderRadius: [4, 4, 0, 0] },
              data: heroBarItems.map((item) => ({
                value: item.femme,
                itemCode: item.code,
                itemKind: item.kind,
              })),
            },
            {
              name: 'Hommes',
              type: 'bar',
              barMaxWidth: 18,
              itemStyle: { color: '#1E73E8', borderRadius: [4, 4, 0, 0] },
              data: heroBarItems.map((item) => ({
                value: item.homme,
                itemCode: item.code,
                itemKind: item.kind,
              })),
            },
          ]
        : [
            {
              name: 'Cartes Livrées',
              type: 'bar',
              barMaxWidth: 18,
              barGap: '18%',
              itemStyle: { color: '#10B981', borderRadius: [4, 4, 0, 0] },
              data: heroBarItems.map((item) => ({
                value: item.totalLivres,
                itemCode: item.code,
                itemKind: item.kind,
              })),
            },
            {
              name: 'En Attente',
              type: 'bar',
              barMaxWidth: 18,
              itemStyle: { color: '#0EA5E9', borderRadius: [4, 4, 0, 0] },
              data: heroBarItems.map((item) => ({
                value: item.totalNonLivres,
                itemCode: item.code,
                itemKind: item.kind,
              })),
            },
          ];

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#060D42',
        borderColor: '#1E73E8',
        borderWidth: 1,
        textStyle: { color: '#FFFFFF', fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 8,
        icon: 'circle',
        itemWidth: 9,
        itemHeight: 9,
        textStyle: { color: '#334155', fontSize: 12, fontWeight: 600 },
      },
      grid: {
        top: 36,
        left: 58,
        right: 16,
        bottom: categories.length > maxVisibleBars ? 92 : 74,
      },
      xAxis: {
        type: 'category',
        data: categories,
        axisLine: { lineStyle: { color: '#E2E8F0' } },
        axisTick: { show: false },
        axisLabel: {
          color: '#334155',
          fontSize: 10,
          fontWeight: 600,
          rotate: 36,
          interval: 0,
          formatter: (val: string) =>
            val.length > 14 ? `${val.slice(0, 12)}…` : val,
        },
      },
      yAxis: {
        type: 'value',
        splitNumber: 4,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { type: 'dashed', color: '#E2E8F0' } },
        axisLabel: {
          color: '#64748B',
          fontSize: 11,
          fontFamily: 'JetBrains Mono, monospace',
          formatter: (val: number) =>
            val >= 1_000_000
              ? `${Number((val / 1_000_000).toFixed(1))}M`
              : val >= 1000
              ? `${Number((val / 1000).toFixed(1))}K`
              : String(val),
        },
      },
      dataZoom: [
        {
          type: 'slider',
          show: categories.length > maxVisibleBars,
          xAxisIndex: 0,
          start: 0,
          end: endPercent,
          height: 14,
          bottom: 4,
          borderColor: '#E2E8F0',
          backgroundColor: '#F8FAFC',
          fillerColor: 'rgba(30, 115, 232, 0.18)',
          handleStyle: { color: '#000863', borderColor: '#FFFFFF' },
          textStyle: { color: 'transparent' },
          showDetail: false,
        },
      ],
      series,
    };
  }, [heroBarItems, isDeptSelected, barMode]);

  const donutSlices = useMemo(
    () => buildDonutSeriesData(summary, selectedDepts),
    [summary, selectedDepts]
  );

  const donutOption = useMemo(() => {
    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: '#060D42',
        borderColor: '#F37321',
        borderWidth: 1,
        textStyle: { color: '#FFFFFF', fontSize: 12 },
        formatter: (params: { name: string; value: number; percent: number }) =>
          `<div style="font-weight:700">${params.name}</div><div>Inscrits: <b>${formatIntegerCount(
            params.value
          )}</b> (${params.percent}%)</div>`,
      },
      series: [
        {
          name: isDeptSelected ? 'Communes' : 'Départements',
          type: 'pie',
          radius: ['58%', '82%'],
          center: ['50%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderColor: '#FFFFFF',
            borderWidth: 2,
            borderRadius: 4,
          },
          label: { show: false },
          data: donutSlices.map((item) => ({
            name: item.name,
            value: item.value,
            kind: item.kind,
            code: item.code,
            itemStyle: { color: item.color },
          })),
        },
      ],
    };
  }, [donutSlices, isDeptSelected]);

  const handleDonutClick = (params: unknown) => {
    const p = params as {
      data?: { kind?: 'departement' | 'commune'; code?: string };
    };
    if (!p?.data?.code) return;
    if (p.data.kind === 'commune') {
      onToggleCommune(p.data.code);
    } else {
      onToggleDept(p.data.code);
    }
  };

  const handleBarClick = (params: unknown) => {
    const p = params as {
      name?: string;
      data?: { itemCode?: string; itemKind?: 'departement' | 'commune' };
    };
    const code = p?.data?.itemCode ?? p?.name;
    if (!code) return;
    if (p?.data?.itemKind === 'commune' || isDeptSelected) {
      onToggleCommune(code);
    } else {
      onToggleDept(code);
    }
  };

  return (
    <div className="space-y-5">
      {/* Row 1: 4-Column Executive KPI Strip with Male/Female Silhouettes */}
      <section
        aria-label="Indicateurs clés d'identification"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {/* Total Inscrits (Couple Silhouette) */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-500">
                Total Inscrits
              </div>
              <div
                data-testid="modern-kpi-total"
                className="font-display text-2xl font-bold text-[#000863] font-tabular tracking-tight mt-1"
              >
                {formatIntegerCount(summary.totals.totalInscrits)}
              </div>
            </div>
            <div
              className="w-12 h-11 rounded-lg bg-indigo-50 text-[#000863] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <CoupleSilhouetteIcon className="w-9 h-8" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
              <div
                className="h-full bg-[#F37321]"
                style={{ width: `${genderShares.femmePct}%` }}
              />
              <div
                className="h-full bg-[#1E73E8]"
                style={{ width: `${genderShares.hommePct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-600 font-tabular">
              <span className="inline-flex items-center gap-1">
                <FemaleSilhouetteIcon className="w-2.5 h-3.5 text-[#F37321]" />
                {genderShares.femmePct}% Femmes
              </span>
              <span className="inline-flex items-center gap-1">
                <MaleSilhouetteIcon className="w-2.5 h-3.5 text-[#1E73E8]" />
                {genderShares.hommePct}% Hommes
              </span>
            </div>
          </div>
        </div>

        {/* Femmes Inscrites (Female Silhouette) */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Femmes Inscrites
                </span>
                <span className="text-xs font-mono-num text-[#F37321] font-semibold">
                  {genderShares.femmePct}%
                </span>
              </div>
              <div
                data-testid="modern-kpi-femme"
                className="font-display text-2xl font-bold text-[#000863] font-tabular tracking-tight mt-1"
              >
                {formatIntegerCount(summary.totals.femme)}
              </div>
            </div>
            <div
              className="w-11 h-11 rounded-lg bg-orange-50 text-[#F37321] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <FemaleSilhouetteIcon className="w-6 h-8" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-1.5 w-full bg-orange-50 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#F37321]"
                style={{ width: `${genderShares.femmePct}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-500">
              Citoyennes enregistrées au registre
            </div>
          </div>
        </div>

        {/* Hommes Inscrits (Male Silhouette) */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Hommes Inscrits
                </span>
                <span className="text-xs font-mono-num text-[#1E73E8] font-semibold">
                  {genderShares.hommePct}%
                </span>
              </div>
              <div
                data-testid="modern-kpi-homme"
                className="font-display text-2xl font-bold text-[#000863] font-tabular tracking-tight mt-1"
              >
                {formatIntegerCount(summary.totals.homme)}
              </div>
            </div>
            <div
              className="w-11 h-11 rounded-lg bg-blue-50 text-[#1E73E8] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <MaleSilhouetteIcon className="w-6 h-8" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-1.5 w-full bg-blue-50 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1E73E8]"
                style={{ width: `${genderShares.hommePct}%` }}
              />
            </div>
            <div className="text-[11px] text-slate-500">
              Citoyens enregistrés au registre
            </div>
          </div>
        </div>

        {/* Cartes Livrées */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Cartes Livrées
                </span>
                <span className="text-xs font-mono-num text-[#15803D] font-semibold">
                  {summary.totals.pourcentageLivre.toFixed(1)}%
                </span>
              </div>
              <div
                data-testid="modern-kpi-livres"
                className="font-display text-2xl font-bold text-[#000863] font-tabular tracking-tight mt-1"
              >
                {formatIntegerCount(summary.totals.totalLivres)}
              </div>
            </div>
            <div
              className="w-11 h-11 rounded-lg bg-emerald-50 text-[#15803D] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <IdCard className="w-6 h-6" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-1.5 w-full bg-emerald-50 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#10B981]"
                style={{ width: `${Math.min(100, summary.totals.pourcentageLivre)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span className="font-tabular">
                Reste : {formatCompactValue(summary.totals.totalNonLivres)}
              </span>
              <button
                type="button"
                onClick={onNavigateLivraison}
                className="font-semibold text-[#000863] hover:text-[#F37321] cursor-pointer whitespace-nowrap"
              >
                Détails →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Row 2: 8-col Hero Bar Chart + 4-col Donut Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section
          aria-label={
            isDeptSelected
              ? `Comparaison des communes — ${selectedDepts[0]}`
              : 'Comparaison par département'
          }
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-4 flex flex-col"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-[#000863]">
                  {isDeptSelected
                    ? `Dynamique des Inscriptions · ${selectedDepts[0]}`
                    : 'Dynamique des Inscriptions par Département'}
                </h2>
                {isDeptSelected && (
                  <button
                    type="button"
                    onClick={() => onToggleDept(selectedDepts[0])}
                    data-testid="hero-bar-back-btn"
                    className="px-2.5 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-[#000863] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    ← Tous les départements
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-0.5">
                <span>
                  {isDeptSelected
                    ? `Cliquez sur une barre pour filtrer · ${heroBarItems.length} commune(s)`
                    : `Cliquez sur un département pour afficher ses communes · ${heroBarItems.length} territoires`}
                </span>
                {barMode === 'gender' && (
                  <span className="inline-flex items-center gap-2.5 text-slate-700 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <FemaleSilhouetteIcon className="w-2.5 h-3.5 text-[#F37321]" />
                      Femmes
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MaleSilhouetteIcon className="w-2.5 h-3.5 text-[#1E73E8]" />
                      Hommes
                    </span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setBarMode('gender')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  barMode === 'gender'
                    ? 'bg-white text-[#000863] shadow-xs'
                    : 'text-slate-600 hover:text-[#000863]'
                }`}
              >
                Genre (F / H)
              </button>
              <button
                type="button"
                onClick={() => setBarMode('delivery')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  barMode === 'delivery'
                    ? 'bg-white text-[#000863] shadow-xs'
                    : 'text-slate-600 hover:text-[#000863]'
                }`}
              >
                Livrées vs Attente
              </button>
            </div>
          </div>

          <div className="h-[340px] w-full flex-1">
            <EChartBox
              option={heroBarOption}
              testId="modern-hero-bar-chart"
              ariaLabel={
                isDeptSelected
                  ? `Graphique des inscriptions par commune — ${selectedDepts[0]}`
                  : 'Graphique des inscriptions par département'
              }
              onChartClick={handleBarClick}
            />
          </div>
        </section>

        <section
          aria-label="Répartition territoriale"
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 flex flex-col"
        >
          <div className="mb-1.5">
            <h2 className="font-display text-base font-bold text-[#000863]">
              {isDeptSelected ? `Communes · ${selectedDepts[0]}` : 'Part par Département'}
            </h2>
            <p className="text-xs text-slate-500">
              Sélectionnez un segment ou une ligne pour filtrer
            </p>
          </div>

          <div className="relative h-[168px] w-full shrink-0">
            {donutSlices.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Aucune donnée disponible.
              </div>
            ) : (
              <>
                <EChartBox
                  option={donutOption}
                  testId="modern-donut-chart"
                  ariaLabel="Anneau de répartition territoriale"
                  onChartClick={handleDonutClick}
                />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] font-semibold text-slate-500">
                    {isDeptSelected ? selectedDepts[0] : 'National'}
                  </span>
                  <span className="font-display text-lg font-bold text-[#000863] font-tabular">
                    {formatCompactValue(summary.totals.totalInscrits)}
                  </span>
                </div>
              </>
            )}
          </div>

          <div
            data-testid="donut-legend-list"
            className="mt-2 pt-2 border-t border-slate-100 flex-1 overflow-y-auto oni-scroll max-h-[212px] space-y-0.5 pr-1"
          >
            {donutSlices.map((slice) => {
              const pct =
                summary.totals.totalInscrits > 0
                  ? ((slice.value / summary.totals.totalInscrits) * 100).toFixed(1)
                  : '0.0';
              const isSelected =
                slice.kind === 'commune'
                  ? selectedCommunes.includes(slice.code)
                  : selectedDepts.includes(slice.code);
              return (
                <button
                  key={slice.code}
                  type="button"
                  onClick={() =>
                    slice.kind === 'commune'
                      ? onToggleCommune(slice.code)
                      : onToggleDept(slice.code)
                  }
                  className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-orange-50 text-[#000863] font-semibold'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: slice.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-slate-700">
                      {slice.name}
                    </span>
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-600 shrink-0">
                    {formatCompactValue(slice.value)} · {pct}%
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Row 3: 5-col Real Interactive World/Haiti Geo Map + 7-col Territorial Ranking Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section
          aria-label="Carte du monde interactive"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 flex flex-col"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#000863]">
                Carte Mondiale &amp; Nationale Interactive
              </h2>
              <p className="text-xs text-slate-500">
                {visibleBureauCount > 0
                  ? `${summary.geoPoints.length} commune(s) · ${visibleBureauCount} bureau(x) ONI affichés`
                  : `Zoomez, déplacez ou cliquez sur une zone · ${summary.geoPoints.length} points`}
              </p>
            </div>
          </div>

          <InteractiveGeoMap
            points={overviewGeoPoints}
            selectedDepts={selectedDepts}
            selectedCommunes={selectedCommunes}
            defaultScope="world"
            autoScopeDomestic={true}
            testId="modern-overview-geo-map"
            ariaLabel="Carte du monde interactive des inscriptions ONI"
            heightClass="h-[320px]"
            onPointClick={(pt) => onToggleCommune(pt.communeName ?? pt.name)}
          />
        </section>

        <section
          aria-label="Tableau comparatif territorial"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 flex flex-col"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#000863]">
                {isDeptSelected
                  ? `Détail des Communes — ${selectedDepts[0]}`
                  : 'Classement par Département & Diaspora'}
              </h2>
              <p className="text-xs text-slate-500">
                Cliquez sur une ligne pour filtrer les graphiques
              </p>
            </div>
          </div>

          <div className="overflow-auto oni-scroll max-h-[320px] border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">Territoire</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <FemaleSilhouetteIcon className="w-2.5 h-3.5 text-[#F37321]" />
                      Femmes
                    </span>
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <MaleSilhouetteIcon className="w-2.5 h-3.5 text-[#1E73E8]" />
                      Hommes
                    </span>
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <CoupleSilhouetteIcon className="w-4 h-3.5 text-[#000863]" />
                      Total
                    </span>
                  </th>
                  <th className="py-2.5 px-3 w-[150px] whitespace-nowrap">
                    Taux Livraison
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {isDeptSelected
                  ? summary.communes.map((c) => {
                      const rate = computeDeliveryRate(c.totalInscrits, c.totalLivres);
                      const active = selectedCommunes.includes(c.name);
                      return (
                        <tr
                          key={c.id}
                          onClick={() => onToggleCommune(c.name)}
                          className={`cursor-pointer transition-colors ${
                            active ? 'bg-orange-50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-semibold text-[#000863]">
                            {c.name}
                          </td>
                          <td className="py-2.5 px-3 text-right font-tabular text-slate-700">
                            {formatIntegerCount(c.femmeCount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-tabular text-slate-700">
                            {formatIntegerCount(c.hommeCount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-tabular font-bold text-[#000863]">
                            {formatIntegerCount(c.totalInscrits)}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#10B981]"
                                  style={{ width: `${Math.min(100, rate)}%` }}
                                />
                              </div>
                              <span className="font-mono-num text-[11px] text-slate-700 w-11 text-right">
                                {rate.toFixed(1)}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  : [...summary.departementBreakdowns]
                      .sort((a, b) => b.totalInscrits - a.totalInscrits)
                      .map((dept) => {
                        const active = selectedDepts.includes(dept.code);
                        return (
                          <tr
                            key={dept.code}
                            onClick={() => onToggleDept(dept.code)}
                            className={`cursor-pointer transition-colors ${
                              active ? 'bg-orange-50' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-2.5 px-3 font-semibold text-[#000863] flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: dept.colorDonut }}
                                aria-hidden="true"
                              />
                              <span>{dept.label}</span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-tabular text-slate-700">
                              {formatIntegerCount(dept.femme)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-tabular text-slate-700">
                              {formatIntegerCount(dept.homme)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-tabular font-bold text-[#000863]">
                              {formatIntegerCount(dept.totalInscrits)}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-[#10B981]"
                                    style={{
                                      width: `${Math.min(100, dept.pourcentageLivre)}%`,
                                    }}
                                  />
                                </div>
                                <span className="font-mono-num text-[11px] text-slate-700 w-11 text-right">
                                  {dept.pourcentageLivre.toFixed(1)}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
