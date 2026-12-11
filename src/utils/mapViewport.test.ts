import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOverviewGeoPoints,
  computeMapCameraPlan,
  computeOfflineGeoViewport,
  HAITI_CENTER,
  resolveAutoMapMode,
  WORLD_CENTER,
  type GeoMapPoint,
} from './mapViewport';
import type { BureauDto } from './oniMetrics';

const SAMPLE_COMMUNES: GeoMapPoint[] = [
  {
    name: 'PORT-AU-PRINCE',
    departementCode: 'OUEST',
    value: [-72.335, 18.5392, 360000],
    totalLivres: 334100,
    color: '#E5C11A',
  },
  {
    name: 'PETION-VILLE',
    departementCode: 'OUEST',
    value: [-72.2853, 18.5125, 381700],
    totalLivres: 351200,
    color: '#E5C11A',
  },
  {
    name: 'CAP-HAITIEN',
    departementCode: 'NORD',
    value: [-72.2042, 19.7578, 242000],
    totalLivres: 218000,
    color: '#52B755',
  },
  {
    name: 'ETATS-UNIS (MIAMI)',
    departementCode: 'AMERIQUE',
    value: [-80.1918, 25.7617, 25000],
    totalLivres: 22000,
    color: '#F97316',
  },
];

const SAMPLE_BUREAUS: BureauDto[] = [
  {
    id: 1,
    code: 'ONI-OUE-01',
    name: 'Bureau Central ONI Port-au-Prince',
    departementCode: 'OUEST',
    communeName: 'PORT-AU-PRINCE',
    address: 'Angle Rue Capois et Rue Saint-Honoré',
    status: 'active',
    stationsCount: 14,
    dailyCapacity: 900,
    todayInscriptions: 742,
    todayDeliveries: 685,
    latitude: 18.541,
    longitude: -72.339,
  },
  {
    id: 2,
    code: 'ONI-AME-01',
    name: 'Antenne Consulaire Miami',
    departementCode: 'AMERIQUE',
    communeName: 'ETATS-UNIS (MIAMI)',
    address: '259 SW 13th Street, Miami, FL',
    status: 'active',
    stationsCount: 6,
    dailyCapacity: 360,
    todayInscriptions: 245,
    todayDeliveries: 228,
    latitude: 25.7617,
    longitude: -80.1918,
  },
];

test('default overview stays at world zoom when no filters are selected', () => {
  const points = buildOverviewGeoPoints(SAMPLE_COMMUNES, SAMPLE_BUREAUS, [], []);
  assert.equal(points.length, SAMPLE_COMMUNES.length);

  const plan = computeMapCameraPlan({ points, defaultScope: 'world' });
  assert.equal(plan.mode, 'world');
  assert.equal(plan.zoom, 2);
  assert.deepEqual(plan.center, WORLD_CENTER);
});

test('selecting a domestic department merges matching bureaus and computes bounds', () => {
  const ouestCommunes = SAMPLE_COMMUNES.filter((p) => p.departementCode === 'OUEST');
  const points = buildOverviewGeoPoints(ouestCommunes, SAMPLE_BUREAUS, ['OUEST'], []);

  assert.equal(points.some((p) => p.kind === 'bureau' && p.name.includes('Port-au-Prince')), true);

  const plan = computeMapCameraPlan({
    points,
    selectedDepts: ['OUEST'],
    defaultScope: 'world',
  });
  assert.equal(plan.mode, 'bounds');
  assert.equal(plan.focusLabel, 'OUEST');
  assert.ok(plan.bounds);
  assert.equal(plan.maxZoom, 12);
});

test('selecting a diaspora department zooms onto diaspora instead of staying at world zoom', () => {
  const amCommunes = SAMPLE_COMMUNES.filter((p) => p.departementCode === 'AMERIQUE');
  const points = buildOverviewGeoPoints(amCommunes, SAMPLE_BUREAUS, ['AMERIQUE'], []);

  const plan = computeMapCameraPlan({
    points,
    selectedDepts: ['AMERIQUE'],
    defaultScope: 'world',
  });
  assert.equal(plan.mode, 'point');
  assert.equal(plan.zoom, 11);
  assert.equal(plan.center.lat, 25.7617);
  assert.equal(plan.center.lng, -80.1918);
});

