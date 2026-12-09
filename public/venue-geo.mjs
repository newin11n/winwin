export function distanceKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180,
    dlat = rad(b.latitude - a.latitude),
    dlon = rad(b.longitude - a.longitude),
    n =
      Math.sin(dlat / 2) ** 2 +
      Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dlon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(n), Math.sqrt(1 - n));
}
export function project(latitude, longitude, zoom) {
  const n = 256 * 2 ** zoom,
    lat = (Math.min(85.05112878, Math.max(-85.05112878, latitude)) * Math.PI) / 180;
  return {
    x: ((longitude + 180) / 360) * n,
    y: ((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2) * n,
  };
}
export function unproject(x, y, zoom) {
  const n = 256 * 2 ** zoom;
  return {
    longitude: (x / n) * 360 - 180,
    latitude: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI,
  };
}
export function mapPoint(point, center, zoom, width = 1000, height = 650) {
  const p = project(point.latitude, point.longitude, zoom),
    c = project(center.latitude, center.longitude, zoom);
  return { x: p.x - c.x + width / 2, y: p.y - c.y + height / 2 };
}
export function dateThai(n) {
  return new Date(n + 7 * 3600000).toISOString().slice(0, 10);
}
