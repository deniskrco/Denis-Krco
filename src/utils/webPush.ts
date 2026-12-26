import { isSupabaseConfigured, supabase, supabaseHost } from '../lib/supabase';
import {
  getNotificationPermission,
  getNotificationsEnabledPreference,
  isNotificationSupported,
  requestBrowserNotificationPermission,
  setNotificationsEnabledPreference,
} from './browserNotifications';
import { extractErrorMessage } from './networkError';
import {
  getSavedPlateHashes,
  hashPlate,
  normalizePlate,
  normalizePlateHashHex,
  syncSavedPlateHashes,
} from './plateHash';
import { addSosDiagnosticLog, updatePushPipelineStatus } from './sosDiagnostics';

const VAPID_PUBLIC_KEY = (
  (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? ''
).trim();

export function isVapidConfigured(): boolean {
  return VAPID_PUBLIC_KEY.length > 0;
}

export function getPushEndpointHost(endpoint: string | null | undefined): string | null {
  if (!endpoint) return null;
  try {
    return new URL(endpoint).host;
  } catch {
    return endpoint;
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function detectPushPlatform(): string {
  if (typeof navigator === 'undefined') return 'web';
  const ua = navigator.userAgent.toLowerCase();
  const isStandalone =
    (typeof window !== 'undefined' &&
      window.matchMedia?.('(display-mode: standalone)').matches) ||
    Boolean((navigator as unknown as { standalone?: boolean }).standalone);
  if (/iphone|ipad|ipod/.test(ua)) {
    return isStandalone ? 'ios-pwa' : 'ios';
  }
  if (/android/.test(ua)) {
    return isStandalone ? 'android-pwa' : 'android';
  }
  return isStandalone ? 'desktop-pwa' : 'web';
}

function extractSubscriptionPayload(subscription: PushSubscription): {
  endpoint: string;
  p256dh: string;
  auth: string;
} {
  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh || arrayBufferToBase64Url(subscription.getKey('p256dh'));
  const auth = json.keys?.auth || arrayBufferToBase64Url(subscription.getKey('auth'));
  return {
    endpoint: subscription.endpoint,
    p256dh,
    auth,
  };
}

function waitWithTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function ensurePushSubscription(options?: {
  bypassEnabledPref?: boolean;
}): Promise<{
  subscription: PushSubscription | null;
  host: string | null;
  skippedReason?: string;
  error?: string;
}> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { subscription: null, host: null, skippedReason: 'no_browser_context' };
  }
  if (!isNotificationSupported()) {
    updatePushPipelineStatus({
      push: 'PUSH_UNSUPPORTED',
      lastError: 'Notification API unsupported',
    });
    return { subscription: null, host: null, skippedReason: 'notifications_unsupported' };
  }
  const perm = getNotificationPermission();
  if (perm !== 'granted') {
    updatePushPipelineStatus({
      push: 'SUB_SKIPPED',
      lastError: `Notification.permission=${perm} (expected granted)`,
    });
    addSosDiagnosticLog('warn', `[push] SUB_SKIPPED: Notification.permission=${perm}`);
    return { subscription: null, host: null, skippedReason: 'permission_not_granted' };
  }
  if (!options?.bypassEnabledPref && !getNotificationsEnabledPreference()) {
    updatePushPipelineStatus({
      push: 'SUB_SKIPPED',
      lastError: 'parkingsabac_notifications_enabled is not "1"',
    });
    return { subscription: null, host: null, skippedReason: 'notifications_disabled' };
  }
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    updatePushPipelineStatus({
      sw: 'serviceWorker' in navigator ? 'SW_IDLE' : 'SW_UNSUPPORTED',
      push: 'PUSH_UNSUPPORTED',
      lastError: 'ServiceWorker or PushManager unsupported in this browser',
    });
    addSosDiagnosticLog('warn', '[push] PUSH_UNSUPPORTED: missing serviceWorker/PushManager');
    return { subscription: null, host: null, skippedReason: 'push_manager_unsupported' };
  }
  if (!VAPID_PUBLIC_KEY) {
    updatePushPipelineStatus({
      vapid: 'VAPID_MISSING',
      push: 'SUB_SKIPPED',
      lastError: 'VITE_VAPID_PUBLIC_KEY is empty in build env',
    });
    addSosDiagnosticLog(
      'warn',
      '[push] VAPID_MISSING: VITE_VAPID_PUBLIC_KEY is empty — skipping PushManager.subscribe'
    );
    return { subscription: null, host: null, skippedReason: 'missing_vapid_public_key' };
  }

  updatePushPipelineStatus({ vapid: 'VAPID_OK', sw: 'SW_REGISTERING' });

  let registration: ServiceWorkerRegistration | undefined;
  try {
    registration = await navigator.serviceWorker.getRegistration();
    if (!registration) {
      registration = await navigator.serviceWorker.register('/sw.js');
    }
    if (!registration.active) {
      registration = await waitWithTimeout(
        navigator.serviceWorker.ready,
        8000,
        'SW ready timed out after 8s'
      );
    }
    updatePushPipelineStatus({ sw: 'SW_READY' });
  } catch (err: unknown) {
    const msg = extractErrorMessage(err);
    const isTimeout = msg.toLowerCase().includes('timed out');
    updatePushPipelineStatus({
      sw: isTimeout ? 'SW_NOT_READY' : 'SW_ERR',
      push: 'SUB_ERR',
      lastError: `${isTimeout ? 'SW_NOT_READY' : 'SW_ERR'}: ${msg}`,
    });
    addSosDiagnosticLog(
      'warn',
      `[push] ${isTimeout ? 'SW_NOT_READY' : 'SW_ERR'}: ${msg}`
    );
    return { subscription: null, host: null, error: msg };
  }

  try {
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const applicationServerKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }

    const host = getPushEndpointHost(subscription.endpoint);
    updatePushPipelineStatus({
      push: 'SUBSCRIBED',
      endpointHost: host,
      lastError: null,
    });
    addSosDiagnosticLog('info', `[push] SUBSCRIBED endpoint=${host}`);
    return { subscription, host };
  } catch (err: unknown) {
    const msg = extractErrorMessage(err);
    updatePushPipelineStatus({
      push: 'SUB_ERR',
      lastError: `SUB_ERR: ${msg}`,
    });
    addSosDiagnosticLog('warn', `[push] SUB_ERR: PushManager.subscribe failed: ${msg}`);
    return { subscription: null, host: null, error: msg };
  }
}

