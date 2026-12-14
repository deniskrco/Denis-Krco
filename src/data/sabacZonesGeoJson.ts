import type { FeatureCollection, Polygon } from 'geojson';
import type { ParkingZoneId } from '../utils/sabacZones';

export interface SabacZoneProperties {
  zoneId: Exclude<ParkingZoneId, 'free'>;
  name: string;
  color: string;
}

// Parking zones layer disabled for Šabac map view
export const SABAC_ZONES_GEOJSON: FeatureCollection<Polygon, SabacZoneProperties> = {
  type: 'FeatureCollection',
  features: [],
};
