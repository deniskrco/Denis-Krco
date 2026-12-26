import { SABAC_STOPS } from '../data/busRoutes';
import type { ParkingSpot, SpotStatus } from '../types/parking';

export type TrafficLevel = 'free' | 'slow' | 'jam';

export interface ActiveTrafficSegment {
  id: string;
  name: string;
  positions: Array<[number, number]>;
  level: TrafficLevel;
  color: string;
  reportCount: number;
}

export const TRAFFIC_COLORS: Record<TrafficLevel, string> = {
  free: '#16a34a',
  slow: '#f97316',
  jam: '#dc2626',
};

export const TRAFFIC_ZONE_BY_LEVEL: Record<TrafficLevel, string> = {
  free: 'traffic_free',
  slow: 'traffic_slow',
  jam: 'traffic_jam',
};

/**
 * Compatible with the existing public.parking_spots CHECK constraint
 * (no schema migration required).
 */
export const TRAFFIC_STATUS_BY_LEVEL: Record<TrafficLevel, SpotStatus> = {
  free: 'free_now',
  slow: 'roadworks',
  jam: 'do_not_park',
};

/** Automatic expiration for traffic reports: 40 minutes (within 30–45 min target). */
export const TRAFFIC_REPORT_TTL_MS = 40 * 60 * 1000;

/** If a user reports traffic within 120m of an existing traffic report, UPDATE it instead of inserting. */
export const TRAFFIC_UPDATE_RADIUS_METERS = 120;

export const GOOGLE_MAPS_LIVE_TRAFFIC_URL =
  'https://www.google.com/maps/@44.7556,19.6933,14z/data=!5m1!1e1';

export function getTrafficLabel(level: TrafficLevel, lang: 'sr' | 'en' = 'sr'): string {
  if (lang === 'en') {
    if (level === 'jam') return 'Standstill';
    if (level === 'slow') return 'Slow';
    return 'Free';
  }
  if (level === 'jam') return 'Zastoj';
  if (level === 'slow') return 'Usporeno';
  return 'Slobodno';
}

export function isTrafficReport(
  spot: Pick<ParkingSpot, 'zone' | 'title'> | null | undefined
): boolean {
  if (!spot) return false;
  const zone = (spot.zone ?? '').trim().toLowerCase();
  if (zone === 'traffic_free' || zone === 'traffic_slow' || zone === 'traffic_jam') {
    return true;
  }
  const title = (spot.title ?? '').trim().toLowerCase();
  return title.startsWith('saobraćaj:') || title.startsWith('saobracaj:');
}

export function getTrafficLevelFromSpot(
  spot: Pick<ParkingSpot, 'zone' | 'title' | 'status'>
): TrafficLevel | null {
  const zone = (spot.zone ?? '').trim().toLowerCase();
  if (zone === 'traffic_jam') return 'jam';
  if (zone === 'traffic_slow') return 'slow';
  if (zone === 'traffic_free') return 'free';

  const title = (spot.title ?? '').trim().toLowerCase();
  if (title.startsWith('saobraćaj:') || title.startsWith('saobracaj:')) {
    if (title.includes('zastoj')) return 'jam';
    if (title.includes('usporeno')) return 'slow';
    if (title.includes('slobodno')) return 'free';
  }

  return null;
}

export function getTrafficLocationNote(spot: Pick<ParkingSpot, 'description'>): string {
  return (spot.description ?? '').trim();
}

export function getTrafficRemainingMinutes(
  spot: Pick<ParkingSpot, 'updated_at' | 'updatedAt' | 'createdAt'>,
  nowMs: number
): number {
  const baseMs = new Date(spot.updated_at || spot.updatedAt || spot.createdAt).getTime();
  if (!Number.isFinite(baseMs)) return 40;
  const remainingMs = baseMs + TRAFFIC_REPORT_TTL_MS - nowMs;
  if (remainingMs <= 0) return 0;
  return Math.max(1, Math.ceil(remainingMs / 60_000));
}

export function buildTrafficTitle(level: TrafficLevel, note?: string): string {
  const label = getTrafficLabel(level, 'sr');
  const cleanNote = (note ?? '').trim();
  const raw = cleanNote ? `Saobraćaj: ${label} — ${cleanNote}` : `Saobraćaj: ${label}`;
  return raw.slice(0, 80);
}

interface TrafficCorridor {
  id: string;
  name: string;
  points: Array<[number, number]>;
}

