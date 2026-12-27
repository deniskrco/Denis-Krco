import { APP_LOGO_SVG_DATA_URI } from '../components/AppLogo';

export const NOTIFICATIONS_ENABLED_STORAGE_KEY = 'parkingsabac_notifications_enabled';
export const NOTIFICATIONS_SPOTS_STORAGE_KEY = 'parkingsabac_notifications_spots_enabled';
export const NOTIFICATIONS_SOS_STORAGE_KEY = 'parkingsabac_notifications_sos_enabled';
export const NOTIFICATIONS_OSI_STORAGE_KEY = 'parkingsabac_notifications_osi_enabled';
export const NOTIFICATIONS_ZONES_STORAGE_KEY = 'parkingsabac_notifications_zones_enabled';
export const NOTIFICATIONS_TRAFFIC_STORAGE_KEY = 'parkingsabac_notifications_traffic_enabled';
export const NOTIFICATIONS_CHANGED_EVENT = 'parkingsabac:notifications-changed';

export type NotificationCategory = 'sos' | 'osi' | 'zones' | 'traffic';

export type NotificationCategoryPreferences = Record<NotificationCategory, boolean>;

export const NOTIFICATION_CATEGORY_STORAGE_KEYS: Record<NotificationCategory, string> = {
  sos: NOTIFICATIONS_SOS_STORAGE_KEY,
  osi: NOTIFICATIONS_OSI_STORAGE_KEY,
  zones: NOTIFICATIONS_ZONES_STORAGE_KEY,
  traffic: NOTIFICATIONS_TRAFFIC_STORAGE_KEY,
};

export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

export type NotificationDeliveryVia =
  | 'service_worker'
  | 'window_notification'
  | 'unsupported'
  | 'disabled'
  | 'category_disabled'
  | 'permission_not_granted'
  | 'empty_title'
  | 'error';

export interface NotificationDeliveryResult {
  ok: boolean;
  via: NotificationDeliveryVia;
  error?: string;
}

// Session-only fallback for private/Incognito browsers where localStorage throws
let memoryMasterEnabled: boolean | null = null;
const memoryCategoryPrefs: Partial<NotificationCategoryPreferences> = {};

function safeReadStorageItem(key: string): string | null | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return undefined;
  }
}

function safeWriteStorageItem(key: string, value: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function notifyPreferenceChanged(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED_EVENT));
  } catch {
    // Ignore event errors
  }
}

export function isNotificationSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'Notification' in window && typeof window.Notification !== 'undefined';
}

export function getNotificationPermission(): BrowserNotificationPermission {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return window.Notification.permission;
  } catch {
    return 'unsupported';
  }
}

/**
 * Returns whether the user's app-level master notification toggle is ON.
 * Never treats missing localStorage key as "blocked" or "off" when browser
 * permission is granted.
 */
export function getNotificationsEnabledPreference(): boolean {
  if (getNotificationPermission() !== 'granted') return false;
  const raw = safeReadStorageItem(NOTIFICATIONS_ENABLED_STORAGE_KEY);
  if (raw === undefined) {
    // Storage unavailable (e.g. Incognito/private mode): use session memory or default ON
    return memoryMasterEnabled ?? true;
  }
  if (raw === null) {
    // No key stored yet while browser permission is granted -> default ON
    return memoryMasterEnabled ?? true;
  }
  return raw !== '0';
}

export function setNotificationsEnabledPreference(enabled: boolean): void {
  if (enabled && getNotificationPermission() !== 'granted') {
    return;
  }
  memoryMasterEnabled = enabled;
  safeWriteStorageItem(NOTIFICATIONS_ENABLED_STORAGE_KEY, enabled ? '1' : '0');
  notifyPreferenceChanged();
}

export function getNotificationCategoryPreference(category: NotificationCategory): boolean {
  const key = NOTIFICATION_CATEGORY_STORAGE_KEYS[category];
  const raw = safeReadStorageItem(key);

  if (raw === undefined) {
    return memoryCategoryPrefs[category] ?? true;
  }
  if (raw !== null) {
    return raw !== '0';
  }

  // Backward compatibility for OSI/spots toggle
  if (category === 'osi') {
    const legacyRaw = safeReadStorageItem(NOTIFICATIONS_SPOTS_STORAGE_KEY);
    if (legacyRaw !== undefined && legacyRaw !== null) {
      return legacyRaw !== '0';
    }
  }

  return memoryCategoryPrefs[category] ?? true;
}

