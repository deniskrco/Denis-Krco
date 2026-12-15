export const NOTIFICATIONS_ENABLED_STORAGE_KEY = 'parkingsabac_notifications_enabled';
export const NOTIFICATIONS_SPOTS_STORAGE_KEY = 'parkingsabac_notifications_spots_enabled';
export const NOTIFICATIONS_CHANGED_EVENT = 'parkingsabac:notifications-changed';

export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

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
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(NOTIFICATIONS_ENABLED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setNotificationsEnabledPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.localStorage.setItem(NOTIFICATIONS_ENABLED_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(NOTIFICATIONS_ENABLED_STORAGE_KEY);
    }
    notifyPreferenceChanged();
  } catch {
    // Ignore storage quota errors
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
      const maybePromise = window.Notification.requestPermission((legacyPerm) => {
        resolve(legacyPerm);
      });
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(resolve).catch(() => resolve(getNotificationPermission() === 'granted' ? 'granted' : 'denied'));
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

export async function showBrowserNotification(
  payload: BrowserNotificationPayload
): Promise<boolean> {
  if (!isNotificationSupported()) return false;
  if (!getNotificationsEnabledPreference()) return false;
  if (getNotificationPermission() !== 'granted') return false;

  const title = payload.title.trim();
  const body = payload.body.trim();
  if (!title) return false;

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, {
          body,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: payload.tag,
          requireInteraction: payload.requireInteraction ?? false,
          data: { url: payload.url ?? '/' },
        });
        return true;
      }
    } catch {
      // Fallback to window.Notification below
    }
  }

  try {
    const notification = new window.Notification(title, {
      body,
      icon: '/icons/icon-192.png',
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
    return true;
  } catch {
    return false;
  }
}
