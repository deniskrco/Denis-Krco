import { APP_LOGO_SVG_DATA_URI } from '../components/AppLogo';

export const SW_TELEMETRY_DB_NAME = 'parkingsabac_sw_telemetry';
export const SW_TELEMETRY_DB_VERSION = 1;
export const SW_TELEMETRY_STORE_NAME = 'push_stats';
export const SW_TELEMETRY_RECORD_KEY = 'latest';

export interface SwPushTelemetry {
  lastPushAt: number | null;
  pushCount: number;
  payloadPreview: string | null;
  plateHash: string | null;
}

const EMPTY_TELEMETRY: SwPushTelemetry = {
  lastPushAt: null,
  pushCount: 0,
  payloadPreview: null,
  plateHash: null,
};

function openTelemetryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = indexedDB.open(SW_TELEMETRY_DB_NAME, SW_TELEMETRY_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SW_TELEMETRY_STORE_NAME)) {
        db.createObjectStore(SW_TELEMETRY_STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function readSwPushTelemetry(): Promise<SwPushTelemetry> {
  let db: IDBDatabase | null = null;
  try {
    db = await openTelemetryDb();
    return await new Promise<SwPushTelemetry>((resolve) => {
      const tx = db!.transaction(SW_TELEMETRY_STORE_NAME, 'readonly');
      const store = tx.objectStore(SW_TELEMETRY_STORE_NAME);
      const req = store.get(SW_TELEMETRY_RECORD_KEY);

      req.onsuccess = () => {
        const value = req.result as Partial<SwPushTelemetry> | undefined;
        if (!value || typeof value !== 'object') {
          resolve({ ...EMPTY_TELEMETRY });
          return;
        }
        resolve({
          lastPushAt: typeof value.lastPushAt === 'number' ? value.lastPushAt : null,
          pushCount:
            typeof value.pushCount === 'number' && Number.isFinite(value.pushCount)
              ? value.pushCount
              : 0,
          payloadPreview:
            typeof value.payloadPreview === 'string' && value.payloadPreview.trim()
              ? value.payloadPreview
              : null,
          plateHash:
            typeof value.plateHash === 'string' && value.plateHash.trim()
              ? value.plateHash
              : null,
        });
      };

      req.onerror = () => resolve({ ...EMPTY_TELEMETRY });
      tx.onabort = () => resolve({ ...EMPTY_TELEMETRY });
    });
  } catch {
    return { ...EMPTY_TELEMETRY };
  } finally {
    db?.close();
  }
}

export async function clearSwPushTelemetry(): Promise<void> {
  let db: IDBDatabase | null = null;
  try {
    db = await openTelemetryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(SW_TELEMETRY_STORE_NAME, 'readwrite');
      const store = tx.objectStore(SW_TELEMETRY_STORE_NAME);
      store.delete(SW_TELEMETRY_RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear telemetry'));
      tx.onabort = () => reject(tx.error ?? new Error('Telemetry clear aborted'));
    });
  } finally {
    db?.close();
  }
}

export interface LocalSwTestResult {
  ok: boolean;
  usedFallback: boolean;
  error: string | null;
}

export async function sendLocalSwTestNotification(params: {
  title: string;
  body: string;
}): Promise<LocalSwTestResult> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, usedFallback: false, error: 'Notifications API unsupported' };
  }
  if (Notification.permission !== 'granted') {
    return {
      ok: false,
      usedFallback: false,
      error: `Notification.permission is "${Notification.permission}"`,
    };
  }
  if (!('serviceWorker' in navigator)) {
    return { ok: false, usedFallback: false, error: 'Service Worker unsupported' };
  }

  let registration: ServiceWorkerRegistration | undefined;
  try {
    registration = await navigator.serviceWorker.getRegistration();
    if (!registration) {
      registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Service Worker not active (timeout)')), 3000)
        ),
      ]);
    }
  } catch (err) {
    return {
      ok: false,
      usedFallback: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }

  if (!registration || !registration.active) {
    return {
      ok: false,
      usedFallback: false,
      error: 'No active Service Worker registration found',
    };
  }

  const tag = `parkingsabac-local-sw-test-${Date.now()}`;
  try {
    await registration.showNotification(params.title, {
      body: params.body,
      icon: APP_LOGO_SVG_DATA_URI,
      badge: APP_LOGO_SVG_DATA_URI,
      tag,
      requireInteraction: true,
      data: { url: '/' },
    });
    return { ok: true, usedFallback: false, error: null };
  } catch (primaryErr) {
    const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
    try {
      await registration.showNotification(params.title, { body: params.body });
      return { ok: true, usedFallback: true, error: primaryMsg };
    } catch (fallbackErr) {
      const fallbackMsg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
      return {
        ok: false,
        usedFallback: true,
        error: `${primaryMsg} | fallback: ${fallbackMsg}`,
      };
    }
  }
}
