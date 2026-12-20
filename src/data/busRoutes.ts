export type BusOperator = 'Duga' | 'Mačva Express';

export type BusDirection = 'outbound' | 'return';

export interface BusStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface BusRoute {
  id: string;
  operator: BusOperator;
  lineCode: string;
  name: string;
  /** Hex accent color for the route polyline, stops, and bus badge */
  color: string;
  stops: BusStop[];
  /**
   * Optional custom road-following polyline coordinates [lat, lng][].
   * When omitted, stop coordinates are connected in order.
   */
  polyline?: Array<[number, number]>;
}

export interface LiveBusPacket {
  busId: string;
  operator: BusOperator;
  lineId: string;
  lineCode: string;
  lineName: string;
  direction: BusDirection;
  lat: number;
  lng: number;
  heading: number;
  updatedAt: number;
}

export const BUS_OPERATORS: readonly BusOperator[] = ['Duga', 'Mačva Express'] as const;

export const BUS_REALTIME_CHANNEL = 'bus-live';
export const BUS_EVENT_LOCATION = 'bus:location';
export const BUS_EVENT_STOP = 'bus:stop';

/** Broadcast GPS updates every 6 seconds (within the 5–10s target window). */
export const BUS_BROADCAST_INTERVAL_MS = 6000;

/** Remove stale bus markers automatically after 3 minutes without updates. */
export const BUS_STALE_TIMEOUT_MS = 3 * 60 * 1000;

// Shared stop coordinates around Šabac (approximate — fine-tune on the map as needed).
const SHARED_STOPS: Record<string, Omit<BusStop, 'id'>> = {
  asSabac: {
    name: 'AS Šabac',
    lat: 44.7506,
    lng: 19.6967,
  },
  centar: {
    name: 'Centar',
    lat: 44.7556,
    lng: 19.6938,
  },
  medicinskaSkola: {
    name: 'Medicinska škola',
    lat: 44.7495,
    lng: 19.6879,
  },
  beliLimovi: {
    name: 'Beli limovi',
    lat: 44.746,
    lng: 19.6795,
  },
  kvantaskaPijaca1: {
    name: 'Kvantaška pijaca 1',
    lat: 44.7408,
    lng: 19.6752,
  },
};

function makeStop(id: string, stop: Omit<BusStop, 'id'>): BusStop {
  return { id, ...stop };
}

/**
 * Starter city and suburban bus routes for Šabac (Duga & Mačva Express).
 * Coordinates are approximate and ready for fine-tuning directly on the map.
 *
 * HOW TO ADD MORE ROUTES LATER:
 * Append a new object to the BUS_ROUTES array below using the exact same shape:
 * {
 *   id: 'operator-unique-route-slug',     // Unique route ID
 *   operator: 'Duga',                     // 'Duga' | 'Mačva Express'
 *   lineCode: 'L-NEW',                    // Short badge code shown on the bus marker & driver shift
 *   name: 'Šabac – Nova lokacija',        // Human-readable line name
 *   color: '#0284c7',                     // Hex color for polyline & stop markers
 *   stops: [
 *     makeStop('new-as', SHARED_STOPS.asSabac),
 *     makeStop('new-centar', SHARED_STOPS.centar),
 *     { id: 'new-end', name: 'Nova lokacija', lat: 44.75, lng: 19.68 },
 *   ],
 * }
 */
export const BUS_ROUTES: BusRoute[] = [
  {
    id: 'duga-centar-letnjikovac',
    operator: 'Duga',
    lineCode: 'L-LET',
    name: 'Centar – Letnjikovac',
    color: '#0284c7',
    stops: [
      makeStop('let-as', SHARED_STOPS.asSabac),
      makeStop('let-centar', SHARED_STOPS.centar),
      makeStop('let-medicinska', SHARED_STOPS.medicinskaSkola),
      makeStop('let-beli-limovi', SHARED_STOPS.beliLimovi),
      makeStop('let-kvantaska', SHARED_STOPS.kvantaskaPijaca1),
      {
        id: 'let-samousluga',
        name: 'Samousluga Letnjikovac',
        lat: 44.7362,
        lng: 19.6705,
      },
      {
        id: 'let-skola',
        name: 'Letnjikovac škola',
        lat: 44.7318,
        lng: 19.6662,
      },
      {
        id: 'let-nikole-tesle',
        name: 'Nikole Tesle (Trafo/Kraj)',
        lat: 44.7278,
        lng: 19.662,
      },
    ],
  },
  {
    id: 'duga-majur-zakica-grm',
    operator: 'Duga',
    lineCode: 'L-MAJ',
    name: 'Šabac – Majur (Žakića grm)',
    color: '#2563eb',
    stops: [
      makeStop('maj-as', SHARED_STOPS.asSabac),
      makeStop('maj-centar', SHARED_STOPS.centar),
      makeStop('maj-beli-limovi', SHARED_STOPS.beliLimovi),
      {
        id: 'maj-zakica-grm',
        name: 'Žakića grm',
        lat: 44.7695,
        lng: 19.658,
      },
    ],
  },
  {
    id: 'macva-jevremovac',
    operator: 'Mačva Express',
    lineCode: 'L-JEV',
    name: 'Šabac – Jevremovac',
    color: '#059669',
    stops: [
      makeStop('jev-as', SHARED_STOPS.asSabac),
      makeStop('jev-centar', SHARED_STOPS.centar),
      makeStop('jev-medicinska', SHARED_STOPS.medicinskaSkola),
      makeStop('jev-kvantaska', SHARED_STOPS.kvantaskaPijaca1),
      {
        id: 'jev-end',
        name: 'Jevremovac',
        lat: 44.7248,
        lng: 19.6902,
      },
    ],
  },
  {
    id: 'macva-macvanski-pricinovic',
    operator: 'Mačva Express',
    lineCode: 'L-MPR',
    name: 'Šabac – Mačvanski Pričinović',
    color: '#0d9488',
    stops: [
      makeStop('mpr-as', SHARED_STOPS.asSabac),
      makeStop('mpr-centar', SHARED_STOPS.centar),
      {
        id: 'mpr-end',
        name: 'Mačvanski Pričinović',
        lat: 44.7875,
        lng: 19.688,
      },
    ],
  },
  {
    id: 'duga-duvaniste',
    operator: 'Duga',
    lineCode: 'L-DUV',
    name: 'Šabac – Duvanište',
    color: '#4f46e5',
    stops: [
      makeStop('duv-as', SHARED_STOPS.asSabac),
      makeStop('duv-centar', SHARED_STOPS.centar),
      {
        id: 'duv-end',
        name: 'Duvanište',
        lat: 44.7445,
        lng: 19.647,
      },
    ],
  },
];

