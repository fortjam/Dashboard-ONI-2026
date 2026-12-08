import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Globe2,
  HardDrive,
  Layers,
  LocateFixed,
  MapPin,
  Wifi,
  WifiOff,
  ZoomIn,
} from 'lucide-react';
import {
  computeMapCameraPlan,
  DIASPORA_DEPTS,
  MAP_CONNECTIVITY_STORAGE_KEY,
  resolveInitialMapMode,
  type GeoMapPoint,
  type MapCameraPlan,
  type MapConnectivityMode,
} from '../../utils/mapViewport';
import {
  ONLINE_BASEMAPS,
  OnlineLeafletMap,
  type BasemapId,
} from './OnlineLeafletMap';
import { OfflineVectorMap } from './OfflineVectorMap';

export type { GeoMapPoint };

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

function readInitialConnectivityMode(): MapConnectivityMode {
  if (typeof window === 'undefined') return 'online';
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(MAP_CONNECTIVITY_STORAGE_KEY);
  } catch {
    saved = null;
  }
  const isBrowserOnline =
    typeof navigator !== 'undefined' ? navigator.onLine : true;
  return resolveInitialMapMode(saved, isBrowserOnline);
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
  const [connectivityMode, setConnectivityMode] = useState<MapConnectivityMode>(
    readInitialConnectivityMode
  );
  const [tileHasIssue, setTileHasIssue] = useState(false);
  const [manualScope, setManualScope] = useState<'world' | 'haiti' | null>(null);
  const [localFocusedId, setLocalFocusedId] = useState<string | null>(null);
  const [basemap, setBasemap] = useState<BasemapId>('street');
  const [resetSeq, setResetSeq] = useState(0);
  const [liveZoom, setLiveZoom] = useState<number>(
    defaultScope === 'haiti' ? 8 : 2
  );

  const autoSwitchedToOfflineRef = useRef(false);
  const onPointClickRef = useRef(onPointClick);
  const onFocusPointChangeRef = useRef(onFocusPointChange);

  useEffect(() => {
    onPointClickRef.current = onPointClick;
  }, [onPointClick]);

  useEffect(() => {
    onFocusPointChangeRef.current = onFocusPointChange;
  }, [onFocusPointChange]);

  useEffect(() => {
    const handleBrowserOffline = () => {
      setConnectivityMode((current) => {
        if (current === 'online') {
          autoSwitchedToOfflineRef.current = true;
          return 'offline';
        }
        return current;
      });
      setTileHasIssue(false);
    };

    const handleBrowserOnline = () => {
      if (autoSwitchedToOfflineRef.current) {
        autoSwitchedToOfflineRef.current = false;
        setConnectivityMode('online');
        setTileHasIssue(false);
      }
    };

    window.addEventListener('offline', handleBrowserOffline);
    window.addEventListener('online', handleBrowserOnline);
    return () => {
      window.removeEventListener('offline', handleBrowserOffline);
      window.removeEventListener('online', handleBrowserOnline);
    };
  }, []);

  const handleSelectConnectivityMode = useCallback(
    (nextMode: MapConnectivityMode) => {
      autoSwitchedToOfflineRef.current = false;
      setConnectivityMode(nextMode);
      setTileHasIssue(false);
      try {
        window.localStorage.setItem(MAP_CONNECTIVITY_STORAGE_KEY, nextMode);
      } catch {
        // Ignore storage quota / privacy mode restrictions
      }
    },
    []
  );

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
      {/* Scope, Online/Offline Switcher & Recenter Toolbar */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <div
            className="inline-flex items-center gap-0.5 bg-slate-100 border border-slate-200 rounded-lg p-0.5 shrink-0"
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
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                manualScope === 'world' ||
                (!hasTerritoryFilter && effectiveScope === 'world')
                  ? 'bg-[#000863] text-white shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-[#000863]'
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
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                manualScope === 'haiti' ||
                (!hasTerritoryFilter && effectiveScope === 'haiti')
                  ? 'bg-[#000863] text-white shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-[#000863]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Haïti
            </button>
          </div>

          {hasTerritoryFilter && manualScope === null && (
            <span
              data-testid={`${testId}-focus-badge`}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-[#000863] text-[11px] font-semibold min-w-0 max-w-[140px]"
              title={cameraPlan.focusLabel}
            >
              <ZoomIn className="w-3 h-3 text-[#F37321] shrink-0" aria-hidden="true" />
              <span className="truncate">{cameraPlan.focusLabel}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="inline-flex items-center gap-0.5 bg-slate-100 border border-slate-200 rounded-lg p-0.5 shrink-0"
            role="group"
            aria-label="Mode de carte"
          >
            <button
              type="button"
              data-testid={`${testId}-mode-online`}
              onClick={() => handleSelectConnectivityMode('online')}
              aria-pressed={connectivityMode === 'online'}
              title="Carte en ligne (OpenStreetMap / Esri)"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                connectivityMode === 'online'
                  ? 'bg-[#000863] text-white shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-[#000863]'
              }`}
            >
              <Wifi className="w-3 h-3 shrink-0" aria-hidden="true" />
              En ligne
            </button>
            <button
              type="button"
              data-testid={`${testId}-mode-offline`}
              onClick={() => handleSelectConnectivityMode('offline')}
              aria-pressed={connectivityMode === 'offline'}
              title="Carte vectorielle locale sans internet"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                connectivityMode === 'offline'
                  ? 'bg-[#000863] text-white shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-[#000863]'
              }`}
            >
              <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
              Hors ligne
            </button>
          </div>

          <button
            type="button"
            onClick={handleRecenter}
            aria-label="Recentrer la carte"
            title="Recentrer la carte"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#000863] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LocateFixed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Recentrer</span>
          </button>
        </div>
      </div>

      {/* Map Canvas */}
      <div
        data-testid={testId}
        data-map-engine={connectivityMode === 'online' ? 'leaflet-osm' : 'echarts-offline'}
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
        className="relative flex-1 min-h-[240px] w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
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
            onTileHealthChange={setTileHasIssue}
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

        {/* Top-left map canvas overlay */}
        {connectivityMode === 'online' ? (
          <div className="absolute top-2.5 left-2.5 z-[400] flex flex-wrap items-center gap-1.5 max-w-[calc(100%-20px)]">
            <div
              className="inline-flex items-center gap-0.5 rounded-lg bg-white/95 backdrop-blur-xs border border-slate-200 shadow-sm p-0.5"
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

            {tileHasIssue && (
              <button
                type="button"
                data-testid={`${testId}-tile-fallback`}
                onClick={() => handleSelectConnectivityMode('offline')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50/95 border border-amber-300 text-amber-900 shadow-sm text-[10px] font-semibold hover:bg-amber-100 transition-colors cursor-pointer"
              >
                <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" aria-hidden="true" />
                <span>Tuiles inaccessibles · Passer hors ligne</span>
              </button>
            )}
          </div>
        ) : (
          <div
            data-testid={`${testId}-offline-badge`}
            className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/95 backdrop-blur-xs border border-slate-200 shadow-sm text-[10px] font-semibold text-[#000863]"
          >
            <HardDrive className="w-3 h-3 text-[#F37321] shrink-0" aria-hidden="true" />
            <span>Carte locale · Hors ligne</span>
          </div>
        )}
      </div>

      {footerContent && (
        <div className="mt-2 px-1 text-[11px] font-medium text-slate-600">
          {footerContent}
        </div>
      )}
    </div>
  );
}
