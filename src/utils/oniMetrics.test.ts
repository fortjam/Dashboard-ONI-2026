import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateDashboardStats,
  buildDonutSeriesData,
  buildHeroBarData,
  buildTreemapSeriesData,
  computeDeliveryRate,
  computeGenderShares,
  extractAgeSortOrder,
  formatCompactK,
  formatCompactM,
  formatCompactValue,
  formatIntegerCount,
  sanitizeCsvCell,
  sortAgeSexStats,
  type AgeSexDemographicDto,
  type CommuneDto,
  type DepartementDto,
} from './oniMetrics';

const sampleDepts: DepartementDto[] = [
  {
    code: 'OUEST',
    label: 'OUEST',
    livraisonLabel: 'OUEST',
    category: 'national',
    colorDonut: '#F37321',
    colorTreemap: '#E5C11A',
    sortOrder: 1,
  },
  {
    code: 'ARTIBONITE',
    label: 'ARTIBONITE',
    livraisonLabel: 'ARTIBONITE',
    category: 'national',
    colorDonut: '#004B57',
    colorTreemap: '#00B8D9',
    sortOrder: 2,
  },
];

const sampleCommunes: CommuneDto[] = [
  {
    id: 1,
    departementCode: 'OUEST',
    name: 'PETION-VILLE',
    femmeCount: 195000,
    hommeCount: 185000,
    totalInscrits: 380000,
    totalLivres: 342000,
    latitude: 18.5125,
    longitude: -72.2853,
  },
  {
    id: 2,
    departementCode: 'OUEST',
    name: 'DELMAS',
    femmeCount: 105000,
    hommeCount: 95000,
    totalInscrits: 200000,
    totalLivres: 180000,
    latitude: 18.5447,
    longitude: -72.3028,
  },
  {
    id: 3,
    departementCode: 'ARTIBONITE',
    name: 'GONAIVES',
    femmeCount: 110000,
    hommeCount: 90000,
    totalInscrits: 200000,
    totalLivres: 175000,
    latitude: 19.4475,
    longitude: -72.6893,
  },
];

test('aggregateDashboardStats sums totals across all departments when unfiltered', () => {
  const result = aggregateDashboardStats(sampleDepts, sampleCommunes);
  assert.equal(result.totals.femme, 410000);
  assert.equal(result.totals.homme, 370000);
  assert.equal(result.totals.totalInscrits, 780000);
  assert.equal(result.totals.totalLivres, 697000);
  assert.equal(result.totals.totalNonLivres, 83000);
  assert.equal(result.totals.pourcentageLivre, 89.36);
  assert.equal(result.communes[0].name, 'PETION-VILLE');
});

test('aggregateDashboardStats filters cleanly by department and commune', () => {
  const byDept = aggregateDashboardStats(sampleDepts, sampleCommunes, ['OUEST'], []);
  assert.equal(byDept.totals.totalInscrits, 580000);
  assert.equal(byDept.departementBreakdowns.length, 1);
  assert.deepEqual(byDept.allCommuneNames, ['DELMAS', 'PETION-VILLE']);

  const byCommune = aggregateDashboardStats(sampleDepts, sampleCommunes, ['OUEST'], ['DELMAS']);
  assert.equal(byCommune.totals.totalInscrits, 200000);
  assert.equal(byCommune.totals.pourcentageLivre, 90);
});

test('buildDonutSeriesData and buildTreemapSeriesData drill down to communes when a department is selected', () => {
  const unfiltered = aggregateDashboardStats(sampleDepts, sampleCommunes, [], []);
  const donutDepts = buildDonutSeriesData(unfiltered, []);
  assert.equal(donutDepts.length, 2);
  assert.equal(donutDepts[0].kind, 'departement');
  assert.equal(donutDepts[0].name, 'OUEST');

  const filteredOuest = aggregateDashboardStats(sampleDepts, sampleCommunes, ['OUEST'], []);
  const donutCommunes = buildDonutSeriesData(filteredOuest, ['OUEST']);
  assert.equal(donutCommunes.length, 2);
  assert.equal(donutCommunes[0].kind, 'commune');
  assert.equal(donutCommunes[0].name, 'PETION-VILLE');
  assert.equal(donutCommunes[1].name, 'DELMAS');

  const treemapCommunes = buildTreemapSeriesData(filteredOuest, ['OUEST']);
  assert.equal(treemapCommunes.length, 2);
  assert.equal(treemapCommunes[0].kind, 'commune');
  assert.equal(treemapCommunes[0].name, 'PETION-VILLE');
});

