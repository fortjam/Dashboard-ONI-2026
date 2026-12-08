import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SITE_DESIGN,
  getBodyFontStack,
  getCardRadiusPx,
  isValidHexColor,
  mergeDesignConfig,
  slugifyMenuLabel,
} from './siteConfig';

test('slugifyMenuLabel produces URL-safe slugs and avoids reserved keys', () => {
  assert.equal(slugifyMenuLabel('Procédures & Pièces'), 'procedures-pieces');
  assert.equal(slugifyMenuLabel('Admin'), 'admin-custom');
  assert.equal(slugifyMenuLabel('   '), 'page-oni');
});

test('mergeDesignConfig sanitizes invalid hex colors and preserves valid overrides', () => {
  const merged = mergeDesignConfig({
    appTitle: 'ONI Portail Central',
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
    hiddenBuiltinMenus: ['livraison'],
  });

  assert.equal(merged.appTitle, 'ONI Portail Central');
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
  assert.deepEqual(merged.hiddenBuiltinMenus, ['livraison']);
});

test('isValidHexColor, getCardRadiusPx, and getBodyFontStack work as expected', () => {
  assert.equal(isValidHexColor('#000863'), true);
  assert.equal(isValidHexColor('#008'), false);
  assert.equal(getCardRadiusPx('sharp'), '6px');
  assert.equal(getCardRadiusPx('soft'), '20px');
  assert.ok(getBodyFontStack('outfit').includes('Outfit'));
});
