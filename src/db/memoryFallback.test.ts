import test from 'node:test';
import assert from 'node:assert/strict';
import {
  memoryBootstrapInitialAdmin,
  memoryCreateUserByAdmin,
  memoryFindUserBySessionToken,
  memoryGetBootstrapStatus,
  memoryGetDashboardData,
  memoryImportInscriptionsBatch,
  memoryImportLivraisonsBatch,
  memoryListUsers,
  memoryResetAdminAccounts,
  resetMemoryStoreForTests,
} from './memoryFallback';
import { parseInscriptionRows, parseLivraisonRows } from '../utils/oniImport';

test('inscriptions replace import removes stale seeded data and updates all dashboard totals', () => {
  resetMemoryStoreForTests();

  const initial = memoryGetDashboardData();
  assert.equal(initial.summary.totals.totalInscrits, 6742614);
  assert.equal(initial.summary.totals.totalLivres, 6073107);

  const parsedInscriptions = parseInscriptionRows([
    {
      'COD DEPARTEMENT': '01',
      'COD COMMUNE': '0111',
      COMMUNE: 'DELMAS',
      DEPARTEMENT: 'OUEST',
      FEMME: 1200,
      HOMME: 800,
      TOTAL: 2000,
    },
    {
      'COD DEPARTEMENT': '03',
      'COD COMMUNE': '0311',
      COMMUNE: 'CAP-HAITIEN',
      DEPARTEMENT: 'NORD',
      FEMME: 600,
      HOMME: 400,
      TOTAL: 1000,
    },
  ]);

  memoryImportInscriptionsBatch({
    parsed: parsedInscriptions,
    mode: 'replace',
    fileName: 'nouvelles-inscriptions.csv',
    userUid: 'adm_1',
    userEmail: 'admin@oni.gouv.ht',
  });

  const after = memoryGetDashboardData();
  assert.equal(after.summary.totals.femme, 1800);
  assert.equal(after.summary.totals.homme, 1200);
  assert.equal(after.summary.totals.totalInscrits, 3000);
  assert.equal(after.summary.totals.totalLivres, 0);
  assert.deepEqual(
    after.departements.map((d) => d.code).sort(),
    ['NORD', 'OUEST']
  );
  assert.deepEqual(after.summary.allCommuneNames, ['CAP-HAITIEN', 'DELMAS']);
});

test('livraisons replace after inscriptions updates deliveries while preserving imported inscriptions', () => {
  resetMemoryStoreForTests();

  const parsedInsc = parseInscriptionRows([
    {
      'COD DEPARTEMENT': '01',
      'COD COMMUNE': '0111',
      COMMUNE: 'DELMAS',
      DEPARTEMENT: 'OUEST',
      FEMME: 1200,
      HOMME: 800,
      TOTAL: 2000,
    },
    {
      'COD DEPARTEMENT': '03',
      'COD COMMUNE': '0311',
      COMMUNE: 'CAP-HAITIEN',
      DEPARTEMENT: 'NORD',
      FEMME: 600,
      HOMME: 400,
      TOTAL: 1000,
    },
  ]);

  memoryImportInscriptionsBatch({
    parsed: parsedInsc,
    mode: 'replace',
    fileName: 'insc.csv',
    userUid: 'adm_1',
    userEmail: 'admin@oni.gouv.ht',
  });

  const parsedLiv1 = parseLivraisonRows([
    { 'Residence Department': 'OUEST', 'Residence Commune': 'DELMAS', QTY: 1500 },
    { 'Residence Department': 'NORD', 'Residence Commune': 'CAP-HAITIEN', QTY: 750 },
  ]);

  memoryImportLivraisonsBatch({
    parsed: parsedLiv1,
    mode: 'replace',
    fileName: 'liv1.csv',
    userUid: 'adm_1',
    userEmail: 'admin@oni.gouv.ht',
  });

  const afterLiv1 = memoryGetDashboardData();
  assert.equal(afterLiv1.summary.totals.totalInscrits, 3000);
  assert.equal(afterLiv1.summary.totals.totalLivres, 2250);
  assert.equal(afterLiv1.summary.totals.totalNonLivres, 750);
  assert.equal(afterLiv1.summary.totals.pourcentageLivre, 75);

  // Second livraisons replace with only DELMAS must zero CAP-HAITIEN deliveries
  const parsedLiv2 = parseLivraisonRows([
    { 'Residence Department': 'OUEST', 'Residence Commune': 'DELMAS', QTY: 1800 },
  ]);

  memoryImportLivraisonsBatch({
    parsed: parsedLiv2,
    mode: 'replace',
    fileName: 'liv2.csv',
    userUid: 'adm_1',
    userEmail: 'admin@oni.gouv.ht',
  });

  const afterLiv2 = memoryGetDashboardData();
  assert.equal(afterLiv2.summary.totals.totalInscrits, 3000);
  assert.equal(afterLiv2.summary.totals.totalLivres, 1800);
  assert.equal(afterLiv2.summary.totals.totalNonLivres, 1200);
  const cap = afterLiv2.summary.communes.find((c) => c.name === 'CAP-HAITIEN');
  assert.equal(cap?.totalLivres, 0);
});