test('selecting a commune zooms tightly onto the commune AND its bureau', () => {
  const papCommunes = SAMPLE_COMMUNES.filter((p) => p.name === 'PORT-AU-PRINCE');
  const points = buildOverviewGeoPoints(
    papCommunes,
    SAMPLE_BUREAUS,
    ['OUEST'],
    ['PORT-AU-PRINCE']
  );

  assert.equal(points.length, 2);
  assert.equal(points.filter((p) => p.kind === 'bureau').length, 1);

  const plan = computeMapCameraPlan({
    points,
    selectedDepts: ['OUEST'],
    selectedCommunes: ['PORT-AU-PRINCE'],
    defaultScope: 'world',
  });
  assert.equal(plan.mode, 'point');
  assert.equal(plan.zoom, 14);
  assert.ok(Math.abs(plan.center.lat - 18.5401) < 0.005);
  assert.ok(Math.abs(plan.center.lng - -72.337) < 0.005);
});

test('focusing a specific bureau zooms to street-level zoom 15 on that bureau', () => {
  const points = buildOverviewGeoPoints(
    SAMPLE_COMMUNES,
    SAMPLE_BUREAUS,
    ['OUEST'],
    ['PORT-AU-PRINCE']
  );

  const plan = computeMapCameraPlan({
    points,
    selectedDepts: ['OUEST'],
    selectedCommunes: ['PORT-AU-PRINCE'],
    focusedPointId: 'bureau:ONI-OUE-01',
  });
  assert.equal(plan.mode, 'point');
  assert.equal(plan.zoom, 15);
  assert.equal(plan.center.lat, 18.541);
  assert.equal(plan.center.lng, -72.339);
});

test('manual Haiti scope returns Haiti center when no territory filter is active', () => {
  const plan = computeMapCameraPlan({
    points: SAMPLE_COMMUNES,
    manualScope: 'haiti',
    defaultScope: 'world',
  });
  assert.equal(plan.mode, 'haiti');
  assert.equal(plan.zoom, 8);
  assert.deepEqual(plan.center, HAITI_CENTER);
});

test('resolveAutoMapMode automatically selects online only when browser is online and tiles are reachable', () => {
  assert.equal(resolveAutoMapMode({ isBrowserOnline: true, tilesReachable: true }), 'online');
  assert.equal(resolveAutoMapMode({ isBrowserOnline: false, tilesReachable: true }), 'offline');
  assert.equal(resolveAutoMapMode({ isBrowserOnline: true, tilesReachable: false }), 'offline');
  assert.equal(resolveAutoMapMode({ isBrowserOnline: false, tilesReachable: false }), 'offline');
});

test('computeOfflineGeoViewport selects Haiti GeoJSON for domestic scopes and World GeoJSON for global/diaspora', () => {
  const worldPlan = computeMapCameraPlan({ points: SAMPLE_COMMUNES, defaultScope: 'world' });
  const worldVp = computeOfflineGeoViewport(worldPlan, 'world', SAMPLE_COMMUNES, []);
  assert.equal(worldVp.mapName, 'oni-world');

  const haitiPlan = computeMapCameraPlan({
    points: SAMPLE_COMMUNES,
    manualScope: 'haiti',
    defaultScope: 'world',
  });
  const haitiVp = computeOfflineGeoViewport(haitiPlan, 'haiti', SAMPLE_COMMUNES, []);
  assert.equal(haitiVp.mapName, 'oni-haiti');

  const diasporaPlan = computeMapCameraPlan({
    points: SAMPLE_COMMUNES.filter((p) => p.departementCode === 'AMERIQUE'),
    selectedDepts: ['AMERIQUE'],
  });
  const diasporaVp = computeOfflineGeoViewport(
    diasporaPlan,
    'world',
    SAMPLE_COMMUNES,
    ['AMERIQUE']
  );
  assert.equal(diasporaVp.mapName, 'oni-world');
  assert.ok(diasporaVp.zoom >= 5);

  // Focusing a Haiti bureau inside a mixed dataset (domestic + diaspora) should still zoom into oni-haiti
  const mixedBureaus = SAMPLE_BUREAUS.map((b) => ({
    id: `bureau:${b.code}`,
    kind: 'bureau' as const,
    name: b.name,
    departementCode: b.departementCode,
    communeName: b.communeName,
    value: [b.longitude, b.latitude, b.todayInscriptions] as [number, number, number],
    color: '#16A34A',
  }));
  const papBureauPlan = computeMapCameraPlan({
    points: mixedBureaus,
    focusedPointId: 'bureau:ONI-OUE-01',
  });
  const papBureauVp = computeOfflineGeoViewport(papBureauPlan, 'world', mixedBureaus, []);
  assert.equal(papBureauVp.mapName, 'oni-haiti');
  assert.ok(papBureauVp.zoom >= 4);
});

