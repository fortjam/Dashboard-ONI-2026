import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Minus, Plus, X } from 'lucide-react';
import worldGeoJson from '../../data/worldGeo.json';
import haitiGeoJson from '../../data/haitiGeo.json';
import haitiCommunesGeoJson from '../../data/haitiCommunesGeo.json';
import { formatIntegerCount } from '../../utils/oniMetrics';
import {
  computeOfflineGeoViewport,
  type GeoMapPoint,
  type MapCameraPlan,
} from '../../utils/mapViewport';
import { computePinScale, getGeoPointKey, sanitizeHexColor } from './OnlineLeafletMap';

interface GeoFeature {
  properties?: { name?: string };
  geometry?: {
    type?: string;
    coordinates?: unknown;
  };
}

interface DeptBoundaryRing {
  deptCode: string;
  coords: [number, number][];
}

const HAITI_DEPT_RINGS: DeptBoundaryRing[] = (() => {
  const rings: DeptBoundaryRing[] = [];
  const features = (haitiGeoJson as { features?: GeoFeature[] }).features ?? [];
  for (const feat of features) {
    const deptCode = feat.properties?.name ?? '';
    const geom = feat.geometry;
    if (!geom || !geom.coordinates) continue;
    if (geom.type === 'Polygon') {
      const poly = geom.coordinates as [number, number][][];
      for (const ring of poly) {
        if (ring.length >= 2) rings.push({ deptCode, coords: ring });
      }
    } else if (geom.type === 'MultiPolygon') {
      const multi = geom.coordinates as [number, number][][][];
      for (const poly of multi) {
        for (const ring of poly) {
          if (ring.length >= 2) rings.push({ deptCode, coords: ring });
        }
      }
    }
  }
  return rings;
})();

const HAITI_REFERENCE_CITIES: Array<{
  name: string;
  dept: string;
  coords: [number, number];
}> = [
  { name: 'Port-au-Prince', dept: 'OUEST', coords: [-72.3388, 18.5392] },
  { name: 'Cap-Haïtien', dept: 'NORD', coords: [-72.2014, 19.7578] },
  { name: 'Gonaïves', dept: 'ARTIBONITE', coords: [-72.6893, 19.4475] },
  { name: 'Les Cayes', dept: 'SUD', coords: [-73.7517, 18.1933] },
  { name: 'Jacmel', dept: 'SUD EST', coords: [-72.5347, 18.2343] },
  { name: 'Hinche', dept: 'CENTRE', coords: [-72.0167, 19.15] },
  { name: 'Jérémie', dept: 'GRAND ANSE', coords: [-74.1167, 18.65] },
  { name: 'Port-de-Paix', dept: 'NORD OUEST', coords: [-72.8333, 19.9333] },
  { name: 'Fort-Liberté', dept: 'NORD EST', coords: [-71.838, 19.6627] },
  { name: 'Miragoâne', dept: 'NIPPES', coords: [-73.0896, 18.4423] },
];

let offlineMapsRegistered = false;

function ensureOfflineMapsRegistered() {
  if (offlineMapsRegistered) return;
  if (!echarts.getMap('oni-world')) {
    echarts.registerMap(
      'oni-world',
      worldGeoJson as unknown as Parameters<typeof echarts.registerMap>[1]
    );
  }
  if (!echarts.getMap('oni-haiti')) {
    echarts.registerMap(
      'oni-haiti',
      haitiCommunesGeoJson as unknown as Parameters<typeof echarts.registerMap>[1]
    );
  }
  offlineMapsRegistered = true;
}

interface OfflineVectorMapProps {
  points: GeoMapPoint[];
  selectedDepts: string[];
  effectiveScope: 'world' | 'haiti';
  activeFocusedId: string | null;
  cameraPlan: MapCameraPlan;
  planSignature: string;
  hasFilterHandler: boolean;
  onSelectPoint: (pointKey: string | null) => void;
  onFilterPoint?: (point: GeoMapPoint) => void;
  onZoomChange: (zoom: number) => void;
}

