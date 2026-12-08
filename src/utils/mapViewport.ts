import { canonicalizeCommune } from './oniImport';
import type { BureauDto, CommuneDto } from './oniMetrics';

export interface GeoMapPoint {
  id?: string;
  kind?: 'commune' | 'bureau';
  name: string;
  departementCode: string;
  communeName?: string;
  value: [number, number, number]; // [lng, lat, primaryCount]
  totalLivres?: number;
  pourcentageLivre?: number;
  subtitle?: string;
  color: string;
  statusLabel?: string;
}

export interface LatLngBoundsBox {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface MapCameraPlan {
  mode: 'world' | 'haiti' | 'bounds' | 'point';
  center: { lat: number; lng: number };
  zoom: number;
  maxZoom?: number;
  padding?: number;
  bounds?: LatLngBoundsBox;
  focusLabel: string;
}

export const DIASPORA_DEPTS = new Set(['CARAIBES', 'AMERIQUE', 'EUROPE', 'ASIE']);
export const HAITI_CENTER = { lat: 19.05, lng: -72.85 };
export const WORLD_CENTER = { lat: 22.0, lng: -38.0 };

export const BUREAU_STATUS_META: Record<
  string,
  { label: string; color: string; textClass: string }
> = {
  active: {
    label: 'Opérationnel',
    color: '#16A34A',
    textClass: 'text-[#15803D]',
  },
  high_load: {
    label: 'Forte affluence',
    color: '#F37321',
    textClass: 'text-[#C2410C]',
  },
  maintenance: {
    label: 'Maintenance',
    color: '#DC2626',
    textClass: 'text-[#B91C1C]',
  },
};

export function bureauToGeoPoint(b: BureauDto): GeoMapPoint {
  const meta = BUREAU_STATUS_META[b.status] ?? BUREAU_STATUS_META.active;
  const contactInfo = [b.operatingHours, b.contactPerson, b.phone]
    .filter(Boolean)
    .join(' · ');
  return {
    id: `bureau:${b.code}`,
    kind: 'bureau',
    name: b.name,
    departementCode: b.departementCode,
    communeName: b.communeName,
    value: [b.longitude, b.latitude, b.todayInscriptions],
    totalLivres: b.todayDeliveries,
    subtitle: contactInfo
      ? `${b.address} · ${contactInfo} · ${meta.label}`
      : `${b.address} · ${meta.label} (${b.stationsCount} postes)`,
    color: meta.color,
    statusLabel: meta.label,
  };
}

export function communeToFallbackGeoPoint(c: CommuneDto): GeoMapPoint {
  return {
    id: `commune:${c.departementCode}:${c.name}`,
    kind: 'commune',
    name: c.name,
    departementCode: c.departementCode,
    communeName: c.name,
    value: [c.longitude, c.latitude, c.totalInscrits],
    totalLivres: c.totalLivres,
    color: '#1E73E8',
    subtitle: `Commune (${c.departementCode})`,
  };
}

export function buildOverviewGeoPoints(
  summaryGeoPoints: GeoMapPoint[],
  bureaus: BureauDto[] = [],
  selectedDepts: string[] = [],
  selectedCommunes: string[] = []
): GeoMapPoint[] {
  const communePoints: GeoMapPoint[] = summaryGeoPoints.map((pt) => ({
    ...pt,
    id: pt.id ?? `commune:${pt.departementCode}:${pt.name}`,
    kind: pt.kind ?? 'commune',
    communeName: pt.communeName ?? pt.name,
  }));

  if (bureaus.length === 0) {
    return communePoints;
  }

  const hasSelection = selectedDepts.length > 0 || selectedCommunes.length > 0;
  if (!hasSelection) {
    return communePoints;
  }

  const deptSet = new Set(selectedDepts.map((d) => d.trim()).filter(Boolean));
  const communeSet = new Set(
    selectedCommunes.map((c) => canonicalizeCommune(c)).filter(Boolean)
  );

  const matchingBureaus = bureaus
    .filter((b) => {
      if (!Number.isFinite(b.latitude) || !Number.isFinite(b.longitude)) return false;
      if (deptSet.size > 0 && !deptSet.has(b.departementCode)) return false;
      if (communeSet.size > 0 && !communeSet.has(canonicalizeCommune(b.communeName))) {
        return false;
      }
      return true;
    })
    .map(bureauToGeoPoint);

  return [...communePoints, ...matchingBureaus];
}

function isValidPoint(pt: GeoMapPoint): boolean {
  const [lng, lat] = pt.value;
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function buildBoundsFromPoints(pts: GeoMapPoint[]): LatLngBoundsBox {
  let north = -90;
  let south = 90;
  let east = -180;
  let west = 180;

  for (const pt of pts) {
    const [lng, lat] = pt.value;
    if (lat > north) north = lat;
    if (lat < south) south = lat;
    if (lng > east) east = lng;
    if (lng < west) west = lng;
  }

  return { north, south, east, west };
}

export function computeMapCameraPlan({
  points,
  selectedDepts = [],
  selectedCommunes = [],
  focusedPointId = null,
  manualScope = null,
  defaultScope = 'world',
}: {
  points: GeoMapPoint[];
  selectedDepts?: string[];
  selectedCommunes?: string[];
  focusedPointId?: string | null;
  manualScope?: 'world' | 'haiti' | null;
  defaultScope?: 'world' | 'haiti';
}): MapCameraPlan {
  const validPoints = points.filter(isValidPoint);

  // 1. Explicit focus on a specific bureau or marker
  if (focusedPointId) {
    const target = validPoints.find(
      (p) => (p.id ?? p.name) === focusedPointId || p.name === focusedPointId
    );
    if (target) {
      return {
        mode: 'point',
        center: { lat: target.value[1], lng: target.value[0] },
        zoom: target.kind === 'bureau' ? 15 : 13,
        focusLabel: target.name,
      };
    }
  }

  // 2. Active commune filter: zoom tightly on the commune AND any bureau(x) inside it
  if (selectedCommunes.length > 0 && manualScope === null) {
    const communeSet = new Set(
      selectedCommunes.map((c) => canonicalizeCommune(c)).filter(Boolean)
    );
    const matching = validPoints.filter((p) =>
      communeSet.has(canonicalizeCommune(p.communeName ?? p.name))
    );
    const targetPoints = matching.length > 0 ? matching : validPoints;

    if (targetPoints.length === 1) {
      return {
        mode: 'point',
        center: { lat: targetPoints[0].value[1], lng: targetPoints[0].value[0] },
        zoom: targetPoints[0].kind === 'bureau' ? 14 : 13,
        focusLabel: selectedCommunes.join(', '),
      };
    }

    if (targetPoints.length > 1) {
      const bounds = buildBoundsFromPoints(targetPoints);
      const latSpan = bounds.north - bounds.south;
      const lngSpan = bounds.east - bounds.west;
      const center = {
        lat: (bounds.north + bounds.south) / 2,
        lng: (bounds.east + bounds.west) / 2,
      };

      if (latSpan < 0.012 && lngSpan < 0.012) {
        return {
          mode: 'point',
          center,
          zoom: 14,
          focusLabel: selectedCommunes.join(', '),
        };
      }

      return {
        mode: 'bounds',
        center,
        zoom: 13,
        maxZoom: 14,
        padding: 52,
        bounds,
        focusLabel: selectedCommunes.join(', '),
      };
    }
  }

  // 3. Active department filter: zoom onto all communes + bureaus in that department (domestic or diaspora)
  if (selectedDepts.length > 0 && manualScope === null) {
    const deptSet = new Set(selectedDepts.map((d) => d.trim()).filter(Boolean));
    const matching = validPoints.filter((p) => deptSet.has(p.departementCode));
    const targetPoints = matching.length > 0 ? matching : validPoints;

    if (targetPoints.length === 1) {
      return {
        mode: 'point',
        center: { lat: targetPoints[0].value[1], lng: targetPoints[0].value[0] },
        zoom: targetPoints[0].kind === 'bureau' ? 11 : 10,
        focusLabel: selectedDepts.join(', '),
      };
    }

    if (targetPoints.length > 1) {
      const bounds = buildBoundsFromPoints(targetPoints);
      const latSpan = bounds.north - bounds.south;
      const lngSpan = bounds.east - bounds.west;
      const center = {
        lat: (bounds.north + bounds.south) / 2,
        lng: (bounds.east + bounds.west) / 2,
      };

      if (latSpan < 0.015 && lngSpan < 0.015) {
        return {
          mode: 'point',
          center,
          zoom: 11,
          focusLabel: selectedDepts.join(', '),
        };
      }

      return {
        mode: 'bounds',
        center,
        zoom: 9,
        maxZoom: 12,
        padding: 44,
        bounds,
        focusLabel: selectedDepts.join(', '),
      };
    }
  }

  // 4. Overview scope
  const scope = manualScope ?? defaultScope;
  if (scope === 'haiti') {
    return {
      mode: 'haiti',
      center: HAITI_CENTER,
      zoom: 8,
      focusLabel: 'Haïti',
    };
  }

  return {
    mode: 'world',
    center: WORLD_CENTER,
    zoom: 2,
    focusLabel: 'Monde',
  };
}

export type MapConnectivityMode = 'online' | 'offline';
export const MAP_CONNECTIVITY_STORAGE_KEY = 'oni_map_connectivity_mode';

export function resolveInitialMapMode(
  savedMode: string | null | undefined,
  isBrowserOnline: boolean
): MapConnectivityMode {
  if (savedMode === 'offline') return 'offline';
  if (savedMode === 'online') return isBrowserOnline ? 'online' : 'offline';
  return isBrowserOnline ? 'online' : 'offline';
}

export interface OfflineGeoViewport {
  mapName: 'oni-world' | 'oni-haiti';
  center: [number, number];
  zoom: number;
}

export function isPointInHaitiBounds(lat: number, lng: number): boolean {
  return lat >= 17.9 && lat <= 20.2 && lng >= -74.6 && lng <= -71.5;
}

export function computeOfflineGeoViewport(
  cameraPlan: MapCameraPlan,
  effectiveScope: 'world' | 'haiti',
  points: GeoMapPoint[],
  selectedDepts: string[] = []
): OfflineGeoViewport {
  const hasDiasporaSelection = selectedDepts.some((d) => DIASPORA_DEPTS.has(d));
  const hasDomesticDeptSelection = selectedDepts.some((d) => !DIASPORA_DEPTS.has(d));
  const onlyDomesticPoints =
    points.length > 0 && points.every((p) => !DIASPORA_DEPTS.has(p.departementCode));
  const focusInsideHaiti =
    (cameraPlan.mode === 'point' || cameraPlan.mode === 'bounds') &&
    isPointInHaitiBounds(cameraPlan.center.lat, cameraPlan.center.lng);

  const useHaitiMap =
    cameraPlan.mode === 'haiti' ||
    focusInsideHaiti ||
    (!hasDiasporaSelection &&
      (effectiveScope === 'haiti' || onlyDomesticPoints || hasDomesticDeptSelection));

  const mapName: 'oni-world' | 'oni-haiti' = useHaitiMap ? 'oni-haiti' : 'oni-world';

  if (cameraPlan.mode === 'world') {
    return {
      mapName: 'oni-world',
      center: [-30, 20],
      zoom: 1.2,
    };
  }

  if (cameraPlan.mode === 'haiti') {
    return {
      mapName: 'oni-haiti',
      center: [HAITI_CENTER.lng, HAITI_CENTER.lat],
      zoom: 1.08,
    };
  }

  if (cameraPlan.mode === 'bounds' && cameraPlan.bounds) {
    const lngSpan = Math.max(0.08, cameraPlan.bounds.east - cameraPlan.bounds.west);
    const latSpan = Math.max(0.08, cameraPlan.bounds.north - cameraPlan.bounds.south);
    if (mapName === 'oni-haiti') {
      const zoom = Math.max(1.15, Math.min(5.5, Math.min(2.9 / lngSpan, 2.1 / latSpan) * 0.85));
      return {
        mapName,
        center: [cameraPlan.center.lng, cameraPlan.center.lat],
        zoom: Number(zoom.toFixed(2)),
      };
    }
    const zoom = Math.max(1.3, Math.min(12, Math.min(180 / lngSpan, 95 / latSpan) * 0.6));
    return {
      mapName,
      center: [cameraPlan.center.lng, cameraPlan.center.lat],
      zoom: Number(zoom.toFixed(2)),
    };
  }

  // point mode
  if (mapName === 'oni-haiti') {
    return {
      mapName,
      center: [cameraPlan.center.lng, cameraPlan.center.lat],
      zoom: cameraPlan.zoom >= 14 ? 4.8 : 3.0,
    };
  }

  return {
    mapName,
    center: [cameraPlan.center.lng, cameraPlan.center.lat],
    zoom: cameraPlan.zoom >= 14 ? 12 : 5.5,
  };
}

