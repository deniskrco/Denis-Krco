import { APP_LOGO_SVG_DATA_URI } from '../components/AppLogo';

export const NOTIFICATIONS_ENABLED_STORAGE_KEY = 'parkingsabac_notifications_enabled';
export const NOTIFICATIONS_SPOTS_STORAGE_KEY = 'parkingsabac_notifications_spots_enabled';
export const NOTIFICATIONS_CHANGED_EVENT = 'parkingsabac:notifications-changed';

export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

export type NotificationDeliveryVia =
  | 'service_worker'
  | 'window_notification'
  | 'unsupported'
  | 'disabled'
  | 'permission_not_granted'
  | 'empty_title'
  | 'error';

export interface NotificationDeliveryResult {
  ok: boolean;
  via: NotificationDeliveryVia;
  error?: string;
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

export function getNotificationsEnabledPreference(): boolean {
  if (getNotificationPermission() !== 'granted') return false;
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(NOTIFICATIONS_ENABLED_STORAGE_KEY) !== '0';
  } catch {
    // In Incognito/private mode where localStorage is blocked, trust real browser permission
    return true;
  }
}

export function setNotificationsEnabledPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      if (getNotificationPermission() !== 'granted') return;
      window.localStorage.setItem(NOTIFICATIONS_ENABLED_STORAGE_KEY, '1');
    } else {
      window.localStorage.setItem(NOTIFICATIONS_ENABLED_STORAGE_KEY, '0');
    }
    notifyPreferenceChanged();
  } catch {
    // Ignore storage errors (e.g. private browsing / quota exceeded)
  }
}

export function getSpotNotificationsEnabledPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(NOTIFICATIONS_SPOTS_STORAGE_KEY);
    if (raw === null) return true;
    return raw === '1';
  } catch {
    return true;
  }
}

export function setSpotNotificationsEnabledPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIFICATIONS_SPOTS_STORAGE_KEY, enabled ? '1' : '0');
    notifyPreferenceChanged();
  } catch {
    // Ignore storage quota errors
  }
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
}

export async function showBrowserNotificationDetailed(
  payload: BrowserNotificationPayload
): Promise<NotificationDeliveryResult> {
  if (!isNotificationSupported()) {
    return { ok: false, via: 'unsupported' };
  }
  if (getNotificationPermission() !== 'granted') {
    return { ok: false, via: 'permission_not_granted' };
  }
  if (!getNotificationsEnabledPreference()) {
    return { ok: false, via: 'disabled' };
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