function markNotificationsEnabledIfGranted(): void {
  if (getNotificationPermission() === 'granted' && !getNotificationsEnabledPreference()) {
    setNotificationsEnabledPreference(true);
    addSosDiagnosticLog('info', '[push] Set parkingsabac_notifications_enabled="1"');
  }
}

async function upsertPushSubscriptionRow(params: {
  plate_hash: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  platform: string;
  endpointHost: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    const err = 'Supabase is not configured';
    updatePushPipelineStatus({ db: 'DB_UPSERT_ERR', lastError: err });
    return { ok: false, error: err };
  }

  const updatedAt = new Date().toISOString();
  const row = {
    plate_hash: params.plate_hash,
    endpoint: params.endpoint,
    p256dh: params.p256dh,
    auth: params.auth,
    platform: params.platform,
    updated_at: updatedAt,
  };
  const shortHash = params.plate_hash.slice(0, 8);

  try {
    const { error } = await client
      .from('push_subscriptions')
      .upsert(row, { onConflict: 'endpoint' });

    if (!error) {
      markNotificationsEnabledIfGranted();
      updatePushPipelineStatus({
        db: 'DB_UPSERT_OK',
        endpointHost: params.endpointHost,
        lastError: null,
      });
      addSosDiagnosticLog(
        'match',
        `[push] DB_UPSERT_OK #${shortHash} endpoint=${params.endpointHost} platform=${params.platform}`
      );
      return { ok: true };
    }

    if (error.code === '42P10' || (error.message || '').toLowerCase().includes('on conflict')) {
      const { data: existing, error: selErr } = await client
        .from('push_subscriptions')
        .select('endpoint')
        .eq('endpoint', params.endpoint)
        .eq('plate_hash', params.plate_hash)
        .maybeSingle();

      if (!selErr && existing) {
        const { error: updErr } = await client
          .from('push_subscriptions')
          .update({
            p256dh: params.p256dh,
            auth: params.auth,
            platform: params.platform,
            updated_at: updatedAt,
          })
          .eq('endpoint', params.endpoint)
          .eq('plate_hash', params.plate_hash);
        if (!updErr) {
          markNotificationsEnabledIfGranted();
          updatePushPipelineStatus({
            db: 'DB_UPSERT_OK',
            endpointHost: params.endpointHost,
            lastError: null,
          });
          addSosDiagnosticLog('match', `[push] DB_UPSERT_OK (updated) #${shortHash}`);
          return { ok: true };
        }
        const errText = `code=${updErr.code || 'none'} msg=${updErr.message}`;
        updatePushPipelineStatus({ db: 'DB_UPSERT_ERR', lastError: errText });
        addSosDiagnosticLog('warn', `[push] DB_UPSERT_ERR (update) #${shortHash} ${errText}`);
        return { ok: false, error: errText };
      }

      const { error: insErr } = await client.from('push_subscriptions').insert(row);
      if (!insErr) {
        markNotificationsEnabledIfGranted();
        updatePushPipelineStatus({
          db: 'DB_UPSERT_OK',
          endpointHost: params.endpointHost,
          lastError: null,
        });
        addSosDiagnosticLog('match', `[push] DB_UPSERT_OK (inserted) #${shortHash}`);
        return { ok: true };
      }
      const errText = `code=${insErr.code || 'none'} msg=${insErr.message}`;
      updatePushPipelineStatus({ db: 'DB_UPSERT_ERR', lastError: errText });
      addSosDiagnosticLog('warn', `[push] DB_UPSERT_ERR (insert) #${shortHash} ${errText}`);
      return { ok: false, error: errText };
    }

    const errText = `host=${supabaseHost || 'unknown'} code=${error.code || 'none'} msg=${error.message}${error.details ? ` details=${error.details}` : ''}`;
    updatePushPipelineStatus({ db: 'DB_UPSERT_ERR', lastError: errText });
    addSosDiagnosticLog('warn', `[push] DB_UPSERT_ERR #${shortHash} ${errText}`);
    return { ok: false, error: errText };
  } catch (err: unknown) {
    const errText = extractErrorMessage(err);
    updatePushPipelineStatus({ db: 'DB_UPSERT_ERR', lastError: errText });
    addSosDiagnosticLog('warn', `[push] DB_UPSERT_ERR (exception) #${shortHash}: ${errText}`);
    return { ok: false, error: errText };
  }
}

