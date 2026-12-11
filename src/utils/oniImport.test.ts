import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalizeAgeGroup,
  canonicalizeCommune,
  canonicalizeDepartement,
  canonicalizeSexe,
  parseAgeSexRows,
  parseBureauRows,
  parseInscriptionRows,
  parseLivraisonRows,
} from './oniImport';
import {
  buildTemplateWorkbook,
  extractSheetRowsFromBuffer,
} from './oniSpreadsheet';

test('parseLivraisonRows parses and aggregates Residence Department, Residence Commune, QTY', () => {
  const result = parseLivraisonRows([
    {
      'Residence Department': 'Ouest',
      'Residence Commune': 'Pétion-Ville',
      QTY: '1,250',
    },
    {
      'Residence Department': 'OUEST',
      'Residence Commune': 'PETION VILLE',
      QTY: 250,
    },
    {
      'Residence Department': 'Nord-Est',
      'Residence Commune': 'Ouanaminthe',
      QTY: '4 500',
    },
  ]);

  assert.equal(result.rowsRead, 3);
  assert.equal(result.totalQty, 6000);
  assert.equal(result.items.length, 2);

  const pv = result.items.find((i) => i.communeName === 'PETION-VILLE');
  assert.ok(pv);
  assert.equal(pv.departementCode, 'OUEST');
  assert.equal(pv.qty, 1500);

  const oua = result.items.find((i) => i.communeName === 'OUANAMINTHE');
  assert.ok(oua);
  assert.equal(oua.departementCode, 'NORD EST');
  assert.equal(oua.qty, 4500);
});

test('parseLivraisonRows rejects files missing required headers', () => {
  assert.throws(
    () =>
      parseLivraisonRows([
        {
          Departement: 'OUEST',
          Commune: 'DELMAS',
          Total: 100,
        },
      ]),
    /Residence Department/
  );
});

test('parseInscriptionRows parses COD DEPARTEMENT, COD COMMUNE, COMMUNE, DEPARTEMENT, FEMME, HOMME, TOTAL', () => {
  const result = parseInscriptionRows([
    {
      'COD DEPARTEMENT': '01',
      'COD COMMUNE': '0101',
      COMMUNE: 'Port-au-Prince',
      DEPARTEMENT: 'Ouest',
      FEMME: '189,400',
      HOMME: '170,600',
      TOTAL: '360,000',
    },
    {
      COD_DEPARTEMENT: '05',
      COD_COMMUNE: '0501',
      COMMUNE: 'Gonaïves',
      DEPARTEMENT: 'Artibonite',
      FEMME: 107584,
      HOMME: 89445,
      TOTAL: 197029,
    },
  ]);

  assert.equal(result.rowsRead, 2);
  assert.equal(result.totalFemme, 189400 + 107584);
  assert.equal(result.totalHomme, 170600 + 89445);
  assert.equal(result.totalInscrits, 360000 + 197029);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.items[0].codDepartement, '01');
  assert.equal(result.items[0].codCommune, '0101');
});

test('parseInscriptionRows flags mismatched TOTAL with a warning while keeping FEMME + HOMME', () => {
  const result = parseInscriptionRows([
    {
      'COD DEPARTEMENT': '03',
      'COD COMMUNE': '0301',
      COMMUNE: 'Cap-Haïtien',
      DEPARTEMENT: 'Nord',
      FEMME: 1000,
      HOMME: 900,
      TOTAL: 2000,
    },
  ]);

  assert.equal(result.totalInscrits, 1900);
  assert.equal(result.warnings.length, 1);
});

test('parseBureauRows parses all bureau spreadsheet columns including contact info and dual coordinate columns', () => {
  const result = parseBureauRows([
    {
      'LONGITUDE X': '-72,3350',
      'LATITUDE Y': '18,5392',
      BUREAU: 'Bureau Central ONI Port-au-Prince',
      DEPARTEMENT: 'Ouest',
      COMMUNE: 'Port-au-Prince',
      ID_Bureau: 'ONI-OUE-01',
      'TOTAL NOUVELLES': 450,
      'TOTAL LIVRES': 980,
      TOTAL: 1200,
      Adresse: 'Angle Rue Pavée & Rue du Centre',
      'Heure de Fonctionnement': '08:00 - 16:00',
      'Personne de Contact': 'Jean-Marc Pierre',
      Téléphone: '+509 3700-1122',
      Latitude: 18.5392,
      Longitude: -72.335,
    },
    {
      'LONGITUDE X': '-72,6893',
      'LATITUDE Y': '19,4475',
      BUREAU: 'Bureau Régional Gonaïves',
      DEPARTEMENT: 'Artibonite',
      COMMUNE: 'Gonaïves',
      ID_Bureau: 'ONI-ART-01',
      TOTAL: 640,
      Adresse: 'Avenue des Dattes',
      'Heure de Fonctionnement': '08:00 - 15:30',
      'Personne de Contact': 'Marie Joseph',
      Téléphone: '+509 3811-4455',
      Latitude: '',
      Longitude: '',
    },
  ]);

  assert.equal(result.rowsRead, 2);
  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].code, 'ONI-OUE-01');
  assert.equal(result.items[0].operatingHours, '08:00 - 16:00');
  assert.equal(result.items[0].contactPerson, 'Jean-Marc Pierre');
  assert.equal(result.items[0].phone, '+509 3700-1122');
  assert.equal(result.items[0].todayDeliveries, 980);
  assert.equal(result.items[0].todayInscriptions, 1200);
  assert.equal(result.items[1].latitude, 19.4475);
  assert.equal(result.items[1].longitude, -72.6893);
});

