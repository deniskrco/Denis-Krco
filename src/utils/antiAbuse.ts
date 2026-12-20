/**
 * Lightweight client-side anti-abuse helpers for Parkingsabac:
 * 1) 60-second cooldowns persisted in localStorage for SOS alerts & parking reports.
 * 2) Šabac bounding-box coordinate validation for GPS updates and parking reports.
 * 3) Admin quick-toggle flag to hide/disable live bus tracking.
 */

export const ACTION_COOLDOWN_MS = 60 * 1000;
const ACTION_COOLDOWNS_STORAGE_KEY = 'parkingsabac_action_cooldowns_v1';

export type CooldownActionKey = 'sos_alert' | 'parking_report';

/**
 * Generous bounding box covering Šabac and surrounding suburban bus routes
 * (Majur, Mačvanski Pričinović, Jevremovac, Letnjikovac, Duvanište, outskirts).
 */
export const SABAC_BOUNDS = {
  minLat: 44.65,
  maxLat: 44.86,
  minLng: 19.53,
  maxLng: 19.84,
} as const;

export const BUS_TRACKING_DISABLED_KEY = 'parkingsabac_bus_tracking_disabled';
export const BUS_TRACKING_TOGGLE_EVENT = 'parkingsabac:bus-tracking-toggle';

export function isWithinSabacBounds(lat: number, lng: number): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= SABAC_BOUNDS.minLat &&
    lat <= SABAC_BOUNDS.maxLat &&
    lng >= SABAC_BOUNDS.minLng &&
    lng <= SABAC_BOUNDS.maxLng
  );
}

export function assertWithinSabacBounds(lat: number, lng: number, errorMessage?: string): void {
  if (!isWithinSabacBounds(lat, lng)) {
    throw new Error(
      errorMessage || 'Koordinate su van područja Šapca. / Coordinates are outside the Šabac area.'
    );
  }
}

function readCooldownMap(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ACTION_COOLDOWNS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, number>;
  } catch {
    return {};
  }
}

function writeCooldownMap(map: Record<string, number>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTION_COOLDOWNS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getCooldownRemainingSeconds(
  actionKey: CooldownActionKey,
  nowMs: number = Date.now(),
  cooldownMs: number = ACTION_COOLDOWN_MS
): number {
  const map = readCooldownMap();
  const lastAt = map[actionKey];
  if (typeof lastAt !== 'number' || !Number.isFinite(lastAt)) return 0;
  const elapsed = nowMs - lastAt;
  if (elapsed >= cooldownMs) return 0;
  return Math.max(1, Math.ceil((cooldownMs - elapsed) / 1000));
}

export function checkActionCooldown(
  actionKey: CooldownActionKey,
  formatErrorMessage?: (remainingSeconds: number) => string,
  cooldownMs: number = ACTION_COOLDOWN_MS
): void {
  const remaining = getCooldownRemainingSeconds(actionKey, Date.now(), cooldownMs);
  if (remaining > 0) {
    throw new Error(
      formatErrorMessage
        ? formatErrorMessage(remaining)
        : `Sačekajte još ${remaining}s pre sledeće prijave. / Please wait ${remaining}s before trying again.`
    );
  }
}

export function recordActionCooldown(
  actionKey: CooldownActionKey,
  nowMs: number = Date.now()
): void {
  const map = readCooldownMap();
  const next: Record<string, number> = {};
  for (const [key, ts] of Object.entries(map)) {
    if (typeof ts === 'number' && nowMs - ts < ACTION_COOLDOWN_MS * 2) {
      next[key] = ts;
    }
  }
  next[actionKey] = nowMs;
  writeCooldownMap(next);
}

export function isBusTrackingDisabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(BUS_TRACKING_DISABLED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setBusTrackingDisabled(disabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (disabled) {
      window.localStorage.setItem(BUS_TRACKING_DISABLED_KEY, '1');
    } else {
      window.localStorage.removeItem(BUS_TRACKING_DISABLED_KEY);
    }
    window.dispatchEvent(new CustomEvent(BUS_TRACKING_TOGGLE_EVENT, { detail: { disabled } }));
  } catch {
    // Ignore storage errors
  }
}
