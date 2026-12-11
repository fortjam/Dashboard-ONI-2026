import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe2,
  Layers,
  LocateFixed,
  MapPin,
  ZoomIn,
} from 'lucide-react';
import {
  computeMapCameraPlan,
  DIASPORA_DEPTS,
  resolveAutoMapMode,
  type GeoMapPoint,
  type MapCameraPlan,
} from '../../utils/mapViewport';
import {
  ONLINE_BASEMAPS,
  OnlineLeafletMap,
  type BasemapId,
} from './OnlineLeafletMap';
import { OfflineVectorMap } from './OfflineVectorMap';

export type { GeoMapPoint };

const CONNECTIVITY_PROBE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/2/1/1';
const LEGACY_MAP_STORAGE_KEY = 'oni_map_connectivity_mode';

interface InteractiveGeoMapProps {
  points: GeoMapPoint[];
  selectedDepts?: string[];
  selectedCommunes?: string[];
  focusedPointId?: string | null;
  defaultScope?: 'world' | 'haiti';
  autoScopeDomestic?: boolean;
  testId?: string;
  ariaLabel?: string;
  heightClass?: string;
  onPointClick?: (point: GeoMapPoint) => void;
  onFocusPointChange?: (pointId: string | null) => void;
  footerContent?: React.ReactNode;
}