export async function syncPushSubscriptionsForSavedPlates(
  plateHashesInput?: Record<string, string>
): Promise<{ synced: number; failed: number; endpointHost: string | null }> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    updatePushPipelineStatus({ db: 'DB_SKIPPED', lastError: 'Supabase not configured' });
    return { synced: 0, failed: 0, endpointHost: null };
  }

  const subRes = await ensurePushSubscription();
  if (!subRes.subscription) {
    return { synced: 0, failed: subRes.error ? 1 : 0, endpointHost: null };
  }

  const keys = extractSubscriptionPayload(subRes.subscription);
  if (!keys.endpoint || !keys.p256dh || !keys.auth) {
    const msg = 'PushSubscription missing p256dh/auth keys';
    updatePushPipelineStatus({ push: 'SUB_ERR', lastError: msg });
    addSosDiagnosticLog('warn', `[push] ${msg}`);
    return { synced: 0, failed: 1, endpointHost: subRes.host };
  }

  const hashMap = plateHashesInput ?? (await syncSavedPlateHashes()) ?? getSavedPlateHashes();
  const uniqueHashes = Array.from(
    new Set(
      Object.values(hashMap)
        .map((h) => normalizePlateHashHex(h))
        .filter((h) => /^[a-f0-9]{64}$/.test(h))
    )
  );

  if (uniqueHashes.length === 0) {
    const msg = 'No saved plate_hash in parkingsabac_my_plate_hashes';
    updatePushPipelineStatus({ plate: 'PLATE_EMPTY', db: 'DB_SKIPPED', lastError: msg });
    addSosDiagnosticLog('warn', `[push] PLATE_EMPTY: ${msg} — save a plate to store push_subscriptions`);
    return { synced: 0, failed: 0, endpointHost: subRes.host };
  }

  updatePushPipelineStatus({ plate: 'PLATE_OK' });

  const platform = detectPushPlatform();
  let synced = 0;
  let failed = 0;

  for (const plate_hash of uniqueHashes) {
    const res = await upsertPushSubscriptionRow({
      plate_hash,
      endpoint: keys.endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      platform,
      endpointHost: subRes.host,
    });
    if (res.ok) synced += 1;
    else failed += 1;
  }

  return { synced, failed, endpointHost: subRes.host };
}

