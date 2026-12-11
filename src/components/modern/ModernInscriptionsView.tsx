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
import {
  DEFAULT_SITE_DESIGN,
  getDashboardTemplateMeta,
  type DashboardTemplateMeta,
  type SiteDesignConfig,
} from '../../utils/siteConfig';
import { escapeHtml } from '../../utils/securityHeaders';

interface ModernInscriptionsViewProps {
  summary: DashboardSummary;
  bureaus?: BureauDto[];
  templateMeta?: DashboardTemplateMeta;
  design?: SiteDesignConfig;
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
  templateMeta = getDashboardTemplateMeta('oni-classic'),
  design = DEFAULT_SITE_DESIGN,
  selectedDepts,
  selectedCommunes,
  onToggleDept,
  onToggleCommune,
  onNavigateLivraison,
}: ModernInscriptionsViewProps) {
  const texts = design.sectionTexts;
  const [barMode, setBarMode] = useState<ChartMetricMode>('gender');

  const isDark = templateMeta.isDark;
  const chartColors = templateMeta.chartColors;
  const isColorblock = templateMeta.kpiStyle === 'solid-colorblock';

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

    const axisText = isDark ? '#CBD5E1' : '#334155';
    const mutedAxisText = isDark ? '#94A3B8' : '#64748B';
    const splitLineColor = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';
    const axisLineColor = isDark ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0';

    const series =
      barMode === 'gender'
        ? [
            {
              name: 'Femmes',
              type: 'bar',
              barMaxWidth: 18,
              barGap: '18%',
              itemStyle: { color: chartColors.femme, borderRadius: [4, 4, 0, 0] },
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
              itemStyle: { color: chartColors.homme, borderRadius: [4, 4, 0, 0] },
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
              itemStyle: { color: chartColors.delivered, borderRadius: [4, 4, 0, 0] },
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
              itemStyle: { color: chartColors.pending, borderRadius: [4, 4, 0, 0] },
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
        backgroundColor: isDark ? '#0B152A' : '#060D42',
        borderColor: chartColors.femme,
        borderWidth: 1,
        textStyle: { color: '#FFFFFF', fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 8,
        icon: 'circle',
        itemWidth: 9,
        itemHeight: 9,
        textStyle: { color: axisText, fontSize: 12, fontWeight: 600 },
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
        axisLine: { lineStyle: { color: axisLineColor } },
        axisTick: { show: false },
        axisLabel: {
          color: axisText,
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
        splitLine: { lineStyle: { type: 'dashed', color: splitLineColor } },
        axisLabel: {
          color: mutedAxisText,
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
          borderColor: splitLineColor,
          backgroundColor: isDark ? '#091224' : '#F8FAFC',
          fillerColor: isDark
            ? 'rgba(56, 189, 248, 0.24)'
            : 'rgba(30, 115, 232, 0.18)',
          handleStyle: {
            color: chartColors.femme,
            borderColor: '#FFFFFF',
          },
          textStyle: { color: 'transparent' },
          showDetail: false,
        },
      ],
      series,
    };
  }, [heroBarItems, isDeptSelected, barMode, isDark, chartColors]);

  const donutSlices = useMemo(
    () => buildDonutSeriesData(summary, selectedDepts),
    [summary, selectedDepts]
  );

  const donutOption = useMemo(() => {
    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: isDark ? '#0B152A' : '#060D42',
        borderColor: chartColors.femme,
        borderWidth: 1,
        textStyle: { color: '#FFFFFF', fontSize: 12 },
        formatter: (params: { name: string; value: number; percent: number }) =>
          `<div style="font-weight:700">${escapeHtml(params.name)}</div><div>Inscrits: <b>${formatIntegerCount(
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
            borderColor: templateMeta.surfaceBg,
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
  }, [donutSlices, isDeptSelected, isDark, chartColors, templateMeta.surfaceBg]);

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

  const isHeroFirstCard =
    templateMeta.kpiStyle === 'hero-dark' ||
    templateMeta.kpiStyle === 'hero-emerald' ||
    isColorblock;

  return (
    <div className="space-y-5">
      {/* Row 1: 4-Column Executive KPI Strip */}
      <section
        aria-label="Indicateurs clés d'identification"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {/* Total Inscrits */}
        <div
          data-kpi-index="0"
          className="oni-kpi-card p-4 flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold oni-muted oni-kpi-label">
                {texts.overviewKpiTotal.title}
              </div>
              <div
                data-testid="modern-kpi-total"
                className="font-display text-2xl font-bold oni-heading oni-kpi-value font-tabular tracking-tight mt-1"
              >
                {formatIntegerCount(summary.totals.totalInscrits)}
              </div>
            </div>
            <div
              className={`w-12 h-11 rounded-lg oni-kpi-icon flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-sky-500/15 text-sky-300'
                  : 'bg-indigo-50 text-[#000863]'
              }`}
              aria-hidden="true"
            >
              <CoupleSilhouetteIcon className="w-9 h-8" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-1.5 w-full bg-slate-200/70 oni-kpi-track rounded-full overflow-hidden flex">
              <div
                className="h-full"
                style={{
                  width: `${genderShares.femmePct}%`,
                  backgroundColor: isHeroFirstCard
                    ? '#FBBF24'
                    : chartColors.femme,
                }}
              />
              <div
                className="h-full"
                style={{
                  width: `${genderShares.hommePct}%`,
                  backgroundColor: isHeroFirstCard
                    ? '#60A5FA'
                    : chartColors.homme,
                }}
              />
            </div>
            {texts.overviewKpiTotal.subtitle ? (
              <div className="text-[11px] oni-muted oni-kpi-sub truncate">
                {texts.overviewKpiTotal.subtitle}
              </div>
            ) : (
              <div className="flex items-center justify-between text-[11px] oni-muted oni-kpi-sub font-tabular">
                <span className="inline-flex items-center gap-1">
                  <FemaleSilhouetteIcon
                    className="w-2.5 h-3.5"
                    style={{
                      color: isHeroFirstCard ? '#FCD34D' : chartColors.femme,
                    }}
                  />
                  {genderShares.femmePct}% Femmes
                </span>
                <span className="inline-flex items-center gap-1">
                  <MaleSilhouetteIcon
                    className="w-2.5 h-3.5"
                    style={{
                      color: isHeroFirstCard ? '#93C5FD' : chartColors.homme,
                    }}
                  />
                  {genderShares.hommePct}% Hommes
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Femmes Inscrites */}
        <div
          data-kpi-index="1"
          className="oni-kpi-card p-4 flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold oni-muted oni-kpi-label">
                  {texts.overviewKpiFemme.title}
                </span>
                <span
                  className="text-xs font-mono-num font-semibold"
                  style={{
                    color: isColorblock ? '#FFFFFF' : chartColors.femme,
                  }}
                >
                  {genderShares.femmePct}%
                </span>
              </div>
              <div
                data-testid="modern-kpi-femme"
                className="font-display text-2xl font-bold oni-heading oni-kpi-value font-tabular tracking-tight mt-1"
              >
                {formatIntegerCount(summary.totals.femme)}
              </div>
            </div>
            <div
              className={`w-11 h-11 rounded-lg oni-kpi-icon flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-cyan-500/15 text-cyan-300'
                  : 'bg-orange-50 text-[#F37321]'
              }`}
              aria-hidden="true"
            >
              <FemaleSilhouetteIcon className="w-6 h-8" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-1.5 w-full bg-slate-200/70 oni-kpi-track rounded-full overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${genderShares.femmePct}%`,
                  backgroundColor: isColorblock
                    ? '#FFFFFF'
                    : chartColors.femme,
                }}
              />
            </div>
            <div className="text-[11px] oni-muted oni-kpi-sub">
              {texts.overviewKpiFemme.subtitle || 'Citoyennes enregistrées au registre'}
            </div>
          </div>
        </div>

        {/* Hommes Inscrits */}
        <div
          data-kpi-index="2"
          className="oni-kpi-card p-4 flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold oni-muted oni-kpi-label">
                  {texts.overviewKpiHomme.title}
                </span>
                <span
                  className="text-xs font-mono-num font-semibold"
                  style={{
                    color: isColorblock ? '#FFFFFF' : chartColors.homme,
                  }}
                >
                  {genderShares.hommePct}%
                </span>
              </div>
              <div
                data-testid="modern-kpi-homme"
                className="font-display text-2xl font-bold oni-heading oni-kpi-value font-tabular tracking-tight mt-1"
              >
                {formatIntegerCount(summary.totals.homme)}
              </div>
            </div>
            <div
              className={`w-11 h-11 rounded-lg oni-kpi-icon flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-violet-500/15 text-violet-300'
                  : 'bg-blue-50 text-[#1E73E8]'
              }`}
              aria-hidden="true"
            >
              <MaleSilhouetteIcon className="w-6 h-8" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-1.5 w-full bg-slate-200/70 oni-kpi-track rounded-full overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${genderShares.hommePct}%`,
                  backgroundColor: isColorblock
                    ? '#FFFFFF'
                    : chartColors.homme,
                }}
              />
            </div>
            <div className="text-[11px] oni-muted oni-kpi-sub">
              {texts.overviewKpiHomme.subtitle || 'Citoyens enregistrés au registre'}
            </div>
          </div>
        </div>

        {/* Cartes Livrées */}
        <div
          data-kpi-index="3"
          className="oni-kpi-card p-4 flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold oni-muted oni-kpi-label">
                  {texts.overviewKpiLivres.title}
                </span>
                <span
                  className="text-xs font-mono-num font-semibold"
                  style={{
                    color: isColorblock
                      ? '#FFFFFF'
                      : isDark
                      ? '#34D399'
                      : '#15803D',
                  }}
                >
                  {summary.totals.pourcentageLivre.toFixed(1)}%
                </span>
              </div>
              <div
                data-testid="modern-kpi-livres"
                className="font-display text-2xl font-bold oni-heading oni-kpi-value font-tabular tracking-tight mt-1"
              >
                {formatIntegerCount(summary.totals.totalLivres)}
              </div>
            </div>
            <div
              className={`w-11 h-11 rounded-lg oni-kpi-icon flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-emerald-50 text-[#15803D]'
              }`}
              aria-hidden="true"
            >
              <IdCard className="w-6 h-6" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="h-1.5 w-full bg-slate-200/70 oni-kpi-track rounded-full overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${Math.min(100, summary.totals.pourcentageLivre)}%`,
                  backgroundColor: isColorblock
                    ? '#FFFFFF'
                    : chartColors.delivered,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] oni-muted oni-kpi-sub">
              <span className="font-tabular truncate">
                {texts.overviewKpiLivres.subtitle ||
                  `Reste : ${formatCompactValue(summary.totals.totalNonLivres)}`}
              </span>
              <button
                type="button"
                onClick={onNavigateLivraison}
                className={`font-semibold cursor-pointer whitespace-nowrap ${
                  isColorblock
                    ? 'text-white underline-offset-2 hover:underline'
                    : 'oni-heading hover:opacity-80'
                }`}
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
          className="lg:col-span-8 oni-card p-4 flex flex-col"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold oni-heading">
                  {isDeptSelected
                    ? `${texts.overviewHeroBar.title} · ${selectedDepts[0]}`
                    : texts.overviewHeroBar.title}
                </h2>
                {isDeptSelected && (
                  <button
                    type="button"
                    onClick={() => onToggleDept(selectedDepts[0])}
                    data-testid="hero-bar-back-btn"
                    className="px-2.5 py-0.5 rounded-md oni-surface-sub hover:opacity-85 text-[11px] font-semibold oni-heading transition-colors cursor-pointer whitespace-nowrap"
                  >
                    ← Tous les départements
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs oni-muted mt-0.5">
                <span>
                  {isDeptSelected
                    ? `Cliquez sur une barre pour filtrer · ${heroBarItems.length} commune(s)`
                    : `${texts.overviewHeroBar.subtitle} · ${heroBarItems.length} territoires`}
                </span>
                {barMode === 'gender' && (
                  <span className="inline-flex items-center gap-2.5 oni-heading font-medium">
                    <span className="inline-flex items-center gap-1">
                      <FemaleSilhouetteIcon
                        className="w-2.5 h-3.5"
                        style={{ color: chartColors.femme }}
                      />
                      Femmes
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MaleSilhouetteIcon
                        className="w-2.5 h-3.5"
                        style={{ color: chartColors.homme }}
                      />
                      Hommes
                    </span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 oni-surface-sub p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setBarMode('gender')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  barMode === 'gender'
                    ? 'oni-theme-primary-bg shadow-xs'
                    : 'oni-muted hover:opacity-80'
                }`}
              >
                Genre (F / H)
              </button>
              <button
                type="button"
                onClick={() => setBarMode('delivery')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  barMode === 'delivery'
                    ? 'oni-theme-primary-bg shadow-xs'
                    : 'oni-muted hover:opacity-80'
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
          className="lg:col-span-4 oni-card p-4 flex flex-col"
        >
          <div className="mb-1.5">
            <h2 className="font-display text-base font-bold oni-heading">
              {isDeptSelected
                ? `Communes · ${selectedDepts[0]}`
                : texts.overviewDonut.title}
            </h2>
            <p className="text-xs oni-muted">
              {texts.overviewDonut.subtitle}
            </p>
          </div>

          <div className="relative h-[168px] w-full shrink-0">
            {donutSlices.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs oni-muted">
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
                  <span className="text-[11px] font-semibold oni-muted">
                    {isDeptSelected ? selectedDepts[0] : 'National'}
                  </span>
                  <span className="font-display text-lg font-bold oni-heading font-tabular">
                    {formatCompactValue(summary.totals.totalInscrits)}
                  </span>
                </div>
              </>
            )}
          </div>

          <div
            data-testid="donut-legend-list"
            className="mt-2 pt-2 border-t flex-1 overflow-y-auto oni-scroll max-h-[212px] space-y-0.5 pr-1"
            style={{ borderColor: 'var(--oni-border)' }}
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
                      ? 'oni-table-row-active oni-heading font-semibold'
                      : 'oni-table-row'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: slice.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium oni-heading">
                      {slice.name}
                    </span>
                  </span>
                  <span className="font-mono-num text-[11px] oni-muted shrink-0">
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
          className="lg:col-span-5 oni-card p-4 flex flex-col"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h2 className="font-display text-base font-bold oni-heading">
                {texts.overviewMap.title}
              </h2>
              <p className="text-xs oni-muted">
                {visibleBureauCount > 0
                  ? `${texts.overviewMap.subtitle} · ${summary.geoPoints.length} commune(s) · ${visibleBureauCount} bureau(x)`
                  : `${texts.overviewMap.subtitle} · ${summary.geoPoints.length} points`}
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
          className="lg:col-span-7 oni-card p-4 flex flex-col"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-base font-bold oni-heading">
                {isDeptSelected
                  ? `Détail des Communes — ${selectedDepts[0]}`
                  : texts.overviewTable.title}
              </h2>
              <p className="text-xs oni-muted">
                {texts.overviewTable.subtitle}
              </p>
            </div>
          </div>

          <div className="overflow-auto oni-scroll max-h-[320px] oni-table-wrap">
            <table className="w-full text-left border-collapse">
              <thead className="oni-table-head sticky top-0 z-10 text-[11px] font-semibold">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">Territoire</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <FemaleSilhouetteIcon
                        className="w-2.5 h-3.5"
                        style={{ color: chartColors.femme }}
                      />
                      Femmes
                    </span>
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <MaleSilhouetteIcon
                        className="w-2.5 h-3.5"
                        style={{ color: chartColors.homme }}
                      />
                      Hommes
                    </span>
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1">
                      <CoupleSilhouetteIcon className="w-4 h-3.5 oni-heading" />
                      Total
                    </span>
                  </th>
                  <th className="py-2.5 px-3 w-[150px] whitespace-nowrap">
                    Taux Livraison
                  </th>
                </tr>
              </thead>
              <tbody className="oni-table-divide text-xs">
                {isDeptSelected
                  ? summary.communes.map((c) => {
                      const rate = computeDeliveryRate(c.totalInscrits, c.totalLivres);
                      const active = selectedCommunes.includes(c.name);
                      return (
                        <tr
                          key={c.id}
                          onClick={() => onToggleCommune(c.name)}
                          className={`cursor-pointer transition-colors oni-table-row ${
                            active ? 'oni-table-row-active' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 font-semibold oni-heading">
                            {c.name}
                          </td>
                          <td className="py-2.5 px-3 text-right font-tabular oni-muted">
                            {formatIntegerCount(c.femmeCount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-tabular oni-muted">
                            {formatIntegerCount(c.hommeCount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-tabular font-bold oni-heading">
                            {formatIntegerCount(c.totalInscrits)}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 bg-slate-200/60 rounded-full overflow-hidden">
                                <div
                                  className="h-full"
                                  style={{
                                    width: `${Math.min(100, rate)}%`,
                                    backgroundColor: chartColors.delivered,
                                  }}
                                />
                              </div>
                              <span className="font-mono-num text-[11px] oni-heading w-11 text-right">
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
                            className={`cursor-pointer transition-colors oni-table-row ${
                              active ? 'oni-table-row-active' : ''
                            }`}
                          >
                            <td className="py-2.5 px-3 font-semibold oni-heading flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: dept.colorDonut }}
                                aria-hidden="true"
                              />
                              <span>{dept.label}</span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-tabular oni-muted">
                              {formatIntegerCount(dept.femme)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-tabular oni-muted">
                              {formatIntegerCount(dept.homme)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-tabular font-bold oni-heading">
                              {formatIntegerCount(dept.totalInscrits)}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-1.5 bg-slate-200/60 rounded-full overflow-hidden">
                                  <div
                                    className="h-full"
                                    style={{
                                      width: `${Math.min(100, dept.pourcentageLivre)}%`,
                                      backgroundColor: chartColors.delivered,
                                    }}
                                  />
                                </div>
                                <span className="font-mono-num text-[11px] oni-heading w-11 text-right">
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