/**
 * Verified Šabac street corridors derived directly from existing OSM stop coordinates
 * in src/data/busRoutes.ts (no external Traffic API keys, no fabricated locations).
 */
const SABAC_TRAFFIC_CORRIDORS: readonly TrafficCorridor[] = [
  {
    id: 'autobuska-pijaca',
    name: 'Autobuska stanica – Pijaca Živinarnik',
    points: [
      [SABAC_STOPS.autobuskaStanicaA.lat, SABAC_STOPS.autobuskaStanicaA.lng],
      [SABAC_STOPS.pijacaZivinarnikA.lat, SABAC_STOPS.pijacaZivinarnikA.lng],
    ],
  },
  {
    id: 'pijaca-bolnica',
    name: 'Pijaca Živinarnik – Bolnica',
    points: [
      [SABAC_STOPS.pijacaZivinarnikA.lat, SABAC_STOPS.pijacaZivinarnikA.lng],
      [SABAC_STOPS.bolnicaA.lat, SABAC_STOPS.bolnicaA.lng],
    ],
  },
  {
    id: 'bolnica-crkva',
    name: 'Bolnica – Pravoslavna crkva',
    points: [
      [SABAC_STOPS.bolnicaA.lat, SABAC_STOPS.bolnicaA.lng],
      [SABAC_STOPS.pravoslavnaCrkvaA.lat, SABAC_STOPS.pravoslavnaCrkvaA.lng],
    ],
  },
  {
    id: 'crkva-medicinska',
    name: 'Pravoslavna crkva – Medicinska škola',
    points: [
      [SABAC_STOPS.pravoslavnaCrkvaA.lat, SABAC_STOPS.pravoslavnaCrkvaA.lng],
      [SABAC_STOPS.medicinskaSkolaA.lat, SABAC_STOPS.medicinskaSkolaA.lng],
    ],
  },
  {
    id: 'medicinska-zeleznicka',
    name: 'Medicinska škola – Železnička stanica',
    points: [
      [SABAC_STOPS.medicinskaSkolaA.lat, SABAC_STOPS.medicinskaSkolaA.lng],
      [SABAC_STOPS.zeleznickaStanicaA.lat, SABAC_STOPS.zeleznickaStanicaA.lng],
    ],
  },
  {
    id: 'crkva-vuka-karadzica',
    name: 'Pravoslavna crkva – Vuka Karadžića',
    points: [
      [SABAC_STOPS.pravoslavnaCrkvaB.lat, SABAC_STOPS.pravoslavnaCrkvaB.lng],
      [SABAC_STOPS.stop13853903761.lat, SABAC_STOPS.stop13853903761.lng],
      [SABAC_STOPS.stop13853903762.lat, SABAC_STOPS.stop13853903762.lng],
    ],
  },
  {
    id: 'vuka-karadzica-poljoprivredna',
    name: 'Vuka Karadžića – Poljoprivredna škola',
    points: [
      [SABAC_STOPS.stop13853903762.lat, SABAC_STOPS.stop13853903762.lng],
      [SABAC_STOPS.poljoprivrednaSkolaA.lat, SABAC_STOPS.poljoprivrednaSkolaA.lng],
    ],
  },
  {
    id: 'poljoprivredna-majur',
    name: 'Poljoprivredna škola – Majur (Centar)',
    points: [
      [SABAC_STOPS.poljoprivrednaSkolaA.lat, SABAC_STOPS.poljoprivrednaSkolaA.lng],
      [SABAC_STOPS.zuckoA.lat, SABAC_STOPS.zuckoA.lng],
      [SABAC_STOPS.majurCentarA.lat, SABAC_STOPS.majurCentarA.lng],
    ],
  },
  {
    id: 'bolnica-letnjikovac',
    name: 'Bolnica – Letnjikovac (Dom)',
    points: [
      [SABAC_STOPS.bolnicaA.lat, SABAC_STOPS.bolnicaA.lng],
      [SABAC_STOPS.stop13853903755.lat, SABAC_STOPS.stop13853903755.lng],
      [SABAC_STOPS.stop13853903763.lat, SABAC_STOPS.stop13853903763.lng],
      [SABAC_STOPS.domA.lat, SABAC_STOPS.domA.lng],
    ],
  },
];

const CORRIDOR_MATCH_RADIUS_METERS = 220;

