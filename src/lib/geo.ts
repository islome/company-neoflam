export type Coords = { lat: number; lng: number };

/** Straight-line distance in kilometres between two points (haversine). */
export function distanceKm(a: Coords, b: Coords) {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** "0.8", "4.3", "27", "296": one decimal under 10 km, whole kilometres above. */
export function formatKm(km: number) {
  return km < 10 ? km.toFixed(1) : String(Math.round(km));
}
