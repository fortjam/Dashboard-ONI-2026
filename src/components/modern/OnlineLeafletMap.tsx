import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { formatIntegerCount } from '../../utils/oniMetrics';
import {
  HAITI_CENTER,
  WORLD_CENTER,
  type GeoMapPoint,
  type MapCameraPlan,
} from '../../utils/mapViewport';

export type BasemapId = 'street' | 'topo' | 'satellite';

export const ONLINE_BASEMAPS: Record<
  BasemapId,
  {
    label: string;
    url: string;
    subdomains?: string;
    attribution: string;
    maxZoom: number;
    fallbackUrl: string;
    fallbackSubdomains?: string;
    fallbackAttribution: string;
  }
> = {
  street: {
    label: 'Plan',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
    maxZoom: 19,
    fallbackUrl: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
    fallbackSubdomains: 'abc',
    fallbackAttribution: '&copy; OpenStreetMap France',
  },
  topo: {
    label: 'Relief',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
    maxZoom: 19,
    fallbackUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    fallbackAttribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
    fallbackUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    fallbackAttribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
  },
};

export function getGeoPointKey(point: GeoMapPoint): string {
  return point.id ?? `${point.kind ?? 'commune'}:${point.departementCode}:${point.name}`;
}

export function computePinScale(count: number): number {
  if (count <= 0) return 0.9;
  return Math.max(0.75, Math.min(1.22, 0.72 + Math.sqrt(count / 250000) * 0.42));
}

export function sanitizeHexColor(raw: string | undefined): string {
  if (raw && /^#[0-9a-fA-F]{3,8}$/.test(raw.trim())) {
    return raw.trim();
  }
  return '#1E73E8';
}

function createBuildingSvg(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const paths = [
    'M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z',
    'M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2',
    'M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2',
    'M10 6h4',
    'M10 10h4',
    'M10 14h4',
    'M10 18h4',
  ];

  for (const d of paths) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}

