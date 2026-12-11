import React, { useMemo, useState } from 'react';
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
import {
  DEFAULT_SITE_DESIGN,
  getDashboardTemplateMeta,
  type DashboardTemplateMeta,
  type SiteDesignConfig,
} from '../../utils/siteConfig';
import { escapeHtml } from '../../utils/securityHeaders';

interface ModernLivraisonViewProps {
  summary: DashboardSummary;
  bureaus?: BureauDto[];
  templateMeta?: DashboardTemplateMeta;
  design?: SiteDesignConfig;
  selectedDepts: string[];
  selectedCommunes: string[];
  onToggleDept: (code: string) => void;
  onToggleCommune: (name: string) => void;
}

export function ModernLivraisonView({
  summary,
  bureaus = [],
  templateMeta = getDashboardTemplateMeta('oni-classic'),
  design = DEFAULT_SITE_DESIGN,
  selectedDepts,
  selectedCommunes,
  onToggleDept,
  onToggleCommune,
}: ModernLivraisonViewProps) {
  const texts = design.sectionTexts;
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

  const treemapOption = useMemo(() => {
    const blocks = buildTreemapSeriesData(summary, selectedDepts);
    return {
      tooltip: {
        backgroundColor: isDark ? '#0B152A' : '#060D42',
        borderColor: chartColors.femme,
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
          return `<div style="font-weight:700">${escapeHtml(d.name)}</div>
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
            borderColor: templateMeta.surfaceBg,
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
  }, [summary, selectedDepts, isDark, chartColors.femme, templateMeta.surfaceBg]);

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
    const axisText = isDark ? '#CBD5E1' : '#000863';
    const mutedAxisText = isDark ? '#94A3B8' : '#64748B';
    const splitLineColor = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: isDark ? '#0B152A' : '#060D42',
        textStyle: { color: '#FFFFFF', fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 4,
        icon: 'circle',
        itemWidth: 9,
        itemHeight: 9,
        textStyle: { color: axisText, fontSize: 11, fontWeight: 600 },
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
        splitLine: { lineStyle: { type: 'dashed', color: splitLineColor } },
        axisLabel: {
          color: mutedAxisText,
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
        axisLabel: { color: axisText, fontSize: 11, fontWeight: 600 },
      },
      series: [
        {
          name: 'Cartes Livrées',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 16,
          itemStyle: { color: chartColors.delivered },
          data: reversed.map((i) => i.livres),
        },
        {
          name: 'En Attente',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 16,
          itemStyle: { color: chartColors.pending, borderRadius: [0, 4, 4, 0] },
          data: reversed.map((i) => i.nonLivres),
        },
      ],
    };
  }, [summary, isDeptSelected, isDark, chartColors]);

  const [ageChartMode, setAgeChartMode] = useState<'pyramid' | 'grouped'>('pyramid');
  const [ageMetricFilter, setAgeMetricFilter] = useState<'both' | 'inscriptions' | 'livraisons'>('both');

  const ageSexRows = useMemo(() => summary.ageSexStats ?? [], [summary.ageSexStats]);

  const ageTotals = useMemo(() => {
    let femmeInscrits = 0;
    let hommeInscrits = 0;
    let femmeLivres = 0;
    let hommeLivres = 0;
    for (const r of ageSexRows) {
      femmeInscrits += r.femmeInscrits;
      hommeInscrits += r.hommeInscrits;
      femmeLivres += r.femmeLivres;
      hommeLivres += r.hommeLivres;
    }
    const totalInscrits = femmeInscrits + hommeInscrits;
    const totalLivres = femmeLivres + hommeLivres;
    return {
      femmeInscrits,
      hommeInscrits,
      totalInscrits,
      femmeLivres,
      hommeLivres,
      totalLivres,
      pourcentageLivre: computeDeliveryRate(totalInscrits, totalLivres),
    };
  }, [ageSexRows]);

  const agePalette = useMemo(() => {
    const parseHex = (hex: string): [number, number, number] | null => {
      const clean = hex.trim().replace('#', '');
      if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
      return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16),
      ];
    };
    const hexToRgba = (hex: string, alpha: number): string => {
      const rgb = parseHex(hex);
      if (!rgb) return hex;
      return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
    };
    const isCloseColor = (a: string, b: string): boolean => {
      const ra = parseHex(a);
      const rb = parseHex(b);
      if (!ra || !rb) return false;
      const dist = Math.hypot(ra[0] - rb[0], ra[1] - rb[1], ra[2] - rb[2]);
      return dist < 72;
    };

    const femmeColor = chartColors.femme;
    const hommeColor = chartColors.homme;
    const deliveredColor = chartColors.delivered;
    const femmeCloseToDelivered = isCloseColor(femmeColor, deliveredColor);
    const hommeCloseToDelivered = isCloseColor(hommeColor, deliveredColor);

    return {
      femmeBar: femmeCloseToDelivered ? hexToRgba(femmeColor, 0.30) : femmeColor,
      femmeBorder: femmeColor,
      femmeBorderWidth: femmeCloseToDelivered ? 1.5 : 0,
      femmeSoft: hexToRgba(femmeColor, isDark ? 0.24 : 0.16),

      hommeBar: hommeCloseToDelivered ? hexToRgba(hommeColor, 0.30) : hommeColor,
      hommeBorder: hommeColor,
      hommeBorderWidth: hommeCloseToDelivered ? 1.5 : 0,
      hommeSoft: hexToRgba(hommeColor, isDark ? 0.24 : 0.16),

      deliveredBar: deliveredColor,
      deliveredSoft: hexToRgba(deliveredColor, isDark ? 0.24 : 0.14),
      deliveredText: isDark ? deliveredColor : '#15803D',
    };
  }, [chartColors, isDark]);

  const ageSexChartOption = useMemo(() => {
    const axisText = templateMeta.textPrimary;
    const mutedAxisText = templateMeta.textMuted;
    const splitLineColor = isDark
      ? 'rgba(148, 163, 184, 0.16)'
      : 'rgba(148, 163, 184, 0.28)';
    const spineLineColor = isDark
      ? 'rgba(148, 163, 184, 0.30)'
      : 'rgba(15, 23, 42, 0.18)';
    const tooltipBg = isDark ? '#0B152A' : '#060D42';

    const formatAxisCompact = (val: number) => {
      const abs = Math.abs(val);
      if (abs >= 1_000_000) return `${Number((abs / 1_000_000).toFixed(1))}M`;
      if (abs >= 1_000) return `${Number((abs / 1_000).toFixed(0))}K`;
      return String(abs);
    };

    const buildAgeTooltipHtml = (row: (typeof ageSexRows)[number]) => {
      const fRate = computeDeliveryRate(row.femmeInscrits, row.femmeLivres);
      const hRate = computeDeliveryRate(row.hommeInscrits, row.hommeLivres);
      return `<div style="font-weight:700;margin-bottom:6px;font-size:12px">Tranche ${escapeHtml(row.ageGroup)} ans</div>
        <div style="margin-bottom:4px">
          <span style="color:${escapeHtml(chartColors.femme)};font-weight:700">Femmes</span> · Inscr. <b>${formatIntegerCount(row.femmeInscrits)}</b> · <span style="color:${escapeHtml(chartColors.delivered)};font-weight:700">Livr. ${formatIntegerCount(row.femmeLivres)}</span> (${fRate.toFixed(1)}%)
        </div>
        <div style="margin-bottom:4px">
          <span style="color:${escapeHtml(chartColors.homme)};font-weight:700">Hommes</span> · Inscr. <b>${formatIntegerCount(row.hommeInscrits)}</b> · <span style="color:${escapeHtml(chartColors.delivered)};font-weight:700">Livr. ${formatIntegerCount(row.hommeLivres)}</span> (${hRate.toFixed(1)}%)
        </div>
        <div style="margin-top:6px;border-top:1px solid rgba(255,255,255,0.16);padding-top:4px;font-size:11px">
          Total : <b>${formatIntegerCount(row.totalInscrits)}</b> inscr. · <span style="color:${escapeHtml(chartColors.delivered)};font-weight:700">${formatIntegerCount(row.totalLivres)} livr.</span> (${row.pourcentageLivre.toFixed(1)}%)
        </div>`;
    };

    if (ageChartMode === 'pyramid') {
      const ordered = [...ageSexRows];
      const categories = ordered.map((r) => r.ageGroup);

      const maxSide = ordered.reduce((mx, r) => {
        const fVal =
          ageMetricFilter === 'livraisons'
            ? r.femmeLivres
            : ageMetricFilter === 'inscriptions'
            ? r.femmeInscrits
            : Math.max(r.femmeInscrits, r.femmeLivres);
        const hVal =
          ageMetricFilter === 'livraisons'
            ? r.hommeLivres
            : ageMetricFilter === 'inscriptions'
            ? r.hommeInscrits
            : Math.max(r.hommeInscrits, r.hommeLivres);
        return Math.max(mx, fVal, hVal);
      }, 0);

      let step = 500;
      if (maxSide > 0) {
        const targetHalf = (maxSide * 1.16) / 2;
        const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1, targetHalf))));
        const norm = targetHalf / mag;
        const niceNorm =
          norm <= 1
            ? 1
            : norm <= 1.2
            ? 1.2
            : norm <= 1.5
            ? 1.5
            : norm <= 2
            ? 2
            : norm <= 2.5
            ? 2.5
            : norm <= 3
            ? 3
            : norm <= 5
            ? 5
            : norm <= 6
            ? 6
            : 10;
        step = niceNorm * mag;
      }
      const axisBound = step * 2;

      const series: Array<Record<string, unknown>> = [];

      if (ageMetricFilter === 'both') {
        series.push(
          {
            name: 'Femmes (Inscr.)',
            type: 'bar',
            xAxisIndex: 0,
            yAxisIndex: 0,
            barWidth: 10,
            barGap: '18%',
            itemStyle: {
              color: agePalette.femmeBar,
              borderColor: agePalette.femmeBorder,
              borderWidth: agePalette.femmeBorderWidth,
              borderRadius: [5, 0, 0, 5],
            },
            label: {
              show: true,
              position: 'left',
              distance: 5,
              color: mutedAxisText,
              fontSize: 9.5,
              fontWeight: 600,
              fontFamily: 'JetBrains Mono, monospace',
              formatter: (p: { value?: number }) =>
                p.value ? formatCompactValue(Number(p.value)) : '',
            },
            data: ordered.map((r) => r.femmeInscrits),
          },
          {
            name: 'Femmes (Livr.)',
            type: 'bar',
            xAxisIndex: 0,
            yAxisIndex: 0,
            barWidth: 10,
            barGap: '18%',
            itemStyle: {
              color: agePalette.deliveredBar,
              borderRadius: [5, 0, 0, 5],
            },
            label: {
              show: true,
              position: 'left',
              distance: 5,
              color: agePalette.deliveredText,
              fontSize: 9.5,
              fontWeight: 700,
              fontFamily: 'JetBrains Mono, monospace',
              formatter: (p: { value?: number }) =>
                p.value ? formatCompactValue(Number(p.value)) : '',
            },
            data: ordered.map((r) => r.femmeLivres),
          },
          {
            name: 'Hommes (Inscr.)',
            type: 'bar',
            xAxisIndex: 1,
            yAxisIndex: 1,
            barWidth: 10,
            barGap: '18%',
            itemStyle: {
              color: agePalette.hommeBar,
              borderColor: agePalette.hommeBorder,
              borderWidth: agePalette.hommeBorderWidth,
              borderRadius: [0, 5, 5, 0],
            },
            label: {
              show: true,
              position: 'right',
              distance: 5,
              color: mutedAxisText,
              fontSize: 9.5,
              fontWeight: 600,
              fontFamily: 'JetBrains Mono, monospace',
              formatter: (p: { value?: number }) =>
                p.value ? formatCompactValue(Number(p.value)) : '',
            },
            data: ordered.map((r) => r.hommeInscrits),
          },
          {
            name: 'Hommes (Livr.)',
            type: 'bar',
            xAxisIndex: 1,
            yAxisIndex: 1,
            barWidth: 10,
            barGap: '18%',
            itemStyle: {
              color: agePalette.deliveredBar,
              borderRadius: [0, 5, 5, 0],
            },
            label: {
              show: true,
              position: 'right',
              distance: 5,
              color: agePalette.deliveredText,
              fontSize: 9.5,
              fontWeight: 700,
              fontFamily: 'JetBrains Mono, monospace',
              formatter: (p: { value?: number }) =>
                p.value ? formatCompactValue(Number(p.value)) : '',
            },
            data: ordered.map((r) => r.hommeLivres),
          }
        );
      } else if (ageMetricFilter === 'inscriptions') {
        series.push(
          {
            name: 'Femmes (Inscr.)',
            type: 'bar',
            xAxisIndex: 0,
            yAxisIndex: 0,
            barWidth: 16,
            itemStyle: {
              color: chartColors.femme,
              borderRadius: [6, 0, 0, 6],
            },
            label: {
              show: true,
              position: 'left',
              distance: 6,
              color: axisText,
              fontSize: 10,
              fontWeight: 600,
              fontFamily: 'JetBrains Mono, monospace',
              formatter: (p: { value?: number }) =>
                p.value ? formatCompactValue(Number(p.value)) : '',
            },
            data: ordered.map((r) => r.femmeInscrits),
          },
          {
            name: 'Hommes (Inscr.)',
            type: 'bar',
            xAxisIndex: 1,
            yAxisIndex: 1,
            barWidth: 16,
            itemStyle: {
              color: chartColors.homme,
              borderRadius: [0, 6, 6, 0],
            },
            label: {
              show: true,
              position: 'right',
              distance: 6,
              color: axisText,
              fontSize: 10,
              fontWeight: 600,
              fontFamily: 'JetBrains Mono, monospace',
              formatter: (p: { value?: number }) =>
                p.value ? formatCompactValue(Number(p.value)) : '',
            },
            data: ordered.map((r) => r.hommeInscrits),
          }
        );
      } else {
        series.push(
          {
            name: 'Femmes (Livr.)',
            type: 'bar',
            xAxisIndex: 0,
            yAxisIndex: 0,
            barWidth: 16,
            itemStyle: {
              color: agePalette.deliveredBar,
              borderRadius: [6, 0, 0, 6],
            },
            label: {
              show: true,
              position: 'left',
              distance: 6,
              color: agePalette.deliveredText,
              fontSize: 10,
              fontWeight: 700,
              fontFamily: 'JetBrains Mono, monospace',
              formatter: (p: { value?: number }) =>
                p.value ? formatCompactValue(Number(p.value)) : '',
            },
            data: ordered.map((r) => r.femmeLivres),
          },
          {
            name: 'Hommes (Livr.)',
            type: 'bar',
            xAxisIndex: 1,
            yAxisIndex: 1,
            barWidth: 16,
            itemStyle: {
              color: agePalette.deliveredBar,
              borderRadius: [0, 6, 6, 0],
            },
            label: {
              show: true,
              position: 'right',
              distance: 6,
              color: agePalette.deliveredText,
              fontSize: 10,
              fontWeight: 700,
              fontFamily: 'JetBrains Mono, monospace',
              formatter: (p: { value?: number }) =>
                p.value ? formatCompactValue(Number(p.value)) : '',
            },
            data: ordered.map((r) => r.hommeLivres),
          }
        );
      }

      // Anchor series on center spine grid so axisPointer highlights full row across both wings
      series.push({
        type: 'bar',
        xAxisIndex: 2,
        yAxisIndex: 2,
        silent: true,
        barWidth: 1,
        itemStyle: { color: 'transparent' },
        data: ordered.map(() => 0),
      });

      return {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: tooltipBg,
          borderColor: chartColors.femme,
          borderWidth: 1,
          padding: [10, 12],
          textStyle: { color: '#FFFFFF', fontSize: 12 },
          formatter: (params: Array<{ dataIndex?: number }>) => {
            const idx = params?.[0]?.dataIndex ?? 0;
            const row = ordered[idx];
            return row ? buildAgeTooltipHtml(row) : '';
          },
        },
        axisPointer: {
          link: [{ yAxisIndex: 'all' }],
        },
        grid: [
          { left: 48, right: '56.5%', top: 8, bottom: 26 },
          { left: '56.5%', right: 48, top: 8, bottom: 26 },
          { left: '50%', width: 0, top: 8, bottom: 26 },
        ],
        xAxis: [
          {
            gridIndex: 0,
            type: 'value',
            inverse: true,
            min: 0,
            max: axisBound,
            interval: axisBound / 2,
            axisLine: { show: false },
            axisTick: { show: false },
            splitLine: { lineStyle: { type: 'dashed', color: splitLineColor } },
            axisLabel: {
              color: mutedAxisText,
              fontSize: 10,
              fontFamily: 'JetBrains Mono, monospace',
              formatter: formatAxisCompact,
            },
          },
          {
            gridIndex: 1,
            type: 'value',
            min: 0,
            max: axisBound,
            interval: axisBound / 2,
            axisLine: { show: false },
            axisTick: { show: false },
            splitLine: { lineStyle: { type: 'dashed', color: splitLineColor } },
            axisLabel: {
              color: mutedAxisText,
              fontSize: 10,
              fontFamily: 'JetBrains Mono, monospace',
              formatter: formatAxisCompact,
            },
          },
          {
            gridIndex: 2,
            type: 'value',
            show: false,
            min: 0,
            max: 1,
          },
        ],
        yAxis: [
          {
            gridIndex: 0,
            type: 'category',
            position: 'right',
            data: categories,
            axisLine: { lineStyle: { color: spineLineColor } },
            axisTick: { show: false },
            axisLabel: { show: false },
          },
          {
            gridIndex: 1,
            type: 'category',
            position: 'left',
            data: categories,
            axisLine: { lineStyle: { color: spineLineColor } },
            axisTick: { show: false },
            axisLabel: { show: false },
          },
          {
            gridIndex: 2,
            type: 'category',
            data: categories,
            axisLine: { show: false },
            axisTick: { show: false },
            axisLabel: {
              align: 'center',
              margin: 0,
              color: axisText,
              fontSize: 11,
              fontWeight: 700,
              fontFamily: 'JetBrains Mono, monospace',
            },
          },
        ],
        series,
      };
    }

    // Grouped vertical comparison mode using strictly site template colors
    const categories = ageSexRows.map((r) => r.ageGroup);
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: tooltipBg,
        borderColor: chartColors.femme,
        borderWidth: 1,
        padding: [10, 12],
        textStyle: { color: '#FFFFFF', fontSize: 12 },
        formatter: (params: Array<{ dataIndex?: number }>) => {
          const idx = params?.[0]?.dataIndex ?? 0;
          const row = ageSexRows[idx];
          return row ? buildAgeTooltipHtml(row) : '';
        },
      },
      legend: {
        top: 0,
        left: 'center',
        icon: 'roundRect',
        itemWidth: 10,
        itemHeight: 8,
        textStyle: { color: axisText, fontSize: 11, fontWeight: 600 },
      },
      grid: {
        top: 34,
        left: 50,
        right: 16,
        bottom: 28,
      },
      xAxis: {
        type: 'category',
        data: categories,
        axisLine: { lineStyle: { color: splitLineColor } },
        axisTick: { show: false },
        axisLabel: {
          color: axisText,
          fontSize: 11,
          fontWeight: 700,
          fontFamily: 'JetBrains Mono, monospace',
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
          fontSize: 10,
          fontFamily: 'JetBrains Mono, monospace',
          formatter: formatAxisCompact,
        },
      },
      series: [
        {
          name: 'Femmes (Inscr.)',
          type: 'bar',
          barMaxWidth: 14,
          itemStyle: {
            color: agePalette.femmeSoft,
            borderColor: chartColors.femme,
            borderWidth: 1.5,
            borderRadius: [4, 4, 0, 0],
          },
          data: ageSexRows.map((r) => r.femmeInscrits),
        },
        {
          name: 'Femmes (Livr.)',
          type: 'bar',
          barMaxWidth: 14,
          itemStyle: {
            color: chartColors.femme,
            borderRadius: [4, 4, 0, 0],
          },
          data: ageSexRows.map((r) => r.femmeLivres),
        },
        {
          name: 'Hommes (Inscr.)',
          type: 'bar',
          barMaxWidth: 14,
          itemStyle: {
            color: agePalette.hommeSoft,
            borderColor: chartColors.homme,
            borderWidth: 1.5,
            borderRadius: [4, 4, 0, 0],
          },
          data: ageSexRows.map((r) => r.hommeInscrits),
        },
        {
          name: 'Hommes (Livr.)',
          type: 'bar',
          barMaxWidth: 14,
          itemStyle: {
            color: chartColors.homme,
            borderRadius: [4, 4, 0, 0],
          },
          data: ageSexRows.map((r) => r.hommeLivres),
        },
      ],
    };
  }, [ageSexRows, ageChartMode, ageMetricFilter, isDark, chartColors, templateMeta, agePalette]);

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
        <div data-kpi-index="0" className="oni-kpi-card p-4">
          <div className="text-xs font-semibold oni-muted oni-kpi-label">
            {texts.livraisonKpiInscrits.title}
          </div>
          <div className="font-display text-2xl font-bold oni-heading oni-kpi-value font-tabular mt-2">
            {formatCompactK(summary.totals.totalInscrits)}
          </div>
          <div className="text-[11px] oni-muted oni-kpi-sub mt-1 font-tabular">
            {formatIntegerCount(summary.totals.totalInscrits)}{' '}
            {texts.livraisonKpiInscrits.subtitle || 'dossiers enregistrés'}
          </div>
        </div>

        <div data-kpi-index="1" className="oni-kpi-card p-4">
          <div className="text-xs font-semibold oni-muted oni-kpi-label">
            {texts.livraisonKpiLivres.title}
          </div>
          <div
            className="font-display text-2xl font-bold oni-kpi-value font-tabular mt-2"
            style={{
              color: isColorblock ? '#FFFFFF' : isDark ? '#34D399' : '#15803D',
            }}
          >
            {formatCompactK(summary.totals.totalLivres)}
          </div>
          <div className="text-[11px] oni-muted oni-kpi-sub mt-1 font-tabular">
            {formatIntegerCount(summary.totals.totalLivres)}{' '}
            {texts.livraisonKpiLivres.subtitle || 'cartes remises'}
          </div>
        </div>

        <div data-kpi-index="2" className="oni-kpi-card p-4">
          <div className="text-xs font-semibold oni-muted oni-kpi-label">
            {texts.livraisonKpiAttente.title}
          </div>
          <div
            className="font-display text-2xl font-bold oni-kpi-value font-tabular mt-2"
            style={{
              color: isColorblock ? '#FFFFFF' : isDark ? '#FBBF24' : '#D97706',
            }}
          >
            {formatCompactK(summary.totals.totalNonLivres)}
          </div>
          <div className="text-[11px] oni-muted oni-kpi-sub mt-1 font-tabular">
            {formatIntegerCount(summary.totals.totalNonLivres)}{' '}
            {texts.livraisonKpiAttente.subtitle || 'cartes en stock / transit'}
          </div>
        </div>

        <div
          data-kpi-index="3"
          className="oni-kpi-card p-4 flex flex-col justify-between"
        >
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold oni-muted oni-kpi-label">
              {texts.livraisonKpiTaux.title}
            </span>
            <span
              className="text-xs font-mono-num font-bold"
              style={{
                color: isColorblock ? '#FFFFFF' : chartColors.delivered,
              }}
            >
              {texts.livraisonKpiTaux.subtitle || 'Cible 95%'}
            </span>
          </div>
          <div className="font-display text-2xl font-bold oni-heading oni-kpi-value font-tabular mt-1">
            {summary.totals.pourcentageLivre.toFixed(2)} %
          </div>
          <div className="h-2 w-full bg-slate-200/70 oni-kpi-track rounded-full overflow-hidden mt-2">
            <div
              className="h-full"
              style={{
                width: `${Math.min(100, summary.totals.pourcentageLivre)}%`,
                backgroundColor: isColorblock ? '#FFFFFF' : chartColors.delivered,
              }}
            />
          </div>
        </div>
      </section>

      {/* Row 2: Treemap + Stacked Delivery Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section className="lg:col-span-7 oni-card p-4 flex flex-col">
          <div className="mb-3">
            <h2 className="font-display text-base font-bold oni-heading">
              {texts.livraisonTreemap.title}
            </h2>
            <p className="text-xs oni-muted">
              {texts.livraisonTreemap.subtitle}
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

        <section className="lg:col-span-5 oni-card p-4 flex flex-col">
          <div className="mb-3">
            <h2 className="font-display text-base font-bold oni-heading">
              {texts.livraisonStacked.title}
            </h2>
            <p className="text-xs oni-muted">
              {texts.livraisonStacked.subtitle}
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
        <section className="lg:col-span-6 oni-card p-4 flex flex-col">
          <div className="mb-2">
            <h2 className="font-display text-base font-bold oni-heading">
              {texts.livraisonMap.title}
            </h2>
            <p className="text-xs oni-muted">
              {visibleBureauCount > 0
                ? `${summary.geoPoints.length} commune(s) · ${visibleBureauCount} bureau(x) ONI · ${texts.livraisonMap.subtitle}`
                : `${summary.geoPoints.length} zones · ${texts.livraisonMap.subtitle}`}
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

        <section className="lg:col-span-6 oni-card p-4 flex flex-col">
          <div className="mb-2">
            <h2 className="font-display text-base font-bold oni-heading">
              {texts.livraisonZoneTable.title}
            </h2>
            <p className="text-xs oni-muted">
              {texts.livraisonZoneTable.subtitle}
            </p>
          </div>

          <div className="overflow-auto oni-scroll max-h-[310px] oni-table-wrap">
            <table className="w-full text-left border-collapse">
              <thead className="oni-table-head sticky top-0 z-10 text-[11px] font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Zone</th>
                  <th className="py-2.5 px-3 text-right">Livrées</th>
                  <th className="py-2.5 px-3 text-right">Non Livrées</th>
                  <th className="py-2.5 px-3 text-right">Taux</th>
                </tr>
              </thead>
              <tbody className="oni-table-divide text-xs">
                {isDeptSelected
                  ? summary.communes.map((c) => {
                      const nonLivres = Math.max(0, c.totalInscrits - c.totalLivres);
                      const rate = computeDeliveryRate(c.totalInscrits, c.totalLivres);
                      return (
                        <tr
                          key={c.id}
                          onClick={() => onToggleCommune(c.name)}
                          className="oni-table-row cursor-pointer"
                        >
                          <td className="py-2.5 px-3 font-semibold oni-heading">
                            {c.name}
                          </td>
                          <td
                            className="py-2.5 px-3 text-right font-tabular font-semibold"
                            style={{ color: isDark ? '#34D399' : '#15803D' }}
                          >
                            {formatIntegerCount(c.totalLivres)}
                          </td>
                          <td
                            className="py-2.5 px-3 text-right font-tabular"
                            style={{ color: isDark ? '#FBBF24' : '#D97706' }}
                          >
                            {formatIntegerCount(nonLivres)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num font-bold oni-heading">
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
                          className="oni-table-row cursor-pointer"
                        >
                          <td className="py-2.5 px-3 font-semibold oni-heading">
                            {d.label}
                          </td>
                          <td
                            className="py-2.5 px-3 text-right font-tabular font-semibold"
                            style={{ color: isDark ? '#34D399' : '#15803D' }}
                          >
                            {formatIntegerCount(d.totalLivres)}
                          </td>
                          <td
                            className="py-2.5 px-3 text-right font-tabular"
                            style={{ color: isDark ? '#FBBF24' : '#D97706' }}
                          >
                            {formatIntegerCount(d.totalNonLivres)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num font-bold oni-heading">
                            {d.pourcentageLivre.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Row 4: Demographic Breakdown by Age Bracket & Sex (Inscriptions + Deliveries) */}
      <div
        data-testid="age-sex-demographics-section"
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
      >
        <section className="lg:col-span-7 oni-card p-4 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
            <div>
              <h2 className="font-display text-base font-bold oni-heading">
                {texts.livraisonAgeChart.title}
              </h2>
              <p className="text-xs oni-muted">
                {ageChartMode === 'grouped' &&
                texts.livraisonAgeChart.subtitle ===
                  DEFAULT_SITE_DESIGN.sectionTexts.livraisonAgeChart.subtitle
                  ? 'Comparaison groupée Femmes & Hommes (Inscriptions vs Livraisons)'
                  : texts.livraisonAgeChart.subtitle}
                {(selectedDepts.length > 0 || selectedCommunes.length > 0) &&
                  ' (données nationales importées)'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div
                role="tablist"
                aria-label="Mode graphique tranche d'âge"
                className="inline-flex rounded-lg p-0.5 oni-surface-sub text-[11px] font-semibold"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={ageChartMode === 'pyramid'}
                  onClick={() => setAgeChartMode('pyramid')}
                  data-testid="age-chart-mode-pyramid"
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    ageChartMode === 'pyramid'
                      ? 'oni-theme-primary-bg'
                      : 'oni-muted hover:opacity-80'
                  }`}
                >
                  Pyramide F/H
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={ageChartMode === 'grouped'}
                  onClick={() => setAgeChartMode('grouped')}
                  data-testid="age-chart-mode-grouped"
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    ageChartMode === 'grouped'
                      ? 'oni-theme-primary-bg'
                      : 'oni-muted hover:opacity-80'
                  }`}
                >
                  Comparatif
                </button>
              </div>

              {ageChartMode === 'pyramid' && (
                <div
                  role="tablist"
                  aria-label="Série affichée sur la pyramide"
                  className="inline-flex rounded-lg p-0.5 oni-surface-sub text-[11px] font-semibold"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={ageMetricFilter === 'both'}
                    onClick={() => setAgeMetricFilter('both')}
                    className={`px-2 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      ageMetricFilter === 'both'
                        ? 'oni-theme-accent-bg'
                        : 'oni-muted hover:opacity-80'
                    }`}
                  >
                    Tous
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={ageMetricFilter === 'inscriptions'}
                    onClick={() => setAgeMetricFilter('inscriptions')}
                    className={`px-2 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      ageMetricFilter === 'inscriptions'
                        ? 'oni-theme-accent-bg'
                        : 'oni-muted hover:opacity-80'
                    }`}
                  >
                    Inscrits
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={ageMetricFilter === 'livraisons'}
                    onClick={() => setAgeMetricFilter('livraisons')}
                    className={`px-2 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      ageMetricFilter === 'livraisons'
                        ? 'oni-theme-accent-bg'
                        : 'oni-muted hover:opacity-80'
                    }`}
                  >
                    Livrés
                  </button>
                </div>
              )}
            </div>
          </div>

          {ageChartMode === 'pyramid' && ageSexRows.length > 0 && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-1 border-b text-[11px]"
              style={{ borderColor: 'var(--oni-border)' }}
            >
              <div className="flex items-center gap-1.5 font-tabular">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{
                    backgroundColor:
                      ageMetricFilter === 'livraisons'
                        ? agePalette.deliveredBar
                        : agePalette.femmeBar,
                    border:
                      ageMetricFilter !== 'livraisons' && agePalette.femmeBorderWidth
                        ? `1.5px solid ${agePalette.femmeBorder}`
                        : undefined,
                  }}
                  aria-hidden="true"
                />
                <span className="font-bold oni-heading">Femmes</span>
                <span className="oni-muted">·</span>
                <span className="font-semibold oni-heading">
                  {formatCompactValue(
                    ageMetricFilter === 'livraisons'
                      ? ageTotals.femmeLivres
                      : ageTotals.femmeInscrits
                  )}
                </span>
                <span className="oni-muted">
                  {ageMetricFilter === 'livraisons' ? 'livr.' : 'inscr.'}
                </span>
              </div>

              {ageMetricFilter === 'inscriptions' ? (
                <div className="flex items-center gap-1.5 font-tabular">
                  <span className="font-semibold oni-muted">Total inscrits</span>
                  <span className="oni-muted">·</span>
                  <span className="font-bold oni-heading">
                    {formatCompactValue(ageTotals.totalInscrits)}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 font-tabular">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: agePalette.deliveredBar }}
                    aria-hidden="true"
                  />
                  <span
                    className="font-semibold"
                    style={{ color: agePalette.deliveredText }}
                  >
                    Livrées
                  </span>
                  <span className="oni-muted">·</span>
                  <span className="font-bold oni-heading">
                    {formatCompactValue(ageTotals.totalLivres)}
                  </span>
                  <span className="oni-muted">
                    ({ageTotals.pourcentageLivre.toFixed(1)}%)
                  </span>
                </div>
              )}

              <div className="flex items-center gap-1.5 font-tabular">
                <span className="oni-muted">
                  {ageMetricFilter === 'livraisons' ? 'livr.' : 'inscr.'}
                </span>
                <span className="font-semibold oni-heading">
                  {formatCompactValue(
                    ageMetricFilter === 'livraisons'
                      ? ageTotals.hommeLivres
                      : ageTotals.hommeInscrits
                  )}
                </span>
                <span className="oni-muted">·</span>
                <span className="font-bold oni-heading">Hommes</span>
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{
                    backgroundColor:
                      ageMetricFilter === 'livraisons'
                        ? agePalette.deliveredBar
                        : agePalette.hommeBar,
                    border:
                      ageMetricFilter !== 'livraisons' && agePalette.hommeBorderWidth
                        ? `1.5px solid ${agePalette.hommeBorder}`
                        : undefined,
                  }}
                  aria-hidden="true"
                />
              </div>
            </div>
          )}

          {ageSexRows.length === 0 ? (
            <div className="h-[360px] flex flex-col items-center justify-center text-center px-4 oni-surface-sub rounded-lg">
              <p className="text-sm font-semibold oni-heading">
                Aucune donnée par tranche d&apos;âge et sexe
              </p>
              <p className="text-xs oni-muted mt-1">
                Importez vos fichiers Excel (trancher_age, sexe, quantite) dans Administration.
              </p>
            </div>
          ) : (
            <div className="h-[360px] w-full flex-1">
              <EChartBox
                option={ageSexChartOption}
                testId="modern-livraison-age-sex-chart"
                ariaLabel="Pyramide des inscriptions et livraisons par tranche d'âge et sexe"
              />
            </div>
          )}
        </section>

        <section className="lg:col-span-5 oni-card p-4 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-base font-bold oni-heading">
                {texts.livraisonAgeTable.title}
              </h2>
              <p className="text-xs oni-muted">
                {texts.livraisonAgeTable.subtitle}
              </p>
            </div>
            <div className="text-right text-[11px] font-tabular oni-muted shrink-0">
              <div>
                Inscr.{' '}
                <strong className="oni-heading">
                  {formatCompactValue(ageTotals.totalInscrits)}
                </strong>
              </div>
              <div>
                Livr.{' '}
                <strong style={{ color: agePalette.deliveredText }}>
                  {formatCompactValue(ageTotals.totalLivres)}
                </strong>
              </div>
            </div>
          </div>

          {ageSexRows.length === 0 ? (
            <div className="h-[360px] flex flex-col items-center justify-center text-center px-4 oni-surface-sub rounded-lg">
              <p className="text-xs oni-muted">
                En attente d&apos;import Excel depuis l&apos;espace Administration.
              </p>
            </div>
          ) : (
            <div className="overflow-auto oni-scroll max-h-[390px] oni-table-wrap flex-1">
              <table
                className="w-full text-left border-collapse"
                data-testid="age-sex-summary-table"
              >
                <thead className="oni-table-head sticky top-0 z-10 text-[11px] font-semibold">
                  <tr>
                    <th className="py-2 px-2.5">Âge</th>
                    <th className="py-2 px-2.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1.5">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: chartColors.femme }}
                          aria-hidden="true"
                        />
                        <span>Femmes (I / L)</span>
                      </span>
                    </th>
                    <th className="py-2 px-2.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1.5">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: chartColors.homme }}
                          aria-hidden="true"
                        />
                        <span>Hommes (I / L)</span>
                      </span>
                    </th>
                    <th className="py-2 px-2.5 text-right">Taux</th>
                  </tr>
                </thead>
                <tbody className="oni-table-divide text-xs leading-tight">
                  {ageSexRows.map((row) => (
                    <tr key={row.ageGroup} className="oni-table-row">
                      <td className="py-1.5 px-2.5 font-mono-num font-bold oni-heading whitespace-nowrap">
                        {row.ageGroup}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-tabular">
                        <div className="font-semibold oni-heading">
                          {formatIntegerCount(row.femmeInscrits)}
                        </div>
                        <div
                          className="text-[11px] font-medium"
                          style={{ color: agePalette.deliveredText }}
                        >
                          {formatIntegerCount(row.femmeLivres)} livr.
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-tabular">
                        <div className="font-semibold oni-heading">
                          {formatIntegerCount(row.hommeInscrits)}
                        </div>
                        <div
                          className="text-[11px] font-medium"
                          style={{ color: agePalette.deliveredText }}
                        >
                          {formatIntegerCount(row.hommeLivres)} livr.
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono-num">
                        <div className="font-bold oni-heading">
                          {row.pourcentageLivre.toFixed(1)}%
                        </div>
                        <div className="w-14 ml-auto h-1.5 rounded-full bg-slate-200/70 oni-kpi-track overflow-hidden mt-0.5">
                          <div
                            className="h-full"
                            style={{
                              width: `${Math.min(100, row.pourcentageLivre)}%`,
                              backgroundColor: agePalette.deliveredBar,
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="oni-table-head border-t text-xs font-bold leading-tight">
                  <tr>
                    <td className="py-2 px-2.5 oni-heading">Total</td>
                    <td className="py-2 px-2.5 text-right font-tabular">
                      <div className="oni-heading">
                        {formatIntegerCount(ageTotals.femmeInscrits)}
                      </div>
                      <div
                        className="text-[11px] font-semibold"
                        style={{ color: agePalette.deliveredText }}
                      >
                        {formatIntegerCount(ageTotals.femmeLivres)}
                      </div>
                    </td>
                    <td className="py-2 px-2.5 text-right font-tabular">
                      <div className="oni-heading">
                        {formatIntegerCount(ageTotals.hommeInscrits)}
                      </div>
                      <div
                        className="text-[11px] font-semibold"
                        style={{ color: agePalette.deliveredText }}
                      >
                        {formatIntegerCount(ageTotals.hommeLivres)}
                      </div>
                    </td>
                    <td
                      className="py-2 px-2.5 text-right font-mono-num"
                      style={{ color: agePalette.deliveredText }}
                    >
                      {ageTotals.pourcentageLivre.toFixed(1)}%
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
