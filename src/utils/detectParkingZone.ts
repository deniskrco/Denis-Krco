import type { Polygon, Position } from 'geojson';
import { SABAC_ZONES_GEOJSON } from '../data/sabacZonesGeoJson';
import type { ParkingZoneId } from './sabacZones';

function isPointInRing(point: Position, ring: Position[]): boolean {
  const [x, y] = point;
  let inside = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];

    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;

    if (intersects) inside = !inside;
  }

  return inside;
}

function isPointInPolygon(point: Position, polygon: Polygon): boolean {
  const rings = polygon.coordinates;
  if (!rings.length) return false;

  if (!isPointInRing(point, rings[0])) return false;

  for (let i = 1; i < rings.length; i++) {
    if (isPointInRing(point, rings[i])) return false;
  }

  return true;
}

const PRIORITY: Record<Exclude<ParkingZoneId, 'free'>, number> = {
  red: 1,
  yellow: 2,
  blue: 3,
  green: 4,
};

export function detectSabacParkingZone(lat: number, lng: number): ParkingZoneId {
  const testPoint: Position = [lng, lat];

  const sortedFeatures = [...SABAC_ZONES_GEOJSON.features].sort(
    (a, b) => PRIORITY[a.properties.zoneId] - PRIORITY[b.properties.zoneId]
  );

  for (const feature of sortedFeatures) {
    if (isPointInPolygon(testPoint, feature.geometry)) {
      return feature.properties.zoneId;
    }
  }

  return 'free';
}