export function getBusRouteById(routeId: string | null | undefined): BusRoute | undefined {
  if (!routeId) return undefined;
  return BUS_ROUTES.find((route) => route.id === routeId);
}

export function getBusOperatorColor(operator: BusOperator): string {
  return operator === 'Duga' ? '#0284c7' : '#059669';
}

export function getOrderedStopsForDirection(
  route: BusRoute,
  direction: BusDirection
): BusStop[] {
  return direction === 'return' ? [...route.stops].reverse() : route.stops;
}

export function getRoutePolylinePositions(
  route: BusRoute,
  direction: BusDirection
): Array<[number, number]> {
  if (route.polyline && route.polyline.length >= 2) {
    return direction === 'return' ? [...route.polyline].reverse() : route.polyline;
  }
  return getOrderedStopsForDirection(route, direction).map((stop) => [stop.lat, stop.lng]);
}

function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * Estimates the nearest upcoming stop along the active direction.
 * Picks the closest stop index and advances to the next stop unless it is the terminus
 * or the bus is still far from the closest stop.
 */
export function findNearestUpcomingStop(
  route: BusRoute | undefined,
  direction: BusDirection,
  lat: number,
  lng: number
): BusStop | null {
  if (!route || route.stops.length === 0) return null;
  const ordered = getOrderedStopsForDirection(route, direction);
  if (ordered.length === 1) return ordered[0];

  let closestIdx = 0;
  let minDistance = Infinity;
  for (let i = 0; i < ordered.length; i += 1) {
    const dist = haversineMeters({ lat, lng }, ordered[i]);
    if (dist < minDistance) {
      minDistance = dist;
      closestIdx = i;
    }
  }

  // If already right at the closest stop (< 120m) and not at the terminus, show the next stop.
  if (minDistance < 120 && closestIdx < ordered.length - 1) {
    return ordered[closestIdx + 1];
  }
  return ordered[closestIdx];
}

/**
 * Computes compass bearing (0–359°) from previous coordinate to next coordinate.
 * Returns null if the points are virtually identical (< 3m apart).
 */
export function computeHeadingDegrees(
  prev: { lat: number; lng: number },
  next: { lat: number; lng: number }
): number | null {
  if (haversineMeters(prev, next) < 3) return null;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const phi1 = toRad(prev.lat);
  const phi2 = toRad(next.lat);
  const dLambda = toRad(next.lng - prev.lng);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const deg = (toDeg(Math.atan2(y, x)) + 360) % 360;
  return Number.isFinite(deg) ? Math.round(deg) : null;
}

export function isValidLiveBusPacket(value: unknown): value is LiveBusPacket {
  if (!value || typeof value !== 'object') return false;
  const p = value as Partial<LiveBusPacket>;
  return (
    typeof p.busId === 'string' &&
    p.busId.trim().length > 0 &&
    (p.operator === 'Duga' || p.operator === 'Mačva Express') &&
    typeof p.lineId === 'string' &&
    p.lineId.trim().length > 0 &&
    typeof p.lineCode === 'string' &&
    p.lineCode.trim().length > 0 &&
    typeof p.lineName === 'string' &&
    (p.direction === 'outbound' || p.direction === 'return') &&
    typeof p.lat === 'number' &&
    Number.isFinite(p.lat) &&
    p.lat >= -90 &&
    p.lat <= 90 &&
    typeof p.lng === 'number' &&
    Number.isFinite(p.lng) &&
    p.lng >= -180 &&
    p.lng <= 180 &&
    typeof p.heading === 'number' &&
    Number.isFinite(p.heading) &&
    typeof p.updatedAt === 'number' &&
    Number.isFinite(p.updatedAt)
  );
}

export function formatBusFreshness(
  updatedAtMs: number,
  nowMs: number,
  labels: {
    justNow: string;
    secondsAgo: (sec: number) => string;
    minutesAgo: (min: number) => string;
  }
): string {
  const diffSec = Math.max(0, Math.floor((nowMs - updatedAtMs) / 1000));
  if (diffSec < 3) return labels.justNow;
  if (diffSec < 60) return labels.secondsAgo(diffSec);
  const mins = Math.floor(diffSec / 60);
  return labels.minutesAgo(mins);
}
