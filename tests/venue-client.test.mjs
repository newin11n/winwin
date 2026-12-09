import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { distanceKm, dateThai } from '../public/venue-geo.mjs';
test('customer discovery renders only customer tools and location is requested only after explicit consent', async () => {
  const events = {},
    root = {
      innerHTML: '',
      addEventListener: (k, f) => (events[k] = f),
      querySelector: () => null,
    },
    language = { addEventListener: () => {} },
    calls = [];
  let geoCalls = 0;
  const data = {
    demo: true,
    provinces: ['กรุงเทพมหานคร', 'เชียงใหม่'],
    reservations: [],
    shops: [
      {
        id: 's',
        name: 'ตัวอย่างร้าน',
        status: 'approved',
        kind: 'restaurant',
        province: 'กรุงเทพมหานคร',
        zone: 'อารีย์',
        city: 'อารีย์',
        address: 'ตัวอย่าง',
        latitude: 13.78,
        longitude: 100.54,
        cuisine: 'อาหารไทย',
        features: [],
        reviews: [],
        favorite: false,
        slots: [
          {
            id: 'slot',
            startsAt: Date.now() + 86400000,
            endsAt: Date.now() + 90000000,
            capacity: 20,
            remaining: 20,
            closed: false,
            seating: [],
          },
        ],
      },
    ],
  };
  let source = await readFile(new URL('../public/venue-client.mjs', import.meta.url), 'utf8');
  source = source.replace(/^import[^\n]*\n/, '').replace('map:true', 'map:false');
  source += '\nglobalThis.testClient={state,shops,render};';
  const context = {
    console,
    Date,
    Math,
    Number,
    String,
    Set,
    Array,
    Object,
    URLSearchParams,
    crypto: { randomUUID: () => 'test-nonce' },
    distanceKm,
    dateThai,
    location: { pathname: '/demo/venues', search: '' },
    document: { querySelector: (s) => (s === '#venues' ? root : language), documentElement: {} },
    navigator: {
      geolocation: {
        getCurrentPosition: (ok) => {
          geoCalls++;
          ok({ coords: { latitude: 13.781, longitude: 100.541, accuracy: 30 } });
        },
      },
    },
    window: { addEventListener: () => {} },
    fetch: async (url) => {
      calls.push(url);
      return { ok: true, json: async () => data };
    },
    VenueMap: class {
      constructor() {
        this.area = null;
      }
      fit() {}
      inBounds() {
        return true;
      }
    },
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  assert(root.innerHTML.includes('data-search'));
  assert(!root.innerHTML.includes('data-workspace'));
  assert(!root.innerHTML.includes('data-venue="apply"'));
  assert.equal(geoCalls, 0);
  const click = (attribute) =>
    events.click({
      target: { closest: () => ({ dataset: {}, hasAttribute: (n) => n === attribute }) },
    });
  await click('data-near');
  assert(root.innerHTML.includes('data-allow-location'));
  assert.equal(geoCalls, 0);
  await click('data-allow-location');
  assert.equal(geoCalls, 1);
  assert(calls.every((url) => !url.includes('latitude') && !url.includes('longitude')));
  assert.equal(context.testClient.state.filters.sort, 'distance');
});

test('merchant workspace renders business sections without customer search or reservation request forms', async () => {
  const events = {},
    root = { innerHTML: '', addEventListener: (k, f) => (events[k] = f) },
    element = { textContent: '', addEventListener: () => {} };
  const source = await readFile(new URL('../public/venue-merchant.js', import.meta.url), 'utf8'),
    data = {
      demo: true,
      staff: false,
      canModerate: false,
      provinces: ['กรุงเทพมหานคร'],
      reservations: [],
      shops: [
        {
          id: 's',
          name: 'Sample business',
          kind: 'restaurant',
          city: 'Ari',
          address: 'Business address',
          details: 'Venue details for test',
          mine: true,
          status: 'approved',
          province: 'กรุงเทพมหานคร',
          zone: 'Ari',
          latitude: 13.78,
          longitude: 100.54,
          cuisine: 'Thai',
          features: [],
          openingHours: '18:00–22:00',
          publicContact: '',
          profileVersion: 1,
          seating: [],
          slots: [],
          reviews: [],
        },
      ],
    };
  const context = {
    Date,
    Math,
    Number,
    String,
    Set,
    Array,
    Object,
    URLSearchParams,
    location: { pathname: '/demo/merchant', search: '' },
    document: { querySelector: (s) => (s === '#venues' ? root : element), documentElement: {} },
    fetch: async () => ({ ok: true, json: async () => data }),
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  assert(root.innerHTML.includes('data-workspace="slots"'));
  assert(root.innerHTML.includes('data-workspace="seating"'));
  assert(root.innerHTML.includes('merchant-stats'));
  assert(!root.innerHTML.includes('data-venue-search'));
  assert(!root.innerHTML.includes('data-venue="reserve"'));
  await events.click({
    target: {
      closest: (selector) =>
        selector === '[data-workspace]' ? { dataset: { workspace: 'profile' } } : null,
    },
  });
  assert(root.innerHTML.includes('name="province"'));
  assert(root.innerHTML.includes('name="latitude"'));
  assert(!root.innerHTML.includes('data-venue="reserve"'));
});

test('merchant reports, calendar and guest manifest remain scoped to the selected venue', async () => {
  const events = {},
    root = { innerHTML: '', addEventListener: (k, f) => (events[k] = f) },
    element = { textContent: '', addEventListener: () => {} };
  const source = await readFile(new URL('../public/venue-merchant.js', import.meta.url), 'utf8'),
    now = Date.now() + 86400000,
    shop = {
      id: 's',
      name: 'Test venue',
      mine: true,
      status: 'approved',
      province: 'กรุงเทพมหานคร',
      zone: 'Ari',
      reviews: [],
      seating: [],
      slots: [
        {
          id: 'slot1',
          startsAt: now,
          endsAt: now + 3600000,
          capacity: 10,
          remaining: 8,
          closed: false,
        },
      ],
    },
    data = {
      shops: [shop],
      reservations: [
        {
          id: 'OUR-BOOKING',
          shopId: 's',
          startsAt: now,
          party: 2,
          status: 'confirmed',
          seatingZone: '<Outdoor>',
        },
        {
          id: 'FORMULA-BOOKING',
          shopId: 's',
          startsAt: now,
          party: 1,
          status: 'no_show',
          seatingZone: ' =1+1',
        },
        {
          id: 'OTHER-PRIVATE-BOOKING',
          shopId: 'other',
          startsAt: now,
          party: 10,
          status: 'completed',
        },
      ],
    };
  const context = {
    Date,
    Math,
    Number,
    String,
    Set,
    Map,
    Array,
    Object,
    URLSearchParams,
    location: { pathname: '/demo/merchant', search: '' },
    document: { querySelector: (s) => (s === '#venues' ? root : element), documentElement: {} },
    fetch: async () => ({ ok: true, json: async () => data }),
  };
  let exported = '';
  context.Blob = class {
    constructor(parts) {
      exported = parts.join('');
    }
  };
  context.URL = { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} };
  context.setTimeout = (fn) => fn();
  context.document.createElement = () => ({ click() {} });
  vm.createContext(context);
  vm.runInContext(source, context);
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  const open = async (workspace) =>
    events.click({
      target: { closest: (s) => (s === '[data-workspace]' ? { dataset: { workspace } } : null) },
    });
  await open('guests');
  assert(root.innerHTML.includes('OUR-BOOKING'));
  assert(!root.innerHTML.includes('OTHER-PRIVATE-BOOKING'));
  assert(root.innerHTML.includes('&lt;Outdoor&gt;'));
  assert(!root.innerHTML.includes('data-venue="change"'));
  await open('reports');
  assert(root.innerHTML.includes('data-export'));
  assert(!root.innerHTML.includes('OTHER-PRIVATE-BOOKING'));
  assert(root.innerHTML.includes('<progress'));
  await events.click({ target: { closest: (s) => (s === '[data-export]' ? {} : null) } });
  assert(exported.includes('OUR-BOOKING'));
  assert(!exported.includes('OTHER-PRIVATE-BOOKING'));
  assert(exported.includes("' =1+1"));
  await open('calendar');
  assert(root.innerHTML.includes('data-day='));
  assert(root.innerHTML.includes('max="10" value="2"'));
  assert(!root.innerHTML.includes('style='));
});
