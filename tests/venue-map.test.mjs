import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { distanceKm, project, unproject, mapPoint, dateThai } from '../public/venue-geo.mjs';
test('map projection round-trips coordinates and local distance is independent of browser timezone', () => {
  const p = { latitude: 13.78, longitude: 100.54 },
    q = { latitude: 13.733, longitude: 100.578 };
  assert.equal(distanceKm(p, p), 0);
  assert(distanceKm(p, q) > 5 && distanceKm(p, q) < 8);
  const pixel = project(p.latitude, p.longitude, 14),
    back = unproject(pixel.x, pixel.y, 14);
  assert(Math.abs(back.latitude - p.latitude) < 1e-9);
  assert(Math.abs(back.longitude - p.longitude) < 1e-9);
  assert.deepEqual(mapPoint(p, p, 14), { x: 500, y: 325 });
  assert.equal(dateThai(Date.parse('2026-10-28T18:00:00Z')), '2026-10-29');
});
test('customer and business shells use distinct controllers and GPS is explicit and stays local', async () => {
  const client = await readFile(new URL('../public/venue-customer.html', import.meta.url), 'utf8'),
    merchant = await readFile(new URL('../public/venue-merchant.html', import.meta.url), 'utf8'),
    js = await readFile(new URL('../public/venue-client.mjs', import.meta.url), 'utf8');
  assert(client.includes('/venue-client.mjs'));
  assert(!client.includes('/venue-merchant.js'));
  assert(merchant.includes('/venue-merchant.js'));
  assert(!merchant.includes('/venue-client.mjs'));
  assert(js.includes('data-allow-location'));
  assert(js.includes('getCurrentPosition'));
  assert(!js.includes('watchPosition'));
  assert(!/localStorage|sessionStorage/.test(js));
  assert(!js.includes("form('apply'"));
  assert(!js.includes('data-workspace'));
});
