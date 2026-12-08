import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { Building2, Globe2, Layers, LocateFixed, MapPin, ZoomIn } from 'lucide-react';
import { formatIntegerCount } from '../../utils/oniMetrics';
import {
  computeMapCameraPlan,
  DIASPORA_DEPTS,
  HAITI_CENTER,
  WORLD_CENTER,
  type GeoMapPoint,
  type MapCameraPlan,
} from '../../utils/mapViewport';

export type { GeoMapPoint };

type BasemapId = 'street' | 'topo' | 'satellite';

const BASEMAPS: Record<
  BasemapId,
  { label: string; mapTypeId: 'roadmap' | 'terrain' | 'satellite' }
> = {
  street: {
    label: 'Plan',
    mapTypeId: 'roadmap',
  },
  topo: {
    label: 'Relief',
    mapTypeId: 'terrain',
  },
  satellite: {
    label: 'Satellite',
    mapTypeId: 'satellite',
  },
};

const HAS_MAPS_API_KEY = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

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

function getPointKey(point: GeoMapPoint): string {
  return point.id ?? `${point.kind ?? 'commune'}:${point.departementCode}:${point.name}`;
}

function computePinScale(count: number): number {
  if (count <= 0) return 0.9;
  return Math.max(0.75, Math.min(1.22, 0.72 + Math.sqrt(count / 250000) * 0.42));
}

function sanitizeColor(raw: string | undefined): string {
  if (raw && /^#[0-9a-fA-F]{3,8}$/.test(raw.trim())) {
    return raw.trim();
  }
  return '#1E73E8';
}

interface MapCameraControllerProps {
  cameraPlan: MapCameraPlan;
  planSignature: string;
  onZoomSync: (zoom: number) => void;
}

function MapCameraController({
  cameraPlan,
  planSignature,
  onZoomSync,
}: MapCameraControllerProps) {
  const map = useMap();
  const planRef = useRef(cameraPlan);
  const onZoomSyncRef = useRef(onZoomSync);

  useEffect(() => {
    planRef.current = cameraPlan;
  }, [cameraPlan]);

  useEffect(() => {
    onZoomSyncRef.current = onZoomSync;
  }, [onZoomSync]);

  useEffect(() => {
    if (!map) return;
    const plan = planRef.current;

    if (plan.mode === 'bounds' && plan.bounds) {
      const bounds = new google.maps.LatLngBounds(
        { lat: plan.bounds.south, lng: plan.bounds.west },
        { lat: plan.bounds.north, lng: plan.bounds.east }
      );
      const pad = plan.padding ?? 48;
      map.fitBounds(bounds, pad);

      const maxZ = plan.maxZoom ?? 12;
      const listener = google.maps.event.addListenerOnce(map, 'bounds_changed', () => {
        const currentZoom = map.getZoom();
        if (typeof currentZoom === 'number' && currentZoom > maxZ) {
          map.setZoom(maxZ);
        }
        const finalZoom = map.getZoom();
        if (typeof finalZoom === 'number') {
          onZoomSyncRef.current(finalZoom);
        }
      });

      return () => {
        google.maps.event.removeListener(listener);
      };
    }

    map.setCenter(plan.center);
    map.setZoom(plan.zoom);
    onZoomSyncRef.current(plan.zoom);
  }, [map, planSignature]);

  return null;
}

interface OniMapMarkerProps {
  point: GeoMapPoint;
  pointKey: string;
  isSelected: boolean;
  showInfoWindow: boolean;
  hasFilterHandler: boolean;
  onSelect: (pointKey: string) => void;
  onCloseInfo: () => void;
  onFilterPoint?: (point: GeoMapPoint) => void;
}