export function InteractiveGeoMap({
  points,
  selectedDepts = [],
  selectedCommunes = [],
  focusedPointId = null,
  defaultScope = 'world',
  autoScopeDomestic = false,
  testId = 'interactive-geo-map',
  ariaLabel = 'Carte interactive géographique',
  heightClass = 'h-[320px]',
  onPointClick,
  onFocusPointChange,
  footerContent,
}: InteractiveGeoMapProps) {
  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [tilesReachable, setTilesReachable] = useState<boolean>(true);
  const [manualScope, setManualScope] = useState<'world' | 'haiti' | null>(null);
  const [localFocusedId, setLocalFocusedId] = useState<string | null>(null);
  const [basemap, setBasemap] = useState<BasemapId>('street');
  const [resetSeq, setResetSeq] = useState(0);
  const [liveZoom, setLiveZoom] = useState<number>(
    defaultScope === 'haiti' ? 8 : 2
  );

  const onPointClickRef = useRef(onPointClick);
  const onFocusPointChangeRef = useRef(onFocusPointChange);

  useEffect(() => {
    onPointClickRef.current = onPointClick;
  }, [onPointClick]);

  useEffect(() => {
    onFocusPointChangeRef.current = onFocusPointChange;
  }, [onFocusPointChange]);

  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_MAP_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    const handleBrowserOffline = () => {
      setIsBrowserOnline(false);
    };

    const handleBrowserOnline = () => {
      setIsBrowserOnline(true);
      setTilesReachable(true);
    };

    window.addEventListener('offline', handleBrowserOffline);
    window.addEventListener('online', handleBrowserOnline);
    return () => {
      window.removeEventListener('offline', handleBrowserOffline);
      window.removeEventListener('online', handleBrowserOnline);
    };
  }, []);

  // When navigator.onLine is true (e.g. local LAN without internet) and tiles failed,
  // periodically probe reachability so online tiles restore automatically as soon as internet returns.
  useEffect(() => {
    if (!isBrowserOnline || tilesReachable) return;

    let disposed = false;
    let probing = false;

    const probeConnectivity = async () => {
      if (disposed || probing) return;
      probing = true;
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 4000);
      try {
        await fetch(CONNECTIVITY_PROBE_URL, {
          mode: 'no-cors',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!disposed) {
          setTilesReachable(true);
        }
      } catch {
        // External tiles still unreachable; stay on local vector map
      } finally {
        window.clearTimeout(timeoutId);
        probing = false;
      }
    };

    const intervalId = window.setInterval(probeConnectivity, 15000);
    const handleFocus = () => {
      void probeConnectivity();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      disposed = true;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [isBrowserOnline, tilesReachable]);

  const connectivityMode = resolveAutoMapMode({
    isBrowserOnline,
    tilesReachable,
  });

  const handleTileHealthChange = useCallback((hasTileIssue: boolean) => {
    if (hasTileIssue) {
      setTilesReachable(false);
    }
  }, []);

  const selectionSignature = `${selectedDepts.join('|')}::${selectedCommunes.join('|')}`;
  useEffect(() => {
    setManualScope(null);
    setLocalFocusedId(null);
  }, [selectionSignature]);

  const activeFocusedId = focusedPointId ?? localFocusedId;

  const isDomesticSelection =
    autoScopeDomestic &&
    points.length > 0 &&
    points.every((p) => !DIASPORA_DEPTS.has(p.departementCode));

  const hasTerritoryFilter =
    selectedDepts.length > 0 ||
    selectedCommunes.length > 0 ||
    Boolean(activeFocusedId);

  const effectiveScope: 'world' | 'haiti' =
    manualScope ?? (isDomesticSelection ? 'haiti' : defaultScope);

  const scopedPoints = useMemo(() => {
    if (manualScope === 'haiti') {
      return points.filter((p) => !DIASPORA_DEPTS.has(p.departementCode));
    }
    return points;
  }, [points, manualScope]);

  const cameraPlan: MapCameraPlan = useMemo(
    () =>
      computeMapCameraPlan({
        points: scopedPoints,
        selectedDepts,
        selectedCommunes,
        focusedPointId: activeFocusedId,
        manualScope,
        defaultScope: isDomesticSelection ? 'haiti' : defaultScope,
      }),
    [
      scopedPoints,
      selectedDepts,
      selectedCommunes,
      activeFocusedId,
      manualScope,
      isDomesticSelection,
      defaultScope,
    ]
  );

  const bureauCount = useMemo(
    () => scopedPoints.filter((p) => p.kind === 'bureau').length,
    [scopedPoints]
  );

  const planSignature = useMemo(() => {
    const b = cameraPlan.bounds
      ? `${cameraPlan.bounds.south.toFixed(5)},${cameraPlan.bounds.west.toFixed(5)},${cameraPlan.bounds.north.toFixed(5)},${cameraPlan.bounds.east.toFixed(5)}`
      : '';
    return `${connectivityMode}|${cameraPlan.mode}|${cameraPlan.center.lat.toFixed(5)},${cameraPlan.center.lng.toFixed(5)}|${cameraPlan.zoom}|${cameraPlan.maxZoom ?? ''}|${b}|${resetSeq}`;
  }, [connectivityMode, cameraPlan, resetSeq]);

  const handleFocusPoint = useCallback((pointId: string | null) => {
    setManualScope(null);
    setLocalFocusedId(pointId);
    onFocusPointChangeRef.current?.(pointId);
  }, []);

  const handleFilterPoint = useCallback((point: GeoMapPoint) => {
    onPointClickRef.current?.(point);
  }, []);

  const handleRecenter = () => {
    setManualScope(null);
    if (!focusedPointId) {
      setLocalFocusedId(null);
    }
    setResetSeq((n) => n + 1);
  };

  return (
    <div className={`flex flex-col w-full ${heightClass}`}>
      {/* Scope & Recenter Toolbar */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div
            className="inline-flex items-center gap-1 oni-surface-sub rounded-lg p-0.5 shrink-0"
            role="group"
            aria-label="Portée géographique"
          >
            <button
              type="button"
              onClick={() => {
                setLocalFocusedId(null);
                onFocusPointChangeRef.current?.(null);
                setManualScope('world');
              }}
              aria-pressed={!hasTerritoryFilter && effectiveScope === 'world'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                manualScope === 'world' ||
                (!hasTerritoryFilter && effectiveScope === 'world')
                  ? 'oni-theme-primary-bg text-white shadow-xs'
                  : 'bg-transparent oni-muted hover:opacity-80'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Monde
            </button>
            <button
              type="button"
              onClick={() => {
                setLocalFocusedId(null);
                onFocusPointChangeRef.current?.(null);
                setManualScope('haiti');
              }}
              aria-pressed={!hasTerritoryFilter && effectiveScope === 'haiti'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                manualScope === 'haiti' ||
                (!hasTerritoryFilter && effectiveScope === 'haiti')
                  ? 'oni-theme-primary-bg text-white shadow-xs'
                  : 'bg-transparent oni-muted hover:opacity-80'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Haïti
            </button>
          </div>

          {hasTerritoryFilter && manualScope === null && (
            <span
              data-testid={`${testId}-focus-badge`}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md oni-surface-sub oni-heading text-[11px] font-semibold min-w-0 max-w-full"
              title={cameraPlan.focusLabel}
            >
              <ZoomIn className="w-3 h-3 text-[var(--oni-accent)] shrink-0" aria-hidden="true" />
              <span className="truncate">{cameraPlan.focusLabel}</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Recentrer la carte"
          title="Recentrer la carte"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg oni-card hover:opacity-85 oni-heading text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <LocateFixed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Recentrer
        </button>
      </div>

      {/* Map Canvas */}
      <div
        data-testid={testId}
        data-map-engine={
          connectivityMode === 'online' ? 'leaflet-osm' : 'echarts-offline'
        }
        data-connectivity-mode={connectivityMode}
        data-basemap={basemap}
        data-zoom-mode={cameraPlan.mode}
        data-zoom-level={String(cameraPlan.zoom)}
        data-map-zoom={String(liveZoom)}
        data-focus-label={cameraPlan.focusLabel}
        data-point-count={String(scopedPoints.length)}
        data-bureau-count={String(bureauCount)}
        role="region"
        aria-label={ariaLabel}
        className="relative flex-1 min-h-[240px] w-full rounded-lg overflow-hidden border"
        style={{
          borderColor: 'var(--oni-border)',
          backgroundColor: 'var(--oni-surface-alt)',
        }}
      >
        {connectivityMode === 'online' ? (
          <OnlineLeafletMap
            points={scopedPoints}
            basemap={basemap}
            defaultScope={defaultScope}
            activeFocusedId={activeFocusedId}
            cameraPlan={cameraPlan}
            planSignature={planSignature}
            hasFilterHandler={Boolean(onPointClick)}
            onSelectPoint={handleFocusPoint}
            onFilterPoint={handleFilterPoint}
            onZoomChange={setLiveZoom}
            onTileHealthChange={handleTileHealthChange}
          />
        ) : (
          <OfflineVectorMap
            points={scopedPoints}
            selectedDepts={selectedDepts}
            effectiveScope={effectiveScope}
            activeFocusedId={activeFocusedId}
            cameraPlan={cameraPlan}
            planSignature={planSignature}
            hasFilterHandler={Boolean(onPointClick)}
            onSelectPoint={handleFocusPoint}
            onFilterPoint={handleFilterPoint}
            onZoomChange={setLiveZoom}
          />
        )}

        {/* Basemap style selector shown only when online map is active */}
        {connectivityMode === 'online' && (
          <div
            className="absolute top-2.5 left-2.5 z-[400] inline-flex items-center gap-0.5 rounded-lg bg-white/95 backdrop-blur-xs border border-slate-200 shadow-sm p-0.5"
            role="group"
            aria-label="Fond de carte"
          >
            <Layers className="w-3 h-3 text-slate-400 mx-1 shrink-0" aria-hidden="true" />
            {(Object.keys(ONLINE_BASEMAPS) as BasemapId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setBasemap(id)}
                aria-pressed={basemap === id}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  basemap === id
                    ? 'bg-[#000863] text-white'
                    : 'text-slate-600 hover:text-[#000863] hover:bg-slate-100'
                }`}
              >
                {ONLINE_BASEMAPS[id].label}
              </button>
            ))}
          </div>
        )}
      </div>

      {footerContent && (
        <div className="mt-2 px-1 text-[11px] font-medium oni-muted">
          {footerContent}
        </div>
      )}
    </div>
  );
}