export interface ForceSubscribeResult {
  ok: boolean;
  plate: string;
  plateHashPrefix: string | null;
  vapidStatus: 'VAPID_OK' | 'VAPID_MISSING';
  permission: string;
  endpointHost: string | null;
  step: string;
  error?: string;
}

export async function forceSubscribeAndSavePlate(
  rawPlate: string = 'SA123BA'
): Promise<ForceSubscribeResult> {
  const plate = normalizePlate(rawPlate || 'SA123BA');
  const vapidStatus = VAPID_PUBLIC_KEY ? 'VAPID_OK' : 'VAPID_MISSING';

  let perm = getNotificationPermission();
  if (perm === 'default') {
    perm = await requestBrowserNotificationPermission();
  }
  if (perm !== 'granted') {
    const isIosBrowserTab = detectPushPlatform() === 'ios';
    const err =
      perm === 'denied'
        ? 'Dozvola je blokirana u podešavanjima pregledača. Otvori podešavanja sajta i dozvoli Lokaciju/Obaveštenja.'
        : isIosBrowserTab
          ? 'Za obaveštenja na iPhone-u prvo dodaj aplikaciju na početni ekran (Share -> Add to Home Screen).'
          : perm === 'unsupported'
            ? 'Ovaj pregledač ne podržava sistemska obaveštenja.'
            : 'Dozvola za obaveštenja nije odobrena. Pokušaj ponovo kada budeš spreman.';
    updatePushPipelineStatus({ push: 'SUB_SKIPPED', db: 'DB_SKIPPED', lastError: err });
    addSosDiagnosticLog('warn', `[force:${plate}] PERMISSION_${perm.toUpperCase()}: ${err}`);
    return {
      ok: false,
      plate,
      plateHashPrefix: null,
      vapidStatus,
      permission: perm,
      endpointHost: null,
      step: `PERM_${perm.toUpperCase()}`,
      error: err,
    };
  }

  // Only set localStorage flag to "1" once Notification.permission is "granted"
  setNotificationsEnabledPreference(true);

  if (!VAPID_PUBLIC_KEY) {
    const err = 'VITE_VAPID_PUBLIC_KEY is empty in this build.';
    updatePushPipelineStatus({
      vapid: 'VAPID_MISSING',
      push: 'SUB_SKIPPED',
      db: 'DB_SKIPPED',
      lastError: err,
    });
    addSosDiagnosticLog('warn', `[force:${plate}] VAPID_MISSING — ${err}`);
    return {
      ok: false,
      plate,
      plateHashPrefix: null,
      vapidStatus,
      permission: perm,
      endpointHost: null,
      step: 'VAPID_MISSING',
      error: err,
    };
  }

  let plateHash: string;
  try {
    plateHash = normalizePlateHashHex(await hashPlate(plate));
    updatePushPipelineStatus({ plate: 'PLATE_OK' });
  } catch (err: unknown) {
    const msg = extractErrorMessage(err);
    updatePushPipelineStatus({ plate: 'PLATE_EMPTY', lastError: `HASH_ERR: ${msg}` });
    addSosDiagnosticLog('warn', `[force:${plate}] HASH_ERR: ${msg}`);
    return {
      ok: false,
      plate,
      plateHashPrefix: null,
      vapidStatus,
      permission: perm,
      endpointHost: null,
      step: 'HASH_ERR',
      error: msg,
    };
  }

  const subRes = await ensurePushSubscription({ bypassEnabledPref: true });
  if (!subRes.subscription) {
    return {
      ok: false,
      plate,
      plateHashPrefix: plateHash.slice(0, 8),
      vapidStatus,
      permission: perm,
      endpointHost: null,
      step: subRes.skippedReason || 'SUB_ERR',
      error: subRes.error || subRes.skippedReason,
    };
  }

  const keys = extractSubscriptionPayload(subRes.subscription);
  if (!keys.endpoint || !keys.p256dh || !keys.auth) {
    const msg = 'PushSubscription missing p256dh/auth keys';
    updatePushPipelineStatus({ push: 'SUB_ERR', lastError: msg });
    return {
      ok: false,
      plate,
      plateHashPrefix: plateHash.slice(0, 8),
      vapidStatus,
      permission: perm,
      endpointHost: subRes.host,
      step: 'KEYS_MISSING',
      error: msg,
    };
  }

  const dbRes = await upsertPushSubscriptionRow({
    plate_hash: plateHash,
    endpoint: keys.endpoint,
    p256dh: keys.p256dh,
    auth: keys.auth,
    platform: detectPushPlatform(),
    endpointHost: subRes.host,
  });

  return {
    ok: dbRes.ok,
    plate,
    plateHashPrefix: plateHash.slice(0, 8),
    vapidStatus,
    permission: perm,
    endpointHost: subRes.host,
    step: dbRes.ok ? 'DB_UPSERT_OK' : 'DB_UPSERT_ERR',
    error: dbRes.error,
  };
}