function distancePointToSegmentMeters(
  lat: number,
  lng: number,
  start: [number, number],
  end: [number, number]
): number {
  const meanLatRad = (((start[0] + end[0]) / 2) * Math.PI) / 180;
  const metersPerLat = 111_132;
  const metersPerLng = 111_320 * Math.cos(meanLatRad);

  const px = (lng - start[1]) * metersPerLng;
  const py = (lat - start[0]) * metersPerLat;
  const dx = (end[1] - start[1]) * metersPerLng;
  const dy = (end[0] - start[0]) * metersPerLat;

  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0) {
    return Math.hypot(px, py);
  }

  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
  return Math.hypot(px - t * dx, py - t * dy);
}

function distancePointToCorridorMeters(
  lat: number,
  lng: number,
  points: Array<[number, number]>
): number {
  let minDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length - 1; i += 1) {
    const dist = distancePointToSegmentMeters(lat, lng, points[i], points[i + 1]);
    if (dist < minDist) {
      minDist = dist;
    }
  }
  return minDist;
}

function normalizeText(value?: string | null): string {
  return (value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const JAM_KEYWORDS = ['zastoj', 'blok', 'zatvoren', 'sudar', 'nezgoda', 'kolaps', 'velika guzv'];
const SLOW_KEYWORDS = ['usporeno', 'guzv', 'kolon', 'radovi', 'srednja', 'policij'];
const FREE_KEYWORDS = ['slobodno', 'prohodno', 'bez guzv'];

function classifySpotTraffic(spot: ParkingSpot): TrafficLevel | null {
  // Explicit user traffic reports take direct priority
  const explicit = getTrafficLevelFromSpot(spot);
  if (explicit) return explicit;

  const text = normalizeText(`${spot.title} ${spot.description}`);

  if (spot.status === 'do_not_park') {
    return 'jam';
  }
  if (JAM_KEYWORDS.some((kw) => text.includes(kw))) {
    return 'jam';
  }

  if (
    spot.status === 'roadworks' ||
    spot.status === 'police' ||
    spot.status === 'no_parking' ||
    spot.status === 'taken'
  ) {
    return 'slow';
  }
  if (SLOW_KEYWORDS.some((kw) => text.includes(kw))) {
    return 'slow';
  }

  if (
    spot.status === 'free_now' ||
    (spot.status === 'venue_parking' && Number(spot.available_spots ?? (spot.isFree ? 1 : 0)) > 0) ||
    FREE_KEYWORDS.some((kw) => text.includes(kw))
  ) {
    return 'free';
  }

  return null;
}

/**
 * Computes active colored road polylines exclusively from real active Supabase reports (`spots`).
 * Corridors with 0 matching active reports are intentionally omitted (no mock/fake lines).
 */
export function computeTrafficSegments(spots: ParkingSpot[]): ActiveTrafficSegment[] {
  if (!spots.length) return [];

  const results: ActiveTrafficSegment[] = [];

  for (const corridor of SABAC_TRAFFIC_CORRIDORS) {
    let jamCount = 0;
    let slowCount = 0;
    let freeCount = 0;
    let explicitJam = 0;
    let explicitSlow = 0;
    let explicitFree = 0;

    for (const spot of spots) {
      if (!Number.isFinite(spot.lat) || !Number.isFinite(spot.lng)) continue;
      const dist = distancePointToCorridorMeters(spot.lat, spot.lng, corridor.points);
      if (dist > CORRIDOR_MATCH_RADIUS_METERS) continue;

      const explicit = getTrafficLevelFromSpot(spot);
      if (explicit) {
        if (explicit === 'jam') explicitJam += 1;
        else if (explicit === 'slow') explicitSlow += 1;
        else explicitFree += 1;
        continue;
      }

      const level = classifySpotTraffic(spot);
      if (level === 'jam') jamCount += 1;
      else if (level === 'slow') slowCount += 1;
      else if (level === 'free') freeCount += 1;
    }

    const explicitTotal = explicitJam + explicitSlow + explicitFree;
    const total = explicitTotal + jamCount + slowCount + freeCount;
    if (total === 0) continue;

    let level: TrafficLevel;
    if (explicitTotal > 0) {
      // Explicit traffic reports override ambient parking status on the same street
      if (explicitJam >= 1) level = 'jam';
      else if (explicitSlow >= 1) level = 'slow';
      else level = 'free';
    } else if (jamCount >= 1 || slowCount >= 3) {
      level = 'jam';
    } else if (slowCount >= 1) {
      level = 'slow';
    } else {
      level = 'free';
    }

    results.push({
      id: corridor.id,
      name: corridor.name,
      positions: corridor.points,
      level,
      color: TRAFFIC_COLORS[level],
      reportCount: total,
    });
  }

  return results;
}