export function OfflineVectorMap({
  points,
  selectedDepts,
  effectiveScope,
  activeFocusedId,
  cameraPlan,
  planSignature,
  hasFilterHandler,
  onSelectPoint,
  onFilterPoint,
  onZoomChange,
}: OfflineVectorMapProps) {
  ensureOfflineMapsRegistered();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const onSelectPointRef = useRef(onSelectPoint);
  const onZoomChangeRef = useRef(onZoomChange);

  useEffect(() => {
    onSelectPointRef.current = onSelectPoint;
  }, [onSelectPoint]);

  useEffect(() => {
    onZoomChangeRef.current = onZoomChange;
  }, [onZoomChange]);

  const baseViewport = useMemo(
    () =>
      computeOfflineGeoViewport(
        cameraPlan,
        effectiveScope,
        points,
        selectedDepts
      ),
    [cameraPlan, effectiveScope, points, selectedDepts]
  );

  const [manualZoom, setManualZoom] = useState<number | null>(null);

  useEffect(() => {
    setManualZoom(null);
  }, [planSignature]);

  const activeZoom = manualZoom ?? baseViewport.zoom;

  useEffect(() => {
    onZoomChangeRef.current(Math.round(activeZoom * 10) / 10);
  }, [activeZoom]);

  const focusedPoint = useMemo(() => {
    if (!activeFocusedId) return null;
    return (
      points.find((pt) => {
        const key = getGeoPointKey(pt);
        return key === activeFocusedId || key.endsWith(`:${activeFocusedId}`);
      }) ?? null
    );
  }, [points, activeFocusedId]);

  const option = useMemo<echarts.EChartsCoreOption>(() => {
    const isHaitiMap = baseViewport.mapName === 'oni-haiti';
    const selectedDeptSet = new Set(selectedDepts);

    const communeData = points
      .filter((p) => p.kind !== 'bureau')
      .map((p) => {
        const key = getGeoPointKey(p);
        const isSelected =
          activeFocusedId === key ||
          Boolean(activeFocusedId && key.endsWith(`:${activeFocusedId}`));
        const scale = computePinScale(p.value[2]);
        const symbolSize = Math.round(
          (isSelected ? Math.min(1.4, scale * 1.25) : scale) * 13
        );
        return {
          name: p.name,
          pointKey: key,
          pointRef: p,
          value: [p.value[0], p.value[1], p.value[2]],
          symbolSize,
          itemStyle: {
            color: sanitizeHexColor(p.color),
            borderColor: isSelected ? '#FFFFFF' : '#060D42',
            borderWidth: isSelected ? 2.5 : 1.5,
            shadowBlur: isSelected ? 8 : 2,
            shadowColor: 'rgba(0, 8, 99, 0.35)',
          },
        };
      });

    const bureauPoints = points.filter((p) => p.kind === 'bureau');
    const bureauData = bureauPoints.map((p) => {
      const key = getGeoPointKey(p);
      const isSelected =
        activeFocusedId === key ||
        Boolean(activeFocusedId && key.endsWith(`:${activeFocusedId}`));
      const color = isSelected ? '#000863' : sanitizeHexColor(p.color);
      return {
        name: p.name,
        pointKey: key,
        pointRef: p,
        value: [p.value[0], p.value[1], p.value[2]],
        symbolSize: isSelected ? 18 : 14,
        itemStyle: {
          color,
          borderColor: '#FFFFFF',
          borderWidth: 2,
          shadowBlur: 6,
          shadowColor: 'rgba(0, 8, 99, 0.35)',
        },
        label: {
          show: isSelected || bureauPoints.length <= 12,
          position: 'top',
          formatter: () => 'Bureau',
          backgroundColor: color,
          color: '#FFFFFF',
          fontSize: 9,
          fontWeight: 700,
          padding: [2, 5],
          borderRadius: 4,
        },
      };
    });

    const deptBoundaryLines = isHaitiMap
      ? HAITI_DEPT_RINGS.map((ring) => {
          const isHighlighted = selectedDeptSet.has(ring.deptCode);
          return {
            coords: ring.coords,
            lineStyle: {
              color: isHighlighted ? '#F37321' : '#334155',
              width: isHighlighted ? 2.6 : 1.35,
              opacity: isHighlighted ? 1 : 0.72,
            },
          };
        })
      : [];

    const cityLandmarks = isHaitiMap
      ? HAITI_REFERENCE_CITIES.map((city) => ({
          name: city.name,
          value: [city.coords[0], city.coords[1]],
          label: {
            show: true,
            position: 'right',
            distance: 4,
            formatter: city.name,
            color: '#1E293B',
            fontSize: 9.5,
            fontWeight: 600,
            textBorderColor: '#FFFFFF',
            textBorderWidth: 2.5,
          },
        }))
      : [];

    const series: unknown[] = [];

    if (isHaitiMap) {
      series.push(
        {
          name: 'Départements',
          type: 'lines',
          coordinateSystem: 'geo',
          polyline: true,
          silent: true,
          zlevel: 1,
          data: deptBoundaryLines,
        },
        {
          name: 'Villes repères',
          type: 'scatter',
          coordinateSystem: 'geo',
          symbol: 'rect',
          symbolSize: 4,
          silent: true,
          zlevel: 1,
          labelLayout: { hideOverlap: true },
          itemStyle: {
            color: '#0F172A',
            borderColor: '#FFFFFF',
            borderWidth: 1,
          },
          data: cityLandmarks,
        }
      );
    }

    series.push(
      {
        name: 'Communes',
        type: 'scatter',
        coordinateSystem: 'geo',
        symbol: 'circle',
        zlevel: 2,
        data: communeData,
      },
      {
        name: 'Bureaux ONI',
        type: 'scatter',
        coordinateSystem: 'geo',
        symbol: 'pin',
        zlevel: 3,
        data: bureauData,
      }
    );

    return {
      backgroundColor: '#CFE1F5',
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: '#060D42',
        borderColor: '#F37321',
        borderWidth: 1,
        textStyle: { color: '#FFFFFF', fontSize: 11 },
        formatter: (params: {
          data?: { pointRef?: GeoMapPoint };
          name?: string;
        }) => {
          const wrapper = document.createElement('div');
          const pt = params.data?.pointRef;
          if (!pt) {
            if (params.name) {
              wrapper.style.fontWeight = '700';
              wrapper.textContent = isHaitiMap
                ? `Commune : ${params.name}`
                : params.name;
            }
            return wrapper;
          }
          const isBureau = pt.kind === 'bureau';

          const titleEl = document.createElement('div');
          titleEl.style.fontWeight = '700';
          titleEl.textContent = pt.name;
          wrapper.appendChild(titleEl);

          const metaEl = document.createElement('div');
          metaEl.style.opacity = '0.85';
          metaEl.style.fontSize = '10px';
          metaEl.textContent = `${
            isBureau ? 'Bureau ONI' : 'Commune'
          } · ${pt.departementCode}`;
          wrapper.appendChild(metaEl);

          const metricEl = document.createElement('div');
          metricEl.style.marginTop = '3px';
          metricEl.append(`${isBureau ? 'Inscrits / jour' : 'Inscrits'}: `);
          const valEl = document.createElement('b');
          valEl.textContent = formatIntegerCount(pt.value[2]);
          metricEl.appendChild(valEl);
          wrapper.appendChild(metricEl);

          return wrapper;
        },
      },
      geo: {
        map: baseViewport.mapName,
        roam: true,
        center: baseViewport.center,
        zoom: activeZoom,
        scaleLimit: { min: 0.9, max: 18 },
        itemStyle: {
          areaColor: isHaitiMap ? '#F8FAFC' : '#F4F7FB',
          borderColor: isHaitiMap ? '#94A3B8' : '#94A3B8',
          borderWidth: isHaitiMap ? 0.8 : 0.6,
        },
        emphasis: {
          label: {
            show: isHaitiMap,
            color: '#000863',
            fontSize: 9.5,
            fontWeight: 700,
            textBorderColor: '#FFFFFF',
            textBorderWidth: 2,
          },
          itemStyle: {
            areaColor: '#DCEBFF',
          },
        },
      },
      series,
    };
  }, [points, activeFocusedId, baseViewport, activeZoom, selectedDepts]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const instance = echarts.init(el, undefined, { renderer: 'canvas' });
    chartRef.current = instance;

    const handleClick = (params: unknown) => {
      const p = params as { data?: { pointKey?: string } };
      if (p?.data?.pointKey) {
        onSelectPointRef.current(p.data.pointKey);
      }
    };

    const handleGeoRoam = () => {
      const opt = instance.getOption() as { geo?: Array<{ zoom?: number }> };
      const z = opt?.geo?.[0]?.zoom;
      if (typeof z === 'number' && Number.isFinite(z)) {
        onZoomChangeRef.current(Math.round(z * 10) / 10);
      }
    };

    instance.on('click', handleClick);
    instance.on('georoam', handleGeoRoam);

    let rafId: number | null = null;
    let lastWidth = el.clientWidth;
    let lastHeight = el.clientHeight;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const nextWidth = entry ? Math.round(entry.contentRect.width) : el.clientWidth;
      const nextHeight = entry ? Math.round(entry.contentRect.height) : el.clientHeight;
      if (nextWidth === lastWidth && nextHeight === lastHeight) return;
      lastWidth = nextWidth;
      lastHeight = nextHeight;

      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (!instance.isDisposed()) {
          instance.resize();
        }
      });
    });
    observer.observe(el);

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      observer.disconnect();
      instance.off('click', handleClick);
      instance.off('georoam', handleGeoRoam);
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.setOption(option, { notMerge: true, lazyUpdate: false });
    }
  }, [option]);

  const isBureau = focusedPoint?.kind === 'bureau';

  return (
    <div className="relative w-full h-full">
      <div
        ref={containerRef}
        className="w-full h-full"
        role="img"
        aria-label="Carte vectorielle locale hors ligne"
      />

      {/* Offline Zoom Controls */}
      <div className="absolute bottom-2.5 right-2.5 z-10 flex flex-col rounded-lg bg-white/95 border border-slate-200 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() =>
            setManualZoom((z) =>
              Math.min(18, Number(((z ?? activeZoom) * 1.4).toFixed(2)))
            )
          }
          aria-label="Zoomer sur la carte locale"
          title="Zoomer"
          className="p-1.5 text-[#000863] hover:bg-slate-100 border-b border-slate-200 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            setManualZoom((z) =>
              Math.max(0.9, Number(((z ?? activeZoom) / 1.4).toFixed(2)))
            )
          }
          aria-label="Dézoomer sur la carte locale"
          title="Dézoomer"
          className="p-1.5 text-[#000863] hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Offline Focus Card (mirrors online popup cleanly) */}
      {focusedPoint && (
        <div
          data-testid="offline-map-info-card"
          className="absolute bottom-2.5 left-2.5 z-10 w-[230px] max-w-[calc(100%-54px)] rounded-xl bg-white/95 backdrop-blur-xs border border-slate-200 shadow-lg p-2.5 text-xs text-[#000863] space-y-1.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                  isBureau
                    ? 'bg-[#000863] text-white'
                    : 'bg-orange-100 text-[#C2410C]'
                }`}
              >
                {isBureau ? 'Bureau ONI' : 'Commune'}
              </span>
              <span className="text-[10px] font-semibold text-slate-500 truncate">
                {focusedPoint.departementCode}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectPoint(null)}
              aria-label="Fermer la fiche"
              className="p-0.5 rounded text-slate-400 hover:text-[#000863] hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div>
            <div className="font-bold text-[12px] leading-tight text-[#000863]">
              {focusedPoint.name}
            </div>
            {isBureau && focusedPoint.communeName && (
              <div className="text-[10px] text-slate-600">
                Commune : {focusedPoint.communeName}
              </div>
            )}
          </div>

          <div className="pt-1 border-t border-slate-100 space-y-0.5 font-tabular text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">
                {isBureau ? 'Inscrits / jour :' : 'Inscrits :'}
              </span>
              <span className="font-bold">
                {formatIntegerCount(focusedPoint.value[2])}
              </span>
            </div>
            {typeof focusedPoint.totalLivres === 'number' && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">
                  {isBureau ? 'Livrées / jour :' : 'Livrées :'}
                </span>
                <span className="font-bold text-[#15803D]">
                  {typeof focusedPoint.pourcentageLivre === 'number'
                    ? `${formatIntegerCount(
                        focusedPoint.totalLivres
                      )} (${focusedPoint.pourcentageLivre.toFixed(1)}%)`
                    : formatIntegerCount(focusedPoint.totalLivres)}
                </span>
              </div>
            )}
          </div>

          {hasFilterHandler && onFilterPoint && (
            <button
              type="button"
              onClick={() => onFilterPoint(focusedPoint)}
              className="w-full py-1 px-2 rounded bg-[#000863] hover:bg-[#0a1875] text-white text-[10px] font-semibold transition-colors cursor-pointer"
            >
              {isBureau ? 'Voir commune' : 'Filtrer zone'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