test('buildHeroBarData aggregates by department by default and drills down to communes when a department is selected', () => {
  const unfiltered = aggregateDashboardStats(sampleDepts, sampleCommunes, [], []);
  const deptBars = buildHeroBarData(unfiltered, []);
  assert.equal(deptBars.length, 2);
  assert.equal(deptBars[0].kind, 'departement');
  assert.equal(deptBars[0].code, 'OUEST');
  assert.equal(deptBars[0].totalInscrits, 580000);
  assert.equal(deptBars[1].code, 'ARTIBONITE');

  const filteredOuest = aggregateDashboardStats(sampleDepts, sampleCommunes, ['OUEST'], []);
  const communeBars = buildHeroBarData(filteredOuest, ['OUEST']);
  assert.equal(communeBars.length, 2);
  assert.equal(communeBars[0].kind, 'commune');
  assert.equal(communeBars[0].code, 'PETION-VILLE');
  assert.equal(communeBars[1].code, 'DELMAS');
});

test('computeDeliveryRate handles zero total safely', () => {
  assert.equal(computeDeliveryRate(0, 0), 0);
  assert.equal(computeDeliveryRate(1000, 897), 89.7);
});

test('computeGenderShares returns balanced percentages summing to 100', () => {
  assert.deepEqual(computeGenderShares(0, 0), { femmePct: 0, hommePct: 0 });
  assert.deepEqual(computeGenderShares(516, 484), { femmePct: 51.6, hommePct: 48.4 });
});

test('number formatting helpers match ONI display conventions', () => {
  assert.equal(formatIntegerCount(3476451), '3,476,451');
  assert.equal(formatCompactK(6742614), '6,742.61K');
  assert.equal(formatCompactM(2550000), '2.55M');
  assert.equal(formatCompactValue(2550000), '2.55M');
  assert.equal(formatCompactValue(380000), '380.00K');
});

test('sanitizeCsvCell neutralizes spreadsheet formula prefixes', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitizeCsvCell('+cmd'), "'+cmd");
  assert.equal(sanitizeCsvCell('PORT-AU-PRINCE'), 'PORT-AU-PRINCE');
  assert.equal(sanitizeCsvCell('A, B'), '"A, B"');
});

test('aggregateDashboardStats and buildTreemapSeriesData include delivery-only communes when inscriptions are 0', () => {
  const deliveryOnlyCommunes: CommuneDto[] = [
    {
      id: 99,
      departementCode: 'ARTIBONITE',
      name: 'GONAIVES',
      femmeCount: 0,
      hommeCount: 0,
      totalInscrits: 0,
      totalLivres: 450,
      latitude: 19.4475,
      longitude: -72.6893,
    },
  ];
  const summary = aggregateDashboardStats(sampleDepts, deliveryOnlyCommunes);
  assert.equal(summary.totals.totalLivres, 450);
  assert.equal(summary.departementBreakdowns.length, 1);
  assert.equal(summary.departementBreakdowns[0].code, 'ARTIBONITE');
  assert.equal(summary.departementBreakdowns[0].totalLivres, 450);

  const treemap = buildTreemapSeriesData(summary, []);
  assert.equal(treemap.length, 1);
  assert.equal(treemap[0].value, 450);
  assert.equal(treemap[0].totalInscrits, 0);
  assert.equal(treemap[0].totalLivres, 450);
});

test('extractAgeSortOrder and sortAgeSexStats order demographic brackets chronologically', () => {
  assert.ok(extractAgeSortOrder('18-24') < extractAgeSortOrder('25-34'));
  assert.ok(extractAgeSortOrder('55-64') < extractAgeSortOrder('65+'));

  const unsorted: AgeSexDemographicDto[] = [
    {
      id: 1,
      ageGroup: '65+',
      femmeInscrits: 100,
      hommeInscrits: 90,
      totalInscrits: 190,
      femmeLivres: 80,
      hommeLivres: 70,
      totalLivres: 150,
      pourcentageLivre: 78.95,
      sortOrder: 0,
    },
    {
      id: 2,
      ageGroup: '18-24',
      femmeInscrits: 300,
      hommeInscrits: 280,
      totalInscrits: 580,
      femmeLivres: 250,
      hommeLivres: 230,
      totalLivres: 480,
      pourcentageLivre: 82.76,
      sortOrder: 0,
    },
  ];
  const sorted = sortAgeSexStats(unsorted);
  assert.deepEqual(
    sorted.map((s) => s.ageGroup),
    ['18-24', '65+']
  );

  const summary = aggregateDashboardStats(sampleDepts, sampleCommunes, [], [], '', unsorted);
  assert.deepEqual(
    summary.ageSexStats.map((s) => s.ageGroup),
    ['18-24', '65+']
  );
});



