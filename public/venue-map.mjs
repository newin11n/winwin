import { project, unproject, mapPoint } from '/venue-geo.mjs';
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export class VenueMap {
  constructor() {
    this.center = { latitude: 13.75, longitude: 100.55 };
    this.zoom = 12;
    this.area = null;
    this.host = null;
    this.shops = [];
    this.selected = null;
    this.user = null;
    this.failed = false;
  }
  fit(shops) {
    const points = shops.filter((s) => Number.isFinite(s.latitude) && Number.isFinite(s.longitude));
    if (!points.length) return;
    this.center = {
      latitude: points.reduce((n, s) => n + s.latitude, 0) / points.length,
      longitude: points.reduce((n, s) => n + s.longitude, 0) / points.length,
    };
    this.zoom = 16;
    while (
      this.zoom > 5 &&
      points.some((s) => {
        const p = mapPoint(s, this.center, this.zoom);
        return p.x < 80 || p.x > 920 || p.y < 80 || p.y > 570;
      })
    )
      this.zoom--;
    this.area = null;
  }
  bounds() {
    const c = project(this.center.latitude, this.center.longitude, this.zoom);
    return {
      nw: unproject(c.x - 500, c.y - 325, this.zoom),
      se: unproject(c.x + 500, c.y + 325, this.zoom),
    };
  }
  inBounds(s) {
    const b = this.area;
    return (
      !b ||
      (s.latitude <= b.nw.latitude &&
        s.latitude >= b.se.latitude &&
        s.longitude >= b.nw.longitude &&
        s.longitude <= b.se.longitude)
    );
  }
  mount(host, shops, selected, user) {
    this.host = host;
    this.shops = shops;
    this.selected = selected;
    this.user = user;
    this.draw();
  }
  draw() {
    if (!this.host) return;
    const width = 1000,
      height = 650,
      center = project(this.center.latitude, this.center.longitude, this.zoom),
      left = center.x - width / 2,
      top = center.y - height / 2,
      template =
        document.querySelector('meta[name="winwin-map-tiles"]')?.content ||
        'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
    let tiles = '';
    const max = 2 ** this.zoom;
    for (let x = Math.floor(left / 256); x <= Math.floor((left + width) / 256); x++)
      for (let y = Math.floor(top / 256); y <= Math.floor((top + height) / 256); y++) {
        if (y < 0 || y >= max) continue;
        const url = template
          .replace('{z}', this.zoom)
          .replace('{x}', ((x % max) + max) % max)
          .replace('{y}', y);
        if (!url.startsWith('https://tile.openstreetmap.org/')) continue;
        tiles +=
          '<image href="' +
          esc(url) +
          '" x="' +
          (x * 256 - left) +
          '" y="' +
          (y * 256 - top) +
          '" width="256" height="256"/>';
      }
    const pins = this.shops
      .filter((s) => Number.isFinite(s.latitude) && Number.isFinite(s.longitude))
      .map((s, i) => {
        const p = mapPoint(s, this.center, this.zoom);
        if (p.x < 0 || p.x > width || p.y < 0 || p.y > height) return '';
        const selected = s.id === this.selected;
        return (
          '<g class="vm-pin ' +
          (selected ? 'selected' : '') +
          '" data-map-shop="' +
          esc(s.id) +
          '" role="button" tabindex="0" aria-label="' +
          esc(s.name) +
          '"><title>' +
          esc(s.name) +
          '</title><rect x="' +
          (p.x - 28) +
          '" y="' +
          (p.y - 20) +
          '" width="56" height="40" rx="20"/><text x="' +
          p.x +
          '" y="' +
          (p.y + 6) +
          '" text-anchor="middle">' +
          (i + 1) +
          '</text></g>'
        );
      })
      .join('');
    let user = '';
    if (this.user) {
      const p = mapPoint(this.user, this.center, this.zoom);
      if (p.x > 0 && p.x < width && p.y > 0 && p.y < height)
        user =
          '<circle class="vm-user" cx="' +
          p.x +
          '" cy="' +
          p.y +
          '" r="10"><title>ตำแหน่งของคุณ / Your location</title></circle>';
    }
    this.host.innerHTML =
      '<div class="vm-canvas"><svg viewBox="0 0 1000 650" aria-label="แผนที่ร้านค้า / Venue map" role="group"><rect width="1000" height="650" class="vm-base"/><text x="500" y="325" text-anchor="middle" class="vm-offline">แผนที่ถนนกำลังโหลด · หากไม่ขึ้น ยังเลือกหมุดร้านได้</text>' +
      tiles +
      user +
      pins +
      '</svg><div class="vm-controls"><button type="button" data-map="in" aria-label="Zoom in">+</button><button type="button" data-map="out" aria-label="Zoom out">−</button><button type="button" data-map="north" aria-label="Pan north">↑</button><button type="button" data-map="south" aria-label="Pan south">↓</button><button type="button" data-map="west" aria-label="Pan west">←</button><button type="button" data-map="east" aria-label="Pan east">→</button></div><div class="vm-attribution">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Report map issue</a></div></div><button type="button" class="v-map-search" data-map="search">ค้นหาร้านในบริเวณแผนที่นี้ / Search this area</button>';
    this.host.querySelectorAll('image').forEach((i) =>
      i.addEventListener(
        'error',
        () => {
          this.failed = true;
          this.host?.querySelector('.vm-canvas')?.classList.add('vm-unavailable');
        },
        { once: true },
      ),
    );
    this.host.onclick = (e) => {
      const shop = e.target.closest('[data-map-shop]');
      if (shop) {
        this.host.dispatchEvent(
          new CustomEvent('venue-map-select', { bubbles: true, detail: shop.dataset.mapShop }),
        );
        return;
      }
      const key = e.target.closest('[data-map]')?.dataset.map;
      if (!key) return;
      if (key === 'search') {
        this.area = this.bounds();
        this.host.dispatchEvent(new CustomEvent('venue-map-area', { bubbles: true }));
        return;
      }
      if (['in', 'out'].includes(key))
        this.zoom = Math.max(5, Math.min(17, this.zoom + (key === 'in' ? 1 : -1)));
      else {
        const c = project(this.center.latitude, this.center.longitude, this.zoom),
          d = { north: [0, -180], south: [0, 180], west: [-240, 0], east: [240, 0] }[key];
        this.center = unproject(c.x + d[0], c.y + d[1], this.zoom);
      }
      this.draw();
    };
    this.host.onkeydown = (e) => {
      const shop = e.target.closest('[data-map-shop]');
      if (shop && ['Enter', ' '].includes(e.key)) {
        e.preventDefault();
        this.host.dispatchEvent(
          new CustomEvent('venue-map-select', { bubbles: true, detail: shop.dataset.mapShop }),
        );
      }
    };
  }
}
