import type { FeatureCollection, Polygon } from 'geojson';
import type { ParkingZoneId } from '../utils/sabacZones';

export interface SabacZoneProperties {
  zoneId: Exclude<ParkingZoneId, 'free'>;
  name: string;
  color: string;
}

export const SABAC_ZONES_GEOJSON: FeatureCollection<Polygon, SabacZoneProperties> = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        zoneId: 'red',
        name: 'Crvena zona',
        color: '#e11d48',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [19.6905, 44.7565],
            [19.6965, 44.7565],
            [19.6965, 44.7525],
            [19.6905, 44.7525],
            [19.6905, 44.7565],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {
        zoneId: 'yellow',
        name: 'Žuta zona',
        color: '#f59e0b',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [19.685, 44.760],
            [19.701, 44.760],
            [19.701, 44.749],
            [19.685, 44.749],
            [19.685, 44.760],
          ],
        ],
      },
    },
  ],
};