function OniMapMarker({
  point,
  pointKey,
  isSelected,
  showInfoWindow,
  hasFilterHandler,
  onSelect,
  onCloseInfo,
  onFilterPoint,
}: OniMapMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isBureau = point.kind === 'bureau';
  const safeColor = sanitizeColor(point.color);
  const scale = computePinScale(point.value[2]);
  const dotSize = Math.round((isSelected ? Math.min(1.36, scale * 1.2) : scale) * 18);
  const zIndex = isSelected
    ? 1400
    : isBureau
    ? 950
    : Math.round(point.value[2] / 1000);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: point.value[1], lng: point.value[0] }}
        zIndex={zIndex}
        anchorLeft="-50%"
        anchorTop={isBureau ? '-100%' : '-50%'}
        title={`${point.name}${point.communeName && isBureau ? ` — ${point.communeName}` : ''} (${point.departementCode})`}
        onClick={() => onSelect(pointKey)}
      >
        {isBureau ? (
          <div
            className={`flex flex-col items-center transition-transform cursor-pointer ${
              isSelected ? 'scale-110' : 'hover:scale-105'
            }`}
          >
            <div
              className="flex items-center gap-1 px-2 py-0.5 rounded-md border-2 border-white shadow-md text-white text-[10px] font-bold tracking-tight whitespace-nowrap"
              style={{ backgroundColor: isSelected ? '#000863' : safeColor }}
            >
              <Building2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Bureau</span>
            </div>
            <div
              className="w-2.5 h-2.5 rotate-45 -mt-1.5 border-r-2 border-b-2 border-white"
              style={{ backgroundColor: isSelected ? '#000863' : safeColor }}
            />
          </div>
        ) : (
          <div
            className="rounded-full shadow-md transition-transform cursor-pointer"
            style={{
              width: `${dotSize}px`,
              height: `${dotSize}px`,
              backgroundColor: safeColor,
              border: isSelected ? '3px solid #FFFFFF' : '2px solid #060D42',
              boxShadow: isSelected
                ? '0 0 0 3px rgba(0, 8, 99, 0.35), 0 4px 10px rgba(0, 0, 0, 0.25)'
                : undefined,
            }}
          />
        )}
      </AdvancedMarker>

      {showInfoWindow && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={245}
          pixelOffset={[0, isBureau ? -4 : -4]}
          onCloseClick={onCloseInfo}
          headerContent={
            <div className="flex items-center gap-1.5 pr-2">
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                  isBureau ? 'bg-[#000863] text-white' : 'bg-orange-100 text-[#C2410C]'
                }`}
              >
                {isBureau ? 'Bureau ONI' : 'Commune'}
              </span>
              <span className="text-[10px] font-semibold text-slate-500">
                {point.departementCode}
              </span>
            </div>
          }
        >
          <div className="text-xs text-[#000863] space-y-1.5 min-w-[185px] max-w-[225px] pb-0.5">
            <div>
              <div className="font-bold text-[13px] leading-tight text-[#000863]">
                {point.name}
              </div>
              {isBureau && point.communeName && (
                <div className="text-[10px] font-medium text-slate-600 mt-0.5">
                  Commune : {point.communeName}
                </div>
              )}
            </div>

            {point.subtitle && (
              <div className="text-[10px] text-slate-600 leading-snug line-clamp-2">
                {point.subtitle}
              </div>
            )}

            <div className="pt-1 border-t border-slate-100 space-y-0.5 font-tabular text-[11px]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">
                  {isBureau ? 'Inscrits / jour :' : 'Inscrits :'}
                </span>
                <span className="font-bold text-[#000863]">
                  {formatIntegerCount(point.value[2])}
                </span>
              </div>
              {typeof point.totalLivres === 'number' && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">
                    {isBureau ? 'Livrées / jour :' : 'Livrées :'}
                  </span>
                  <span className="font-bold text-[#15803D]">
                    {typeof point.pourcentageLivre === 'number'
                      ? `${formatIntegerCount(point.totalLivres)} (${point.pourcentageLivre.toFixed(1)}%)`
                      : formatIntegerCount(point.totalLivres)}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-1 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSelect(pointKey)}
                className="flex-1 inline-flex items-center justify-center gap-1 py-1 px-2 rounded border border-[#000863] text-[#000863] hover:bg-slate-50 text-[10px] font-semibold transition-colors cursor-pointer"
              >
                Zoomer
              </button>
              {hasFilterHandler && onFilterPoint && (
                <button
                  type="button"
                  onClick={() => onFilterPoint(point)}
                  className="flex-1 py-1 px-2 rounded bg-[#000863] hover:bg-[#0a1875] text-white text-[10px] font-semibold transition-colors cursor-pointer"
                >
                  {isBureau ? 'Voir commune' : 'Filtrer zone'}
                </button>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function InteractiveGeoMap({
  points,
  selectedDepts = [],
  selectedCommunes = [],
  focusedPointId = null,
  defaultScope = 'world',
  autoScopeDomestic = false,
  testId = 'interactive-geo-map',
  ariaLabel = 'Carte interactive Google Maps',
  heightClass = 'h-[320px]',
  onPointClick,
  onFocusPointChange,
  footerContent,
}: InteractiveGeoMapProps) {
  const apiStatus = useApiLoadingStatus();
  const [manualScope, setManualScope] = useState<'world' | 'haiti' | null>(null);
  const [localFocusedId, setLocalFocusedId] = useState<string | null>(null);
  const [basemap, setBasemap] = useState<BasemapId>('street');
  const [resetSeq, setResetSeq] = useState(0);
  const [liveZoom, setLiveZoom] = useState<number>(defaultScope === 'haiti' ? 8 : 2);

  const onPointClickRef = useRef(onPointClick);
  const onFocusPointChangeRef = useRef(onFocusPointChange);

  useEffect(() => {
    onPointClickRef.current = onPointClick;
  }, [onPointClick]);

  useEffect(() => {
    onFocusPointChangeRef.current = onFocusPointChange;
  }, [onFocusPointChange]);

  useEffect(() => {
    if (apiStatus === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }, [apiStatus]);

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
    selectedDepts.length > 0 || selectedCommunes.length > 0 || Boolean(activeFocusedId);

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
    return `${cameraPlan.mode}|${cameraPlan.center.lat.toFixed(5)},${cameraPlan.center.lng.toFixed(5)}|${cameraPlan.zoom}|${cameraPlan.maxZoom ?? ''}|${b}|${resetSeq}`;
  }, [cameraPlan, resetSeq]);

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

  const initialCenter = defaultScope === 'haiti' ? HAITI_CENTER : WORLD_CENTER;
  const initialZoom = defaultScope === 'haiti' ? 8 : 2;
  const mapLoadError =
    !HAS_MAPS_API_KEY ||
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <div className={`flex flex-col w-full ${heightClass}`}>
      {/* Scope & Recenter Toolbar placed cleanly above the map */}
      <div className="mb-2 flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="inline-flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setLocalFocusedId(null);
                onFocusPointChangeRef.current?.(null);
                setManualScope('world');
              }}
              aria-pressed={!hasTerritoryFilter && effectiveScope === 'world'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                manualScope === 'world' || (!hasTerritoryFilter && effectiveScope === 'world')
                  ? 'bg-[#000863] text-white shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-[#000863]'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5 shrink-0" />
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
                manualScope === 'haiti' || (!hasTerritoryFilter && effectiveScope === 'haiti')
                  ? 'bg-[#000863] text-white shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-[#000863]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              Haïti
            </button>
          </div>

          {hasTerritoryFilter && manualScope === null && (
            <span
              data-testid={`${testId}-focus-badge`}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-[#000863] text-[11px] font-semibold min-w-0 max-w-full"
              title={cameraPlan.focusLabel}
            >
              <ZoomIn className="w-3 h-3 text-[#F37321] shrink-0" aria-hidden="true" />
              <span className="truncate">{cameraPlan.focusLabel}</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Recentrer la carte"
          title="Recentrer la carte"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#000863] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <LocateFixed className="w-3.5 h-3.5 shrink-0" />
          Recentrer
        </button>
      </div>

      <div
        data-testid={testId}
        data-map-engine="google-maps"
        data-basemap={basemap}
        data-zoom-mode={cameraPlan.mode}
        data-zoom-level={String(cameraPlan.zoom)}
        data-google-zoom={String(liveZoom)}
        data-focus-label={cameraPlan.focusLabel}
        data-point-count={String(scopedPoints.length)}
        data-bureau-count={String(bureauCount)}
        role="region"
        aria-label={ariaLabel}
        className="relative flex-1 min-h-[240px] w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
      >
        {mapLoadError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-xs text-slate-600 bg-slate-50">
            <MapPin className="w-6 h-6 text-[#000863] mb-2 opacity-70" aria-hidden="true" />
            <p className="font-semibold text-[#000863]">
              Carte Google Maps indisponible
            </p>
            <p className="mt-1 text-[11px] text-slate-500 max-w-xs">
              {!HAS_MAPS_API_KEY
                ? 'Clé API Google Maps non configurée dans cet environnement.'
                : 'Impossible de charger la carte. Vérifiez votre connexion ou le quota Google Maps Platform.'}
            </p>
          </div>
        ) : (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            defaultCenter={initialCenter}
            defaultZoom={initialZoom}
            minZoom={2}
            maxZoom={19}
            mapTypeId={BASEMAPS[basemap].mapTypeId}
            gestureHandling="greedy"
            disableDefaultUI={true}
            zoomControl={true}
            style={{ width: '100%', height: '100%' }}
            onZoomChanged={(ev) => {
              const nextZoom = ev.map.getZoom();
              if (typeof nextZoom === 'number') {
                setLiveZoom(nextZoom);
              }
            }}
            onClick={() => {
              if (activeFocusedId) {
                handleFocusPoint(null);
              }
            }}
          >
            <MapCameraController
              cameraPlan={cameraPlan}
              planSignature={planSignature}
              onZoomSync={setLiveZoom}
            />

            {scopedPoints.map((pt) => {
              const key = getPointKey(pt);
              const isSelected =
                activeFocusedId === key ||
                Boolean(activeFocusedId && key.endsWith(`:${activeFocusedId}`));

              return (
                <OniMapMarker
                  key={key}
                  point={pt}
                  pointKey={key}
                  isSelected={isSelected}
                  showInfoWindow={isSelected}
                  hasFilterHandler={Boolean(onPointClick)}
                  onSelect={handleFocusPoint}
                  onCloseInfo={() => handleFocusPoint(null)}
                  onFilterPoint={handleFilterPoint}
                />
              );
            })}
          </GoogleMap>
        )}

        {/* Basemap layer selector overlay (top-left inside map canvas) */}
        <div
          className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-0.5 rounded-lg bg-white/95 backdrop-blur-xs border border-slate-200 shadow-sm p-0.5"
          role="group"
          aria-label="Fond de carte"
        >
          <Layers className="w-3 h-3 text-slate-400 mx-1 shrink-0" aria-hidden="true" />
          {(Object.keys(BASEMAPS) as BasemapId[]).map((id) => (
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
              {BASEMAPS[id].label}
            </button>
          ))}
        </div>
      </div>

      {footerContent && (
        <div className="mt-2 px-1 text-[11px] font-medium text-slate-600">
          {footerContent}
        </div>
      )}
    </div>
  );
}