function createMarkerDivIcon(point: GeoMapPoint, isSelected: boolean): L.DivIcon {
  const safeColor = sanitizeHexColor(point.color);
  const isBureau = point.kind === 'bureau';

  if (isBureau) {
    const bg = isSelected ? '#000863' : safeColor;
    const wrapper = document.createElement('div');
    wrapper.className = `flex flex-col items-center transition-transform ${
      isSelected ? 'scale-110' : 'hover:scale-105'
    }`;

    const badge = document.createElement('div');
    badge.className =
      'flex items-center gap-1 px-2 py-0.5 rounded-md border-2 border-white shadow-md text-white text-[10px] font-bold tracking-tight whitespace-nowrap';
    badge.style.backgroundColor = bg;
    badge.appendChild(createBuildingSvg());

    const label = document.createElement('span');
    label.textContent = 'Bureau';
    badge.appendChild(label);

    const pointer = document.createElement('div');
    pointer.className = 'w-2.5 h-2.5 rotate-45 -mt-1.5 border-r-2 border-b-2 border-white';
    pointer.style.backgroundColor = bg;

    wrapper.appendChild(badge);
    wrapper.appendChild(pointer);

    return L.divIcon({
      html: wrapper,
      className: 'oni-leaflet-div-icon',
      iconSize: [74, 30],
      iconAnchor: [37, 29],
      popupAnchor: [0, -28],
    });
  }

  const scale = computePinScale(point.value[2]);
  const size = Math.round((isSelected ? Math.min(1.36, scale * 1.2) : scale) * 18);
  const dot = document.createElement('div');
  dot.className = 'rounded-full shadow-md transition-transform';
  dot.style.width = `${size}px`;
  dot.style.height = `${size}px`;
  dot.style.backgroundColor = safeColor;
  dot.style.border = isSelected ? '3px solid #FFFFFF' : '2px solid #060D42';
  if (isSelected) {
    dot.style.boxShadow = '0 0 0 3px rgba(0, 8, 99, 0.35), 0 4px 10px rgba(0, 0, 0, 0.25)';
  }

  return L.divIcon({
    html: dot,
    className: 'oni-leaflet-div-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function createPopupContent(
  point: GeoMapPoint,
  {
    onZoom,
    onFilter,
  }: {
    onZoom: () => void;
    onFilter?: () => void;
  }
): HTMLElement {
  const isBureau = point.kind === 'bureau';
  const root = document.createElement('div');
  root.className = 'text-xs text-[#000863] space-y-1 min-w-[195px] max-w-[235px]';

  const header = document.createElement('div');
  const tagsRow = document.createElement('div');
  tagsRow.className = 'flex items-center gap-1.5';

  const typeBadge = document.createElement('span');
  typeBadge.className = `inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
    isBureau ? 'bg-[#000863] text-white' : 'bg-orange-100 text-[#C2410C]'
  }`;
  typeBadge.textContent = isBureau ? 'Bureau ONI' : 'Commune';

  const deptSpan = document.createElement('span');
  deptSpan.className = 'text-[10px] font-semibold text-slate-500';
  deptSpan.textContent = point.departementCode;

  tagsRow.appendChild(typeBadge);
  tagsRow.appendChild(deptSpan);
  header.appendChild(tagsRow);

  const titleEl = document.createElement('div');
  titleEl.className = 'font-bold text-[13px] leading-tight mt-0.5 text-[#000863]';
  titleEl.textContent = point.name;
  header.appendChild(titleEl);

  if (isBureau && point.communeName) {
    const communeEl = document.createElement('div');
    communeEl.className = 'text-[10px] font-medium text-slate-600';
    communeEl.textContent = `Commune : ${point.communeName}`;
    header.appendChild(communeEl);
  }
  root.appendChild(header);

  if (point.subtitle) {
    const subEl = document.createElement('div');
    subEl.className = 'text-[10px] text-slate-600 leading-snug line-clamp-2';
    subEl.textContent = point.subtitle;
    root.appendChild(subEl);
  }

  const stats = document.createElement('div');
  stats.className = 'pt-1 border-t border-slate-100 space-y-0.5 font-tabular text-[11px]';

  const inscrRow = document.createElement('div');
  inscrRow.className = 'flex items-center justify-between gap-3';
  const inscrLabel = document.createElement('span');
  inscrLabel.className = 'text-slate-500';
  inscrLabel.textContent = isBureau ? 'Inscrits / jour :' : 'Inscrits :';
  const inscrVal = document.createElement('span');
  inscrVal.className = 'font-bold text-[#000863]';
  inscrVal.textContent = formatIntegerCount(point.value[2]);
  inscrRow.appendChild(inscrLabel);
  inscrRow.appendChild(inscrVal);
  stats.appendChild(inscrRow);

  if (typeof point.totalLivres === 'number') {
    const livRow = document.createElement('div');
    livRow.className = 'flex items-center justify-between gap-3';
    const livLabel = document.createElement('span');
    livLabel.className = 'text-slate-500';
    livLabel.textContent = isBureau ? 'Livrées / jour :' : 'Livrées :';
    const livVal = document.createElement('span');
    livVal.className = 'font-bold text-[#15803D]';
    livVal.textContent =
      typeof point.pourcentageLivre === 'number'
        ? `${formatIntegerCount(point.totalLivres)} (${point.pourcentageLivre.toFixed(1)}%)`
        : formatIntegerCount(point.totalLivres);
    livRow.appendChild(livLabel);
    livRow.appendChild(livVal);
    stats.appendChild(livRow);
  }
  root.appendChild(stats);

  const actions = document.createElement('div');
  actions.className = 'pt-1 flex items-center gap-1.5';

  const zoomBtn = document.createElement('button');
  zoomBtn.type = 'button';
  zoomBtn.className =
    'flex-1 inline-flex items-center justify-center gap-1 py-1 px-2 rounded border border-[#000863] text-[#000863] hover:bg-slate-50 text-[10px] font-semibold transition-colors cursor-pointer';
  zoomBtn.textContent = 'Zoomer';
  zoomBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onZoom();
  });
  actions.appendChild(zoomBtn);

  if (onFilter) {
    const filterBtn = document.createElement('button');
    filterBtn.type = 'button';
    filterBtn.className =
      'flex-1 py-1 px-2 rounded bg-[#000863] hover:bg-[#0a1875] text-white text-[10px] font-semibold transition-colors cursor-pointer';
    filterBtn.textContent = isBureau ? 'Voir commune' : 'Filtrer zone';
    filterBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onFilter();
    });
    actions.appendChild(filterBtn);
  }

  root.appendChild(actions);
  return root;
}

interface OnlineLeafletMapProps {
  points: GeoMapPoint[];
  basemap: BasemapId;
  defaultScope: 'world' | 'haiti';
  activeFocusedId: string | null;
  cameraPlan: MapCameraPlan;
  planSignature: string;
  hasFilterHandler: boolean;
  onSelectPoint: (pointKey: string | null) => void;
  onFilterPoint?: (point: GeoMapPoint) => void;
  onZoomChange: (zoom: number) => void;
  onTileHealthChange?: (hasTileIssue: boolean) => void;
}