export async function removePushSubscriptionForPlateHash(plateHash: string): Promise<void> {
  const client = supabase;
  const normalizedHash = normalizePlateHashHex(plateHash);
  if (!isSupabaseConfigured || !client || !/^[a-f0-9]{64}$/.test(normalizedHash)) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub?.endpoint) return;

    const { error } = await client
      .from('push_subscriptions')
      .delete()
      .eq('endpoint', sub.endpoint)
      .eq('plate_hash', normalizedHash);

    if (error) {
      addSosDiagnosticLog(
        'warn',
        `[push] delete failed #${normalizedHash.slice(0, 8)} code=${error.code || 'none'} msg=${error.message}`
      );
    }
  } catch {
    // Non-blocking cleanup
  }
}

export interface TriggerSosPushResponse {
  ok: boolean;
  status: number | null;
  endpointHost: string;
  sent?: number;
  failed?: number;
  removed?: number;
  error?: string;
}

export async function triggerSosPushEdgeFunction(params: {
  plate_hash: string;
  alert_id: string;
  message: string;
  plate?: string;
}): Promise<TriggerSosPushResponse> {
  const client = supabase;
  const host = supabaseHost || 'unconfigured';
  if (!isSupabaseConfigured || !client) {
    return { ok: false, status: null, endpointHost: host, error: 'Supabase not configured' };
  }

  const plateHash = normalizePlateHashHex(params.plate_hash);
  const shortHash = plateHash.slice(0, 8);

  try {
    const invokeRes = await client.functions.invoke('send-sos-push', {
      body: {
        plate_hash: plateHash,
        alert_id: params.alert_id,
        message: params.message,
        ...(params.plate ? { plate: params.plate } : {}),
      },
    });

    const maybeResp = (invokeRes as { response?: Response }).response;
    const status = maybeResp?.status ?? (invokeRes.error ? null : 200);

    if (invokeRes.error) {
      let bodyText = '';
      const ctx = (invokeRes.error as { context?: unknown }).context;
      let ctxStatus = status;
      if (ctx && typeof ctx === 'object' && 'status' in ctx) {
        const resp = ctx as Response;
        if (typeof resp.status === 'number') ctxStatus = resp.status;
        if (typeof resp.clone === 'function') {
          try {
            bodyText = (await resp.clone().text()).trim().slice(0, 220);
          } catch {
            bodyText = '';
          }
        }
      }
      const errMsg = `${extractErrorMessage(invokeRes.error)} ${bodyText}`.trim();
      addSosDiagnosticLog(
        'warn',
        `[push-fn] #${shortHash} ${host}/functions/v1/send-sos-push status=${ctxStatus ?? 'ERR'} err=${errMsg}`
      );
      return {
        ok: false,
        status: ctxStatus,
        endpointHost: host,
        error: errMsg,
      };
    }

    const data = (invokeRes.data ?? {}) as {
      sent?: number;
      failed?: number;
      removed?: number;
    };
    addSosDiagnosticLog(
      'match',
      `[push-fn] #${shortHash} ${host}/functions/v1/send-sos-push HTTP ${status ?? 200} sent=${data.sent ?? 0} failed=${data.failed ?? 0} removed=${data.removed ?? 0}`
    );
    return {
      ok: true,
      status: status ?? 200,
      endpointHost: host,
      sent: data.sent ?? 0,
      failed: data.failed ?? 0,
      removed: data.removed ?? 0,
    };
  } catch (err: unknown) {
    const errMsg = extractErrorMessage(err);
    addSosDiagnosticLog(
      'warn',
      `[push-fn] #${shortHash} ${host}/functions/v1/send-sos-push exception=${errMsg}`
    );
    return { ok: false, status: null, endpointHost: host, error: errMsg };
  }
}