export function setNotificationCategoryPreference(
  category: NotificationCategory,
  enabled: boolean
): void {
  memoryCategoryPrefs[category] = enabled;
  safeWriteStorageItem(NOTIFICATION_CATEGORY_STORAGE_KEYS[category], enabled ? '1' : '0');
  if (category === 'osi') {
    safeWriteStorageItem(NOTIFICATIONS_SPOTS_STORAGE_KEY, enabled ? '1' : '0');
  }
  notifyPreferenceChanged();
}

export function getAllNotificationCategoryPreferences(): NotificationCategoryPreferences {
  return {
    sos: getNotificationCategoryPreference('sos'),
    osi: getNotificationCategoryPreference('osi'),
    zones: getNotificationCategoryPreference('zones'),
    traffic: getNotificationCategoryPreference('traffic'),
  };
}

export function getSpotNotificationsEnabledPreference(): boolean {
  return getNotificationCategoryPreference('osi');
}

export function setSpotNotificationsEnabledPreference(enabled: boolean): void {
  setNotificationCategoryPreference('osi', enabled);
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (!isNotificationSupported()) return 'unsupported';

  try {
    const current = window.Notification.permission;
    if (current === 'granted' || current === 'denied') {
      return current;
    }

    const result = await new Promise<NotificationPermission>((resolve) => {
      let settled = false;
      const done = (value: NotificationPermission) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const maybePromise = window.Notification.requestPermission((legacyPerm) => {
        done(legacyPerm);
      });
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(done).catch(() => {
          const actual = getNotificationPermission();
          done(actual === 'unsupported' ? 'default' : actual);
        });
      }
    });
    return result;
  } catch {
    return getNotificationPermission();
  }
}

export interface BrowserNotificationPayload {
  title: string;
  body: string;
  tag?: string;
  url?: string;
  requireInteraction?: boolean;
  category?: NotificationCategory;
}

export async function showBrowserNotificationDetailed(
  payload: BrowserNotificationPayload
): Promise<NotificationDeliveryResult> {
  if (!isNotificationSupported()) {
    return { ok: false, via: 'unsupported' };
  }
  // Always verify real browser permission first
  if (getNotificationPermission() !== 'granted') {
    return { ok: false, via: 'permission_not_granted' };
  }
  // Always verify app master switch
  if (!getNotificationsEnabledPreference()) {
    return { ok: false, via: 'disabled' };
  }
  // Always verify per-category toggle when specified
  if (payload.category && !getNotificationCategoryPreference(payload.category)) {
    return { ok: false, via: 'category_disabled' };
  }

  const title = payload.title.trim();
  const body = payload.body.trim();
  if (!title) {
    return { ok: false, via: 'empty_title' };
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration?.active && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, {
          body,
          icon: APP_LOGO_SVG_DATA_URI,
          badge: APP_LOGO_SVG_DATA_URI,
          tag: payload.tag,
          requireInteraction: payload.requireInteraction ?? false,
          data: { url: payload.url ?? '/' },
        });
        return { ok: true, via: 'service_worker' };
      }
    } catch {
      // Fallback to window.Notification below
    }
  }

  try {
    const notification = new window.Notification(title, {
      body,
      icon: APP_LOGO_SVG_DATA_URI,
      tag: payload.tag,
      requireInteraction: payload.requireInteraction ?? false,
    });
    notification.onclick = () => {
      try {
        window.focus();
        notification.close();
      } catch {
        // Ignore window focus errors
      }
    };
    return { ok: true, via: 'window_notification' };
  } catch (err: unknown) {
    return {
      ok: false,
      via: 'error',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function showBrowserNotification(
  payload: BrowserNotificationPayload
): Promise<boolean> {
  const res = await showBrowserNotificationDetailed(payload);
  return res.ok;
}
