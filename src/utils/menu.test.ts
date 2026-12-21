import test from 'node:test';
import assert from 'node:assert/strict';
import { MENU_ITEMS } from '../data/menu';
import { RESTAURANT_CONFIG } from '../config/restaurant';
import {
  buildDirectionsHref,
  filterMenuItems,
  formatInr,
  formatTelHref,
  getFeaturedMenuItems,
  parsePriceInr,
  resolveExternalAction,
} from './menu';

test('preserves all 11 supplied menu item names verbatim and sets INR rates', () => {
  const expectedNames = [
    'Farm House Pizza',
    'Veg Lasagna Pasta',
    'Cheese Nachos',
    'Crispy Chilli Mushroom Tacos',
    'Black Currant Shake',
    'Red Velvet Pastery',
    'Exotic Garlic Bread',
    'Veg Club Sandwich',
    'Rish Brownie',
    'Chocolava',
    'Masala Fries',
  ];

  assert.equal(MENU_ITEMS.length, 11);
  assert.deepEqual(
    MENU_ITEMS.map((item) => item.name),
    expectedNames,
  );
  for (const item of MENU_ITEMS) {
    assert.ok(item.price && /^₹\d+/.test(item.price), `Missing INR price for ${item.name}`);
    assert.ok(parsePriceInr(item.price) > 0);
    assert.equal(item.description, null);
  }
  assert.equal(formatInr(747), '₹747');
});

test('filters menu items case-insensitively and trims whitespace', () => {
  assert.equal(filterMenuItems(MENU_ITEMS, '').length, 11);
  assert.equal(filterMenuItems(MENU_ITEMS, '   ').length, 11);

  const pastaMatches = filterMenuItems(MENU_ITEMS, '  pasta ');
  assert.deepEqual(
    pastaMatches.map((m) => m.name),
    ['Veg Lasagna Pasta'],
  );

  const brownieMatches = filterMenuItems(MENU_ITEMS, 'Rish');
  assert.deepEqual(
    brownieMatches.map((m) => m.name),
    ['Rish Brownie'],
  );

  assert.equal(filterMenuItems(MENU_ITEMS, 'Nonexistent Dish').length, 0);
});

test('returns 5 featured highlight items with illustrative imagery', () => {
  const featured = getFeaturedMenuItems(MENU_ITEMS);
  assert.equal(featured.length, 5);
  for (const item of featured) {
    assert.ok(item.illustrativeImageUrl);
    assert.ok(item.illustrativeImageAlt);
  }
});

test('formats phone number into valid tel href', () => {
  assert.equal(formatTelHref(RESTAURANT_CONFIG.phoneDisplay), 'tel:+916239292099');
});

test('resolves external URLs cleanly between placeholder and configured states', () => {
  assert.deepEqual(resolveExternalAction(null), {
    isConfigured: false,
    href: null,
  });
  assert.deepEqual(resolveExternalAction('   '), {
    isConfigured: false,
    href: null,
  });
  assert.deepEqual(resolveExternalAction('https://order.example.com'), {
    isConfigured: true,
    href: 'https://order.example.com',
  });
});

test('builds working address-based map link when verified map URL is not yet supplied', () => {
  const fallback = buildDirectionsHref(
    null,
    RESTAURANT_CONFIG.name,
    RESTAURANT_CONFIG.address,
  );
  assert.equal(fallback.isVerified, false);
  assert.ok(fallback.href.startsWith('https://www.google.com/maps/search/?api=1&query='));
  assert.ok(fallback.href.includes('Golden%20Crust'));
  assert.ok(fallback.href.includes('143521'));

  const verified = buildDirectionsHref(
    'https://maps.app.goo.gl/example',
    RESTAURANT_CONFIG.name,
    RESTAURANT_CONFIG.address,
  );
  assert.deepEqual(verified, {
    href: 'https://maps.app.goo.gl/example',
    isVerified: true,
  });
});
