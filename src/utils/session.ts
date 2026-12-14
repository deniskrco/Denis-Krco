const SESSION_STORAGE_KEY = 'curbfree_session_token';

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'server-session-placeholder';
  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.length >= 16) {
      return existing;
    }
    const created = generateUuid();
    window.localStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return generateUuid();
  }
}

export function calculateDistanceMeters(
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
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatMinutesAgo(isoDate: string, nowMs: number): string {
  const diffMs = Math.max(0, nowMs - new Date(isoDate).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins === 1) return '1m ago';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function formatSerbianElapsed(timestampMs: number, nowMs: number): string {
  if (!Number.isFinite(timestampMs)) return 'upravo sada';
  const diffMs = Math.max(0, nowMs - timestampMs);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'upravo sada';
  if (mins < 60) return `pre ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `pre ${hrs} h`;
  const days = Math.floor(hrs / 24);
  return `pre ${days} d`;
}

export function formatSerbianUpdatedAgo(isoDate: string | null | undefined, nowMs: number): string {
  if (!isoDate) return 'Ažurirano upravo sada';
  const parsed = new Date(isoDate).getTime();
  if (!Number.isFinite(parsed)) return 'Ažurirano upravo sada';
  return `Ažurirano ${formatSerbianElapsed(parsed, nowMs)}`;
}

export interface TimeDictionaryLike {
  justNow: string;
  minutesAgo: (mins: number) => string;
  hoursAgo: (hrs: number) => string;
  daysAgo: (days: number) => string;
  updatedLabel: (elapsed: string) => string;
}

export function formatElapsedTime(
  timestampMs: number,
  nowMs: number,
  timeDict: TimeDictionaryLike
): string {
  if (!Number.isFinite(timestampMs)) return timeDict.justNow;
  const diffMs = Math.max(0, nowMs - timestampMs);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return timeDict.justNow;
  if (mins < 60) return timeDict.minutesAgo(mins);
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return timeDict.hoursAgo(hrs);
  const days = Math.floor(hrs / 24);
  return timeDict.daysAgo(days);
}

export function formatUpdatedAgo(
  isoDate: string | null | undefined,
  nowMs: number,
  timeDict: TimeDictionaryLike
): string {
  if (!isoDate) return timeDict.updatedLabel(timeDict.justNow);
  const parsed = new Date(isoDate).getTime();
  if (!Number.isFinite(parsed)) return timeDict.updatedLabel(timeDict.justNow);
  return timeDict.updatedLabel(formatElapsedTime(parsed, nowMs, timeDict));
}

export function getRemainingMinutes(expiresAt: string | null, nowMs: number): number | null {
  if (!expiresAt) return null;
  const diff = new Date(expiresAt).getTime() - nowMs;
  if (diff <= 0) return 0;
  return Math.ceil(diff / 60000);
}

export function formatRemainingDuration(minutes: number): string {
  if (minutes >= 60) {
    const hours = Math.ceil(minutes / 60);
    return `${hours}h`;
  }
  return `${minutes}m`;
}

export function getFreshnessRatio(
  expiresAt: string | null,
  nowMs: number,
  totalMs = 45 * 60 * 1000
): number {
  if (!expiresAt) return 1;
  const remaining = new Date(expiresAt).getTime() - nowMs;
  return Math.max(0.25, Math.min(1, remaining / totalMs));
}

export const SAVED_CAR_STORAGE_KEY = 'parkingsabac_saved_car';
const UNLOCKED_VENUES_SESSION_KEY = 'parkingsabac_unlocked_venues';

export interface SavedCarLocation {
  lat: number;
  lng: number;
  savedAt: number;
}

export function readSavedCar(): SavedCarLocation | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SAVED_CAR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedCarLocation>;
    if (
      typeof parsed.lat === 'number' &&
      Number.isFinite(parsed.lat) &&
      typeof parsed.lng === 'number' &&
      Number.isFinite(parsed.lng) &&
      typeof parsed.savedAt === 'number' &&
      Number.isFinite(parsed.savedAt)
    ) {
      return { lat: parsed.lat, lng: parsed.lng, savedAt: parsed.savedAt };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCarLocation(car: SavedCarLocation): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVED_CAR_STORAGE_KEY, JSON.stringify(car));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearSavedCar(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SAVED_CAR_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function readUnlockedVenueSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.sessionStorage.getItem(UNLOCKED_VENUES_SESSION_KEY);
    const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();
  }
}

export function isVenuePinUnlocked(spotId: string): boolean {
  return readUnlockedVenueSet().has(spotId);
}

export function unlockVenuePin(spotId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const set = readUnlockedVenueSet();
    set.add(spotId);
    window.sessionStorage.setItem(UNLOCKED_VENUES_SESSION_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage issues
  }
}

export function lockVenuePin(spotId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const set = readUnlockedVenueSet();
    set.delete(spotId);
    window.sessionStorage.setItem(UNLOCKED_VENUES_SESSION_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage issues
  }
}

export const MY_MESSAGES_STORAGE_KEY = 'parkingsabac_my_messages';

export function readMyMessageIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MY_MESSAGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map((id) => String(id)) : [];
  } catch {
    return [];
  }
}

export function addMyMessageId(messageId: string): string[] {
  const existing = readMyMessageIds();
  if (existing.includes(messageId)) return existing;
  const next = [messageId, ...existing].slice(0, 100);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MY_MESSAGES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  }
  return next;
}