test('livraisons replace first followed by inscriptions replace preserves user livraisons and clears seed leftovers', () => {
  resetMemoryStoreForTests();

  const parsedLiv = parseLivraisonRows([
    { 'Residence Department': 'ARTIBONITE', 'Residence Commune': 'GONAIVES', QTY: 420 },
  ]);

  memoryImportLivraisonsBatch({
    parsed: parsedLiv,
    mode: 'replace',
    fileName: 'liv-only.csv',
    userUid: 'adm_1',
    userEmail: 'admin@oni.gouv.ht',
  });

  const afterLiv = memoryGetDashboardData();
  // Seeded deliveries (6.05M) must be completely replaced by 420
  assert.equal(afterLiv.summary.totals.totalLivres, 420);

  const parsedInsc = parseInscriptionRows([
    {
      'COD DEPARTEMENT': '05',
      'COD COMMUNE': '0511',
      COMMUNE: 'GONAIVES',
      DEPARTEMENT: 'ARTIBONITE',
      FEMME: 300,
      HOMME: 300,
      TOTAL: 600,
    },
  ]);

  memoryImportInscriptionsBatch({
    parsed: parsedInsc,
    mode: 'replace',
    fileName: 'insc-after.csv',
    userUid: 'adm_1',
    userEmail: 'admin@oni.gouv.ht',
  });

  const finalState = memoryGetDashboardData();
  assert.equal(finalState.summary.totals.totalInscrits, 600);
  assert.equal(finalState.summary.totals.totalLivres, 420);
  assert.equal(finalState.summary.totals.pourcentageLivre, 70);
  assert.deepEqual(finalState.summary.allCommuneNames, ['GONAIVES']);
});

test('add mode accumulates onto existing counts without clearing unmentioned communes', () => {
  resetMemoryStoreForTests();

  const parsedInsc = parseInscriptionRows([
    {
      'COD DEPARTEMENT': '01',
      'COD COMMUNE': '0111',
      COMMUNE: 'DELMAS',
      DEPARTEMENT: 'OUEST',
      FEMME: 1000,
      HOMME: 1000,
      TOTAL: 2000,
    },
    {
      'COD DEPARTEMENT': '03',
      'COD COMMUNE': '0311',
      COMMUNE: 'CAP-HAITIEN',
      DEPARTEMENT: 'NORD',
      FEMME: 500,
      HOMME: 500,
      TOTAL: 1000,
    },
  ]);

  memoryImportInscriptionsBatch({
    parsed: parsedInsc,
    mode: 'replace',
    fileName: 'base.csv',
    userUid: 'adm_1',
    userEmail: 'admin@oni.gouv.ht',
  });

  const addDelta = parseInscriptionRows([
    {
      'COD DEPARTEMENT': '01',
      'COD COMMUNE': '0111',
      COMMUNE: 'DELMAS',
      DEPARTEMENT: 'OUEST',
      FEMME: 200,
      HOMME: 300,
      TOTAL: 500,
    },
  ]);

  memoryImportInscriptionsBatch({
    parsed: addDelta,
    mode: 'add',
    fileName: 'delta.csv',
    userUid: 'adm_1',
    userEmail: 'admin@oni.gouv.ht',
  });

  const result = memoryGetDashboardData();
  assert.equal(result.summary.totals.totalInscrits, 3500);
  assert.deepEqual(result.summary.allCommuneNames, ['CAP-HAITIEN', 'DELMAS']);
});