export function OnlineLeafletMap({
  points,
  basemap,
  defaultScope,
  activeFocusedId,
  cameraPlan,
  planSignature,
  hasFilterHandler,
  onSelectPoint,
  onFilterPoint,
  onZoomChange,
  onTileHealthChange,
}: OnlineLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const markersByKeyRef = useRef<Record<string, L.Marker>>({});
  const onSelectPointRef = useRef(onSelectPoint);
  const onFilterPointRef = useRef(onFilterPoint);
  const onZoomChangeRef = useRef(onZoomChange);
  const onTileHealthRef = useRef(onTileHealthChange);

  useEffect(() => {
    onSelectPointRef.current = onSelectPoint;
  }, [onSelectPoint]);

  useEffect(() => {
    onFilterPointRef.current = onFilterPoint;
  }, [onFilterPoint]);

  useEffect(() => {
    onZoomChangeRef.current = onZoomChange;
  }, [onZoomChange]);

  useEffect(() => {
    onTileHealthRef.current = onTileHealthChange;
  }, [onTileHealthChange]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const initialCenter = defaultScope === 'haiti' ? HAITI_CENTER : WORLD_CENTER;
    const initialZoom = defaultScope === 'haiti' ? 8 : 2;

    const map = L.map(el, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: initialZoom,
      minZoom: 2,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: true,
      worldCopyJump: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    const markerLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    markerLayerRef.current = markerLayer;

    const syncZoom = () => {
      onZoomChangeRef.current(map.getZoom());
    };
    map.on('zoomend', syncZoom);

    let rafId: number | null = null;
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      let lastWidth = el.clientWidth;
      let lastHeight = el.clientHeight;
      resizeObserver = new ResizeObserver((entries) => {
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
          if (mapRef.current === map) {
            map.invalidateSize({ pan: false });
          }
        });
      });
      resizeObserver.observe(el);
    }

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      resizeObserver?.disconnect();
      map.off('zoomend', syncZoom);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markerLayerRef.current = null;
      markersByKeyRef.current = {};
    };
  }, [defaultScope]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    let cancelled = false;
    const cfg = ONLINE_BASEMAPS[basemap];
    onTileHealthRef.current?.(false);

    const mountLayer = (
      url: string,
      attribution: string,
      subdomains: string | undefined,
      isFallback: boolean
    ) => {
      if (cancelled) return;
      if (tileLayerRef.current) {
        map.removeLayer(tileLayerRef.current);
      }

      let loadedCount = 0;
      let errorCount = 0;

      const options: L.TileLayerOptions = {
        attribution,
        maxZoom: cfg.maxZoom,
        referrerPolicy: 'no-referrer',
      };
      if (subdomains) {
        options.subdomains = subdomains;
      }

      const layer = L.tileLayer(url, options);

      layer.on('tileload', () => {
        if (cancelled) return;
        loadedCount += 1;
        onTileHealthRef.current?.(false);
      });

      layer.on('tileerror', () => {
        if (cancelled) return;
        errorCount += 1;
        if (errorCount >= 3 && loadedCount === 0) {
          if (!isFallback) {
            mountLayer(
              cfg.fallbackUrl,
              cfg.fallbackAttribution,
              cfg.fallbackSubdomains,
              true
            );
          } else {
            onTileHealthRef.current?.(true);
          }
        }
      });

      layer.addTo(map);
      tileLayerRef.current = layer;
    };

    mountLayer(cfg.url, cfg.attribution, cfg.subdomains, false);

    return () => {
      cancelled = true;
    };
  }, [basemap]);

  useEffect(() => {
    const layer = markerLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    markersByKeyRef.current = {};

    for (const pt of points) {
      const key = getGeoPointKey(pt);
      const isSelected =
        activeFocusedId === key ||
        Boolean(activeFocusedId && key.endsWith(`:${activeFocusedId}`));
      const isBureau = pt.kind === 'bureau';

      const marker = L.marker([pt.value[1], pt.value[0]], {
        icon: createMarkerDivIcon(pt, isSelected),
        zIndexOffset: isSelected ? 1400 : isBureau ? 950 : Math.round(pt.value[2] / 1000),
        title: `${pt.name}${pt.communeName && isBureau ? ` — ${pt.communeName}` : ''} (${pt.departementCode})`,
      });

      const popup = L.popup({
        maxWidth: 245,
        minWidth: 195,
        autoPan: true,
        autoPanPaddingTopLeft: L.point(16, 44),
        autoPanPaddingBottomRight: L.point(44, 44),
        className: 'oni-leaflet-popup',
      }).setContent(
        createPopupContent(pt, {
          onZoom: () => onSelectPointRef.current(key),
          onFilter: hasFilterHandler ? () => onFilterPointRef.current?.(pt) : undefined,
        })
      );

      marker.bindPopup(popup);
      marker.on('click', () => {
        onSelectPointRef.current(key);
      });

      marker.addTo(layer);
      markersByKeyRef.current[key] = marker;
    }
  }, [points, activeFocusedId, hasFilterHandler]);

  const cameraPlanRef = useRef(cameraPlan);
  cameraPlanRef.current = cameraPlan;

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const plan = cameraPlanRef.current;
    map.invalidateSize({ pan: false });

    if (plan.mode === 'bounds' && plan.bounds) {
      const bounds = L.latLngBounds(
        [plan.bounds.south, plan.bounds.west],
        [plan.bounds.north, plan.bounds.east]
      );
      const pad = plan.padding ?? 48;
      map.fitBounds(bounds, {
        padding: [pad, pad],
        maxZoom: plan.maxZoom ?? 12,
        animate: false,
      });
    } else {
      map.setView([plan.center.lat, plan.center.lng], plan.zoom, {
        animate: false,
      });
    }

    onZoomChangeRef.current(map.getZoom());

    if (activeFocusedId) {
      const target =
        markersByKeyRef.current[activeFocusedId] ??
        Object.entries(markersByKeyRef.current).find(([k]) =>
          k.endsWith(`:${activeFocusedId}`)
        )?.[1];
      if (target) {
        target.openPopup();
      }
    }
  }, [planSignature, activeFocusedId]);

  return <div ref={containerRef} className="w-full h-full" />;
}
