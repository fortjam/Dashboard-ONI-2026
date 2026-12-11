import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DASHBOARD_TEMPLATES,
  DASHBOARD_TEXT_CATALOG,
  DEFAULT_SECTION_TEXTS,
  DEFAULT_SITE_DESIGN,
  getBodyFontStack,
  getCardRadiusPx,
  getDashboardTemplateMeta,
  isHexColorDark,
  isValidDashboardTemplate,
  isValidHexColor,
  mergeDesignConfig,
  slugifyMenuLabel,
} from './siteConfig';

test('slugifyMenuLabel produces URL-safe slugs and avoids reserved keys', () => {
  assert.equal(slugifyMenuLabel('Procédures & Pièces'), 'procedures-pieces');
  assert.equal(slugifyMenuLabel('Admin'), 'admin-custom');
  assert.equal(slugifyMenuLabel('   '), 'page-oni');
});

test('mergeDesignConfig sanitizes invalid hex colors and preserves valid overrides and templates', () => {
  const merged = mergeDesignConfig({
    appTitle: 'ONI Portail Central',
    dashboardTemplate: 'finovate-dark',
    primaryColor: '#123456',
    sidebarBgColor: 'not-a-color',
    accentColor: '#ff6600',
    fontFamily: 'outfit',
    cardRadius: 'soft',
    builtinMenuLabels: {
      inscriptions: 'Accueil National',
      livraison: '',
      bureaus: 'Centres ONI',
    },
    builtinMenuSubtitles: {
      inscriptions: 'Vue exécutive',
      livraison: '',
      bureaus: 'Points terrain',
    },
    hiddenBuiltinMenus: ['livraison'],
    sectionTexts: {
      ...DEFAULT_SECTION_TEXTS,
      overviewHeroBar: {
        title: 'Enrôlements Nationaux',
        subtitle: 'Par territoire actif',
      },
      livraisonAgeChart: {
        title: '',
        subtitle: 'Pyramide personnalisée',
      },
    },
  });

  assert.equal(merged.appTitle, 'ONI Portail Central');
  assert.equal(merged.dashboardTemplate, 'finovate-dark');
  assert.equal(merged.primaryColor, '#123456');
  assert.equal(merged.sidebarBgColor, DEFAULT_SITE_DESIGN.sidebarBgColor);
  assert.equal(merged.accentColor, '#FF6600');
  assert.equal(merged.fontFamily, 'outfit');
  assert.equal(merged.cardRadius, 'soft');
  assert.equal(merged.builtinMenuLabels.inscriptions, 'Accueil National');
  assert.equal(
    merged.builtinMenuLabels.livraison,
    DEFAULT_SITE_DESIGN.builtinMenuLabels.livraison
  );
  assert.equal(merged.builtinMenuLabels.bureaus, 'Centres ONI');
  assert.equal(merged.builtinMenuSubtitles.inscriptions, 'Vue exécutive');
  assert.equal(merged.builtinMenuSubtitles.livraison, '');
  assert.equal(merged.builtinMenuSubtitles.bureaus, 'Points terrain');
  assert.deepEqual(merged.hiddenBuiltinMenus, ['livraison']);
  assert.equal(merged.sectionTexts.overviewHeroBar.title, 'Enrôlements Nationaux');
  assert.equal(merged.sectionTexts.overviewHeroBar.subtitle, 'Par territoire actif');
  assert.equal(
    merged.sectionTexts.livraisonAgeChart.title,
    DEFAULT_SECTION_TEXTS.livraisonAgeChart.title
  );
  assert.equal(
    merged.sectionTexts.livraisonAgeChart.subtitle,
    'Pyramide personnalisée'
  );
});

test('DASHBOARD_TEXT_CATALOG covers every key in DEFAULT_SECTION_TEXTS', () => {
  const catalogKeys = new Set(DASHBOARD_TEXT_CATALOG.map((item) => item.key));
  for (const key of Object.keys(DEFAULT_SECTION_TEXTS)) {
    assert.equal(
      catalogKeys.has(key as keyof typeof DEFAULT_SECTION_TEXTS),
      true,
      `Missing catalog entry for ${key}`
    );
  }
  assert.equal(catalogKeys.size, Object.keys(DEFAULT_SECTION_TEXTS).length);
});

test('DASHBOARD_TEMPLATES exposes classic + 5 user-designed templates with valid patches', () => {
  assert.equal(DASHBOARD_TEMPLATES.length, 6);
  const ids = new Set(DASHBOARD_TEMPLATES.map((t) => t.id));
  for (const expected of [
    'oni-classic',
    'finovate-dark',
    'fleet-dark',
    'quantro-gold',
    'civic-colorblock',
    'donezo-emerald',
  ]) {
    assert.equal(ids.has(expected as typeof DASHBOARD_TEMPLATES[number]['id']), true);
    assert.equal(isValidDashboardTemplate(expected), true);
  }
  assert.equal(isValidDashboardTemplate('unknown-template'), false);
  assert.equal(getDashboardTemplateMeta('finovate-dark').isDark, true);
  assert.equal(getDashboardTemplateMeta('donezo-emerald').isDark, false);
  assert.equal(
    mergeDesignConfig({ dashboardTemplate: 'invalid' as never }).dashboardTemplate,
    'oni-classic'
  );
});

test('isValidHexColor, isHexColorDark, getCardRadiusPx, and getBodyFontStack work as expected', () => {
  assert.equal(isValidHexColor('#000863'), true);
  assert.equal(isValidHexColor('#008'), false);
  assert.equal(isHexColorDark('#071022'), true);
  assert.equal(isHexColorDark('#F8FAFC'), false);
  assert.equal(getCardRadiusPx('sharp'), '6px');
  assert.equal(getCardRadiusPx('soft'), '20px');
  assert.ok(getBodyFontStack('outfit').includes('Outfit'));
});