test('memoryResetAdminAccounts clears admin accounts and sessions so admin can be recreated', async () => {
  resetMemoryStoreForTests();

  assert.equal(memoryGetBootstrapStatus(false).needsInitialAdmin, true);

  const first = await memoryBootstrapInitialAdmin({
    email: 'oldadmin@oni.gouv.ht',
    password: 'OldPassword123!',
    displayName: 'Ancien Admin',
    envPasscodeConfigured: false,
  });
  if (!('token' in first) || !first.token || !first.user) {
    throw new Error('Expected initial admin bootstrap to succeed');
  }
  assert.equal(memoryGetBootstrapStatus(false).needsInitialAdmin, false);
  assert.ok(memoryFindUserBySessionToken(first.token));

  await memoryCreateUserByAdmin({
    email: 'operateur@oni.gouv.ht',
    password: 'OpPassword123!',
    displayName: 'Operateur Test',
    role: 'operator',
    isActive: true,
    actorUid: first.user.uid,
    actorEmail: first.user.email,
  });

  const resetRes = memoryResetAdminAccounts({
    actorUid: first.user.uid,
    actorEmail: first.user.email,
  });
  assert.equal(resetRes.deletedCount, 1);
  assert.equal(memoryFindUserBySessionToken(first.token), null);
  assert.equal(memoryGetBootstrapStatus(false).needsInitialAdmin, true);
  assert.equal(memoryGetBootstrapStatus(true).needsInitialAdmin, false);

  const remaining = memoryListUsers();
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].email, 'operateur@oni.gouv.ht');

  const recreated = await memoryBootstrapInitialAdmin({
    email: 'newadmin@oni.gouv.ht',
    password: 'NewPassword123!',
    displayName: 'Nouvel Admin',
    envPasscodeConfigured: false,
  });
  if (!('token' in recreated) || !recreated.token || !recreated.user) {
    throw new Error('Expected admin bootstrap after reset to succeed');
  }
  assert.equal(recreated.user.email, 'newadmin@oni.gouv.ht');
  assert.equal(memoryGetBootstrapStatus(false).needsInitialAdmin, false);
});

test('age-sex and loose commune imports mutate dashboard totals and demographics accurately', async () => {
  const { memoryImportAgeSexBatch } = await import('./memoryFallback');
  const { parseAgeSexRows } = await import('../utils/oniImport');

  resetMemoryStoreForTests();

  const parsedAgeInsc = parseAgeSexRows(
    [
      { trancher_age: '18-24', sexe: 'Femme', quantite: 50000 },
      { trancher_age: '18-24', sexe: 'Homme', quantite: 45000 },
    ],
    'inscriptions_age_sexe'
  );
  memoryImportAgeSexBatch({
    parsed: parsedAgeInsc,
    mode: 'replace',
    fileName: 'age-inscr.xlsx',
    userUid: 'adm_1',
    userEmail: 'admin@oni.gouv.ht',
  });

  const parsedAgeLiv = parseAgeSexRows(
    [
      { trancher_age: '18-24', sexe: 'Femme', quantite: 40000 },
      { trancher_age: '18-24', sexe: 'Homme', quantite: 35000 },
    ],
    'livraisons_age_sexe'
  );
  memoryImportAgeSexBatch({
    parsed: parsedAgeLiv,
    mode: 'replace',
    fileName: 'age-liv.xlsx',
    userUid: 'adm_1',
    userEmail: 'admin@oni.gouv.ht',
  });

  // Loose commune name ANSE A VEAU must update existing ANSE-A-VEAU without duplicating
  const livLoose = parseLivraisonRows([
    { 'Residence Department': 'NIPPES', 'Residence Commune': 'ANSE A VEAU', QTY: 9999 },
  ]);
  memoryImportLivraisonsBatch({
    parsed: livLoose,
    mode: 'replace',
    fileName: 'loose.xlsx',
    userUid: 'adm_1',
    userEmail: 'admin@oni.gouv.ht',
  });

  const dash = memoryGetDashboardData();
  const row18 = dash.summary.ageSexStats.find((r) => r.ageGroup === '18-24');
  assert.ok(row18);
  assert.equal(row18.femmeInscrits, 50000);
  assert.equal(row18.femmeLivres, 40000);
  assert.equal(row18.hommeInscrits, 45000);
  assert.equal(row18.hommeLivres, 35000);

  const anseMatches = dash.summary.communes.filter((c) =>
    c.name.replace(/[\s-]/g, '').includes('ANSEAVEAU')
  );
  assert.equal(anseMatches.length, 1);
  assert.equal(anseMatches[0].name, 'ANSE-A-VEAU');
  assert.equal(anseMatches[0].totalLivres, 9999);
});