test('parseBureauRows rejects files missing BUREAU, DEPARTEMENT, or COMMUNE', () => {
  assert.throws(
    () =>
      parseBureauRows([
        {
          ID_Bureau: '01',
          Adresse: 'Rue 1',
        },
      ]),
    /BUREAU/
  );
});

test('canonicalizeDepartement and canonicalizeCommune normalize accents and aliases', () => {
  assert.equal(canonicalizeDepartement('Grande-Anse'), 'GRAND ANSE');
  assert.equal(canonicalizeDepartement(''), '(Blank)');
  assert.equal(canonicalizeCommune('Pétion Ville'), 'PETION-VILLE');
});

test('parseAgeSexRows parses trancher_age, sexe, quantite and aggregates naturally', () => {
  const result = parseAgeSexRows(
    [
      { trancher_age: '25 à 34 ans', sexe: 'F', quantite: '120,000' },
      { trancher_age: '18-24', sexe: 'Femme', quantite: 85000 },
      { trancher_age: '18 - 24', sexe: 'Homme', quantite: '80 000' },
      { trancher_age: '65 ans et plus', sexe: 'M', quantite: 14500 },
      { trancher_age: '25-34', sexe: 'Femmes', quantite: 5000 },
    ],
    'inscriptions_age_sexe'
  );

  assert.equal(result.rowsRead, 5);
  assert.equal(result.items.length, 3);
  assert.deepEqual(
    result.items.map((i) => i.ageGroup),
    ['18-24', '25-34', '65+']
  );
  assert.equal(result.items[0].femme, 85000);
  assert.equal(result.items[0].homme, 80000);
  assert.equal(result.items[1].femme, 125000);
  assert.equal(result.items[2].homme, 14500);
  assert.equal(result.totalQty, 85000 + 80000 + 125000 + 14500);
});

test('parseAgeSexRows rejects invalid headers or unrecognized sex values', () => {
  assert.throws(
    () =>
      parseAgeSexRows(
        [{ age_group: '18-24', total: 100 }],
        'livraisons_age_sexe'
      ),
    /trancher_age, sexe, quantite/
  );

  assert.throws(
    () =>
      parseAgeSexRows(
        [{ trancher_age: '18-24', sexe: 'Autre', quantite: 100 }],
        'livraisons_age_sexe'
      ),
    /sexe invalide/
  );

  assert.equal(canonicalizeAgeGroup('35 - 44 ans'), '35-44');
  assert.equal(canonicalizeSexe('Féminin'), 'Femme');
  assert.equal(canonicalizeSexe('Masculin'), 'Homme');
});

test('age-sex Excel templates roundtrip cleanly through buildTemplateWorkbook and parseAgeSexRows', async () => {
  const inscrBuf = await buildTemplateWorkbook('inscriptions-age-sexe');
  const inscrRows = await extractSheetRowsFromBuffer(
    inscrBuf,
    'modele-oni-inscriptions-age-sexe.xlsx'
  );
  const parsedInscr = parseAgeSexRows(inscrRows, 'inscriptions_age_sexe');
  assert.equal(parsedInscr.items.length, 6);
  assert.equal(parsedInscr.totalQty, 6742614);

  const livrBuf = await buildTemplateWorkbook('livraisons-age-sexe');
  const livrRows = await extractSheetRowsFromBuffer(
    livrBuf,
    'modele-oni-livraisons-age-sexe.xlsx'
  );
  const parsedLivr = parseAgeSexRows(livrRows, 'livraisons_age_sexe');
  assert.equal(parsedLivr.items.length, 6);
  assert.equal(parsedLivr.totalQty, 6052557);
});

test('extractSheetRowsFromBuffer auto-detects headers below leading title banner rows in xlsx and csv', async () => {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet('Export');
  sheet.addRow(['OFFICE NATIONAL D IDENTIFICATION — RAPPORT MENSUEL']);
  sheet.addRow([]);
  sheet.addRow(['trancher_age', 'sexe', 'quantite']);
  sheet.addRow(['65 ans et +', 'Femme', 1200]);
  sheet.addRow(['moins de 18', 'Homme', 400]);

  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  const rows = await extractSheetRowsFromBuffer(buf, 'banner-age-sexe.xlsx');
  const parsed = parseAgeSexRows(rows, 'livraisons_age_sexe');
  assert.equal(parsed.totalFemme, 1200);
  assert.equal(parsed.totalHomme, 400);
  assert.ok(parsed.items.some((i) => i.ageGroup === '65+'));
  assert.ok(parsed.items.some((i) => i.ageGroup === '<18'));

  assert.equal(canonicalizeAgeGroup('65 ans et +'), '65+');
  assert.equal(canonicalizeAgeGroup('< 18'), '<18');
  assert.equal(canonicalizeCommune('Chili'), 'CHILI');
  assert.equal(canonicalizeCommune('Brésil'), 'BRESIL');
});

