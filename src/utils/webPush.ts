import { isSupabaseConfigured, supabase, supabaseHost } from '../lib/supabase';
import {
  getNotificationPermission,
  getNotificationsEnabledPreference,
  isNotificationSupported,
} from './browserNotifications';
import { extractErrorMessage } from './networkError';
import { getSavedPlateHashes, normalizePlateHashHex, syncSavedPlateHashes } from './plateHash';
import { addSosDiagnosticLog } from './sosDiagnostics';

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

export async function ensurePushSubscription(): Promise<{
  subscription: PushSubscription | null;
  host: string | null;
  skippedReason?: string;
  error?: string;
}> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { subscription: null, host: null, skippedReason: 'no_browser_context' };
  }
  if (!isNotificationSupported()) {
    return { subscription: null, host: null, skippedReason: 'notifications_unsupported' };
  }
  if (getNotificationPermission() !== 'granted') {
    return { subscription: null, host: null, skippedReason: 'permission_not_granted' };
  }
  if (!getNotificationsEnabledPreference()) {
    return { subscription: null, host: null, skippedReason: 'notifications_disabled' };
  }
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { subscription: null, host: null, skippedReason: 'push_manager_unsupported' };
  }
  if (!VAPID_PUBLIC_KEY) {
    addSosDiagnosticLog(
      'warn',
      '[push] VITE_VAPID_PUBLIC_KEY is missing — skipping PushManager subscription'
    );
    return { subscription: null, host: null, skippedReason: 'missing_vapid_public_key' };
  }

  try {
    let registration = await navigator.serviceWorker.getRegistration();
    if (!registration) {
      registration = await navigator.serviceWorker.register('/sw.js');
    }
    if (!registration.active) {
      registration = await navigator.serviceWorker.ready;
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const applicationServerKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }

    const host = getPushEndpointHost(subscription.endpoint);
    return { subscription, host };
  } catch (err: unknown) {
    const msg = extractErrorMessage(err);
    addSosDiagnosticLog('warn', `[push] PushManager subscribe failed: ${msg}`);
    return { subscription: null, host: null, error: msg };
  }
}

export async function syncPushSubscriptionsForSavedPlates(
  plateHashesInput?: Record<string, string>
): Promise<{ synced: number; failed: number; endpointHost: string | null }> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return { synced: 0, failed: 0, endpointHost: null };
  }

  const subRes = await ensurePushSubscription();
  if (!subRes.subscription) {
    return { synced: 0, failed: subRes.error ? 1 : 0, endpointHost: null };
  }

  const keys = extractSubscriptionPayload(subRes.subscription);
  if (!keys.endpoint || !keys.p256dh || !keys.auth) {
    addSosDiagnosticLog('warn', '[push] PushSubscription missing p256dh/auth keys');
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
    return { synced: 0, failed: 0, endpointHost: subRes.host };
  }

  const platform = detectPushPlatform();
  const updatedAt = new Date().toISOString();
  let synced = 0;
  let failed = 0;

  for (const plate_hash of uniqueHashes) {
    const row = {
      plate_hash,
      endpoint: keys.endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      platform,
      updated_at: updatedAt,
    };

    try {
      const { error } = await client
        .from('push_subscriptions')
        .upsert(row, { onConflict: 'endpoint' });

      if (!error) {
        synced += 1;
        addSosDiagnosticLog(
          'info',
          `[push] synced sub #${plate_hash.slice(0, 8)} endpoint=${subRes.host} platform=${platform}`
        );
        continue;
      }

      // If table has no UNIQUE constraint on `endpoint` alone (e.g. composite key), fall back to select -> update/insert
      if (error.code === '42P10' || (error.message || '').toLowerCase().includes('on conflict')) {
        const { data: existing, error: selErr } = await client
          .from('push_subscriptions')
          .select('endpoint')
          .eq('endpoint', keys.endpoint)
          .eq('plate_hash', plate_hash)
          .maybeSingle();

        if (!selErr && existing) {
          const { error: updErr } = await client
            .from('push_subscriptions')
            .update({
              p256dh: keys.p256dh,
              auth: keys.auth,
              platform,
              updated_at: updatedAt,
            })
            .eq('endpoint', keys.endpoint)
            .eq('plate_hash', plate_hash);
          if (!updErr) {
            synced += 1;
            continue;
          }
          failed += 1;
          addSosDiagnosticLog(
            'warn',
            `[push] update failed #${plate_hash.slice(0, 8)} code=${updErr.code || 'none'} msg=${updErr.message}`
          );
          continue;
        }

        const { error: insErr } = await client.from('push_subscriptions').insert(row);
        if (!insErr) {
          synced += 1;
          continue;
        }
        failed += 1;
        addSosDiagnosticLog(
          'warn',
          `[push] insert failed #${plate_hash.slice(0, 8)} code=${insErr.code || 'none'} msg=${insErr.message}`
        );
        continue;
      }

      failed += 1;
      addSosDiagnosticLog(
        'warn',
        `[push] upsert failed #${plate_hash.slice(0, 8)} host=${supabaseHost || 'unknown'} code=${error.code || 'none'} msg=${error.message}${error.details ? ` details=${error.details}` : ''}`
      );
    } catch (err: unknown) {
      failed += 1;
      addSosDiagnosticLog(
        'warn',
        `[push] upsert exception #${plate_hash.slice(0, 8)}: ${extractErrorMessage(err)}`
      );
    }
  }

  return { synced, failed, endpointHost: subRes.host };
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
