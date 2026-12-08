import React, { useMemo } from 'react';
import { EChartBox } from '../EChartBox';
import { InteractiveGeoMap } from './InteractiveGeoMap';
import { buildOverviewGeoPoints } from '../../utils/mapViewport';
import {
  buildTreemapSeriesData,
  computeDeliveryRate,
  formatCompactK,
  formatCompactValue,
  formatIntegerCount,
  type BureauDto,
  type DashboardSummary,
} from '../../utils/oniMetrics';

interface ModernLivraisonViewProps {
  summary: DashboardSummary;
  bureaus?: BureauDto[];
  selectedDepts: string[];
  selectedCommunes: string[];
  onToggleDept: (code: string) => void;
  onToggleCommune: (name: string) => void;
}

export function ModernLivraisonView({
  summary,
  bureaus = [],
  selectedDepts,
  selectedCommunes,
  onToggleDept,
  onToggleCommune,
}: ModernLivraisonViewProps) {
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

  const treemapOption = useMemo(() => {
    const blocks = buildTreemapSeriesData(summary, selectedDepts);
    return {
      tooltip: {
        backgroundColor: '#060D42',
        borderColor: '#F37321',
        borderWidth: 1,
        textStyle: { color: '#FFFFFF', fontSize: 12 },
        formatter: (params: {
          data?: {
            name: string;
            value: number;
            totalInscrits?: number;
            totalLivres: number;
            pourcentageLivre: number;
          };
        }) => {
          const d = params.data;
          if (!d) return '';
          const inscrits = d.totalInscrits ?? d.value;
          return `<div style="font-weight:700">${d.name}</div>
            <div>Inscrits: <b>${formatIntegerCount(inscrits)}</b></div>
            <div>Livrés: <b>${formatIntegerCount(d.totalLivres)}</b> (${d.pourcentageLivre}%)</div>`;
        },
      },
      series: [
        {
          type: 'treemap',
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          itemStyle: {
            borderColor: '#FFFFFF',
            borderWidth: 2,
            borderRadius: 6,
          },
          label: {
            show: true,
            position: 'insideTopLeft',
            formatter: (params: { name: string; value: number }) =>
              `${params.name}\n\n${formatCompactValue(params.value)}`,
            color: '#FFFFFF',
            fontWeight: 700,
            fontSize: 11,
            lineHeight: 15,
            textShadowColor: 'rgba(0,0,0,0.28)',
            textShadowBlur: 2,
          },
          data: blocks.map((d) => ({
            name: d.name,
            kind: d.kind,
            code: d.code,
            value: d.value,
            totalInscrits: d.totalInscrits,
            totalLivres: d.totalLivres,
            pourcentageLivre: d.pourcentageLivre,
            itemStyle: { color: d.color },
          })),
        },
      ],
    };
  }, [summary, selectedDepts]);

  const stackedComparisonOption = useMemo(() => {
    const items = isDeptSelected
      ? summary.communes.slice(0, 8).map((c) => ({
          name: c.name,
          livres: c.totalLivres,
          nonLivres: Math.max(0, c.totalInscrits - c.totalLivres),
        }))
      : [...summary.departementBreakdowns]
          .filter((d) => d.code !== '(Blank)')
          .sort((a, b) => b.totalInscrits - a.totalInscrits || b.totalLivres - a.totalLivres)
          .slice(0, 8)
          .map((d) => ({
            name: d.label,
            livres: d.totalLivres,
            nonLivres: d.totalNonLivres,
          }));

    const reversed = [...items].reverse();

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#060D42',
        textStyle: { color: '#FFFFFF', fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 4,
        icon: 'circle',
        itemWidth: 9,
        itemHeight: 9,
        textStyle: { color: '#334155', fontSize: 11, fontWeight: 600 },
      },
      grid: {
        top: 32,
        left: 112,
        right: 16,
        bottom: 24,
      },
      xAxis: {
        type: 'value',
        splitNumber: 3,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { type: 'dashed', color: '#E2E8F0' } },
        axisLabel: {
          color: '#64748B',
          fontSize: 10,
          fontFamily: 'JetBrains Mono, monospace',
          formatter: (val: number) =>
            val >= 1_000_000
              ? `${Number((val / 1_000_000).toFixed(1))}M`
              : val >= 1000
              ? `${Number((val / 1000).toFixed(1))}K`
              : String(val),
        },
      },
      yAxis: {
        type: 'category',
        data: reversed.map((i) =>
          i.name.length > 14 ? `${i.name.slice(0, 12)}…` : i.name
        ),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#000863', fontSize: 11, fontWeight: 600 },
      },
      series: [
        {
          name: 'Cartes Livrées',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 16,
          itemStyle: { color: '#10B981' },
          data: reversed.map((i) => i.livres),
        },
        {
          name: 'En Attente',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 16,
          itemStyle: { color: '#F59E0B', borderRadius: [0, 4, 4, 0] },
          data: reversed.map((i) => i.nonLivres),
        },
      ],
    };
  }, [summary, isDeptSelected]);

  const handleTreemapClick = (params: unknown) => {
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

  return (
    <div className="space-y-5">
      {/* Row 1: 4 Delivery KPI Cards */}
      <section
        aria-label="Indicateurs de production et livraison"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Volume Total Inscrits</div>
          <div className="font-display text-2xl font-bold text-[#000863] font-tabular mt-2">
            {formatCompactK(summary.totals.totalInscrits)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-tabular">
            {formatIntegerCount(summary.totals.totalInscrits)} dossiers enregistrés
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">Cartes Livrées</div>
          <div className="font-display text-2xl font-bold text-[#15803D] font-tabular mt-2">
            {formatCompactK(summary.totals.totalLivres)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-tabular">
            {formatIntegerCount(summary.totals.totalLivres)} cartes remises
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-500">En Attente de Remise</div>
          <div className="font-display text-2xl font-bold text-[#D97706] font-tabular mt-2">
            {formatCompactK(summary.totals.totalNonLivres)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-tabular">
            {formatIntegerCount(summary.totals.totalNonLivres)} cartes en stock / transit
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold text-slate-500">Taux de Livraison</span>
            <span className="text-xs font-mono-num font-bold text-[#10B981]">
              Cible 95%
            </span>
          </div>
          <div className="font-display text-2xl font-bold text-[#000863] font-tabular mt-1">
            {summary.totals.pourcentageLivre.toFixed(2)} %
          </div>
          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden mt-2">
            <div
              className="h-full bg-[#10B981]"
              style={{ width: `${Math.min(100, summary.totals.pourcentageLivre)}%` }}
            />
          </div>
        </div>
      </section>

      {/* Row 2: Treemap + Stacked Delivery Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
          <div className="mb-3">
            <h2 className="font-display text-base font-bold text-[#000863]">
              Volumes Territoriaux (Treemap)
            </h2>
            <p className="text-xs text-slate-500">
              Proportion des inscriptions et clics interactifs par zone
            </p>
          </div>
          <div className="h-[290px] w-full">
            <EChartBox
              option={treemapOption}
              testId="modern-livraison-treemap"
              ariaLabel="Treemap des volumes de livraison"
              onChartClick={handleTreemapClick}
            />
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
          <div className="mb-3">
            <h2 className="font-display text-base font-bold text-[#000863]">
              Exécution Livrées vs En Attente
            </h2>
            <p className="text-xs text-slate-500">
              Top 8 zones selon le volume actif
            </p>
          </div>
          <div className="h-[290px] w-full">
            <EChartBox
              option={stackedComparisonOption}
              testId="modern-livraison-stacked"
              ariaLabel="Comparaison empilée livrées et en attente"
            />
          </div>
        </section>
      </div>

      {/* Row 3: Real Interactive World/Haiti Map + Backlog Breakdown Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
          <div className="mb-2">
            <h2 className="font-display text-base font-bold text-[#000863]">
              Carte Mondiale des Livraisons
            </h2>
            <p className="text-xs text-slate-500">
              {visibleBureauCount > 0
                ? `${summary.geoPoints.length} commune(s) · ${visibleBureauCount} bureau(x) ONI affichés`
                : `${summary.geoPoints.length} zones géographiques actives · Zoom et déplacement interactifs`}
            </p>
          </div>
          <InteractiveGeoMap
            points={overviewGeoPoints}
            selectedDepts={selectedDepts}
            selectedCommunes={selectedCommunes}
            defaultScope="world"
            autoScopeDomestic={true}
            testId="modern-livraison-geo-map"
            ariaLabel="Carte géographique interactive des livraisons"
            heightClass="h-[310px]"
            onPointClick={(pt) => onToggleCommune(pt.communeName ?? pt.name)}
          />
        </section>

        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
          <div className="mb-2">
            <h2 className="font-display text-base font-bold text-[#000863]">
              Suivi de Remise par Zone
            </h2>
            <p className="text-xs text-slate-500">
              Cartes remises et reliquat par territoire
            </p>
          </div>

          <div className="overflow-auto oni-scroll max-h-[310px] border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3">Zone</th>
                  <th className="py-2.5 px-3 text-right">Livrées</th>
                  <th className="py-2.5 px-3 text-right">Non Livrées</th>
                  <th className="py-2.5 px-3 text-right">Taux</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {isDeptSelected
                  ? summary.communes.map((c) => {
                      const nonLivres = Math.max(0, c.totalInscrits - c.totalLivres);
                      const rate = computeDeliveryRate(c.totalInscrits, c.totalLivres);
                      return (
                        <tr
                          key={c.id}
                          onClick={() => onToggleCommune(c.name)}
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="py-2.5 px-3 font-semibold text-[#000863]">
                            {c.name}
                          </td>
                          <td className="py-2.5 px-3 text-right font-tabular text-[#15803D] font-semibold">
                            {formatIntegerCount(c.totalLivres)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-tabular text-[#D97706]">
                            {formatIntegerCount(nonLivres)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#000863]">
                            {rate.toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })
                  : [...summary.departementBreakdowns]
                      .sort((a, b) => b.totalInscrits - a.totalInscrits || b.totalLivres - a.totalLivres)
                      .map((d) => (
                        <tr
                          key={d.code}
                          onClick={() => onToggleDept(d.code)}
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="py-2.5 px-3 font-semibold text-[#000863]">
                            {d.label}
                          </td>
                          <td className="py-2.5 px-3 text-right font-tabular text-[#15803D] font-semibold">
                            {formatIntegerCount(d.totalLivres)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-tabular text-[#D97706]">
                            {formatIntegerCount(d.totalNonLivres)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#000863]">
                            {d.pourcentageLivre.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
