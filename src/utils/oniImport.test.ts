import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalizeCommune,
  canonicalizeDepartement,
  parseBureauRows,
  parseInscriptionRows,
  parseLivraisonRows,
} from './oniImport';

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
