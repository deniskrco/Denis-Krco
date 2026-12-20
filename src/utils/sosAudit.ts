import { isSupabaseConfigured, supabase, supabaseHost } from '../lib/supabase';
import {
  getNotificationPermission,
  getNotificationsEnabledPreference,
  isNotificationSupported,
} from './browserNotifications';
import { extractErrorMessage } from './networkError';
import {
  getSavedPlateHashes,
  getSavedPlates,
  hashPlate,
  normalizePlate,
  normalizePlateHashHex,
  syncSavedPlateHashes,
} from './plateHash';
import { getSentSosRecords } from './sosAlerts';
import { addSosDiagnosticLog, getAllowSelfSosNotify } from './sosDiagnostics';
import { isVapidConfigured } from './webPush';

export const DEFAULT_AUDIT_PLATE = 'SA123BA';

export const SA123BA_VARIANTS = [
  'SA123BA',
  'ŠA123BA',
  'ŠA-123-BA',
  'ša 123 ba',
  'ША-123-БА',
  'SA.123/BA',
];

export interface PlateVariantAuditRow {
  raw: string;
  normalized: string;
  hashPrefix: string | null;
  matchesCanonical: boolean;
  error?: string;
}

export interface BackendPushProbeResult {
  endpointHost: string;
  endpointPath: string;
  dryRun: boolean;
  status: number | null;
  statusText: string | null;
  is410Gone: boolean;
  hasVapidHint: boolean;
  responseSummary: string;
  rawResponseJson: string;
}

export interface SosAuditReport {
  timestamp: number;
  targetPlate: string;
  canonicalNormalized: string;
  canonicalHash: string | null;
  variantsAllMatch: boolean;
  variants: PlateVariantAuditRow[];
  savedPlates: string[];
  isTargetSavedInLocalStorage: boolean;
  isTargetHashCached: boolean;
  allowSelfNotify: boolean;
  sentRecordsCount: number;
  notificationSupported: boolean;
  notificationPermission: string;
  notificationsEnabledPref: boolean;
  swRegistered: boolean;
  swActive: boolean;
  pushSubscriptionHost: string | null;
  supabaseHost: string;
  supabaseReadStatus: string;
  supabaseActiveMatches: number | null;
  backendPushProbe: BackendPushProbeResult;
}

function extractHostSafe(rawUrl: string): string {
  try {
    return new URL(rawUrl).host;
  } catch {
    return rawUrl || 'unknown';
  }
}

export async function runSosPlateDryRunAudit(
  rawPlate: string = DEFAULT_AUDIT_PLATE,
  options?: { dryRun?: boolean }
): Promise<SosAuditReport> {
  const dryRun = options?.dryRun ?? true;
  const canonicalNormalized = normalizePlate(rawPlate || DEFAULT_AUDIT_PLATE);
  let canonicalHash: string | null = null;
  const variants: PlateVariantAuditRow[] = [];

  try {
    canonicalHash = normalizePlateHashHex(await hashPlate(canonicalNormalized));
  } catch (err: unknown) {
    addSosDiagnosticLog(
      'warn',
      `[audit:${canonicalNormalized}] Web Crypto hash failed: ${extractErrorMessage(err)}`
    );
  }

  const samples =
    canonicalNormalized === DEFAULT_AUDIT_PLATE
      ? SA123BA_VARIANTS
      : [rawPlate, canonicalNormalized, canonicalNormalized.toLowerCase()];

  for (const raw of samples) {
    const normalized = normalizePlate(raw);
    try {
      const digest = normalizePlateHashHex(await hashPlate(raw));
      variants.push({
        raw,
        normalized,
        hashPrefix: digest.slice(0, 12),
        matchesCanonical:
          normalized === canonicalNormalized && (!canonicalHash || digest === canonicalHash),
      });
    } catch (err: unknown) {
      variants.push({
        raw,
        normalized,
        hashPrefix: null,
        matchesCanonical: false,
        error: extractErrorMessage(err),
      });
    }
  }

  const variantsAllMatch = variants.length > 0 && variants.every((v) => v.matchesCanonical);

  const savedPlates = getSavedPlates();
  await syncSavedPlateHashes(savedPlates);
  const cachedHashes = getSavedPlateHashes();
  const isTargetSavedInLocalStorage = savedPlates.includes(canonicalNormalized);
  const isTargetHashCached = Boolean(
    canonicalHash && normalizePlateHashHex(cachedHashes[canonicalNormalized] ?? '') === canonicalHash
  );

  const allowSelfNotify = getAllowSelfSosNotify();
  const sentRecordsCount = getSentSosRecords().length;

  const notificationSupported = isNotificationSupported();
  const notificationPermission = getNotificationPermission();
  const notificationsEnabledPref = getNotificationsEnabledPreference();

  let swRegistered = false;
  let swActive = false;
  let pushSubscriptionHost: string | null = null;

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      swRegistered = Boolean(reg);
      swActive = Boolean(reg?.active);
      if (reg && 'pushManager' in reg && typeof reg.pushManager?.getSubscription === 'function') {
        const sub = await reg.pushManager.getSubscription();
        if (sub?.endpoint) {
          pushSubscriptionHost = extractHostSafe(sub.endpoint);
        }
      }
    } catch (err: unknown) {
      addSosDiagnosticLog(
        'warn',
        `[audit:${canonicalNormalized}] SW/PushManager check error: ${extractErrorMessage(err)}`
      );
    }
  }

  const host = supabaseHost || 'unconfigured';
  let supabaseReadStatus = 'not_configured';
  let supabaseActiveMatches: number | null = null;

  if (isSupabaseConfigured && supabase && canonicalHash) {
    try {
      const { data, error, status, statusText } = await supabase
        .from('active_sos_alerts_public')
        .select('id, plate_hash, status, expires_at')
        .eq('plate_hash', canonicalHash)
        .gt('expires_at', new Date().toISOString());

      if (error) {
        const codePart = error.code ? `code=${error.code}` : 'code=none';
        const detailsPart = error.details ? ` details=${error.details}` : '';
        supabaseReadStatus = `HTTP ${status ?? '?'} ${codePart}: ${error.message}${detailsPart}`;
      } else {
        supabaseActiveMatches = Array.isArray(data) ? data.length : 0;
        supabaseReadStatus = `HTTP ${status ?? 200} ${statusText || 'OK'} (${supabaseActiveMatches} active match(es))`;
      }
    } catch (err: unknown) {
      supabaseReadStatus = `EXCEPTION: ${extractErrorMessage(err)}`;
    }
  }

  const endpointPath = '/functions/v1/send-sos-push';
  let backendPushProbe: BackendPushProbeResult = {
    endpointHost: host,
    endpointPath,
    dryRun,
    status: null,
    statusText: null,
    is410Gone: false,
    hasVapidHint: false,
    responseSummary: 'Supabase is not configured.',
    rawResponseJson: JSON.stringify({ error: 'Supabase is not configured.' }, null, 2),
  };

  if (isSupabaseConfigured && supabase) {
    try {
      const invokeRes = await supabase.functions.invoke('send-sos-push', {
        body: {
          dry_run: dryRun,
          plate: canonicalNormalized,
          plate_hash: canonicalHash,
          message: dryRun
            ? undefined
            : `Test SOS push za ${canonicalNormalized} (${new Date().toLocaleTimeString()})`,
          allow_self_notify: allowSelfNotify,
        },
      });

      const maybeResponse = (invokeRes as { response?: Response }).response;
      const status = maybeResponse?.status ?? null;
      const statusText = maybeResponse?.statusText ?? null;

      if (invokeRes.error) {
        let bodyRaw = '';
        const ctx = (invokeRes.error as { context?: unknown }).context;
        let ctxStatus: number | null = status;
        let ctxStatusText: string | null = statusText;
        if (ctx && typeof ctx === 'object' && 'status' in ctx) {
          const resp = ctx as Response;
          ctxStatus = typeof resp.status === 'number' ? resp.status : ctxStatus;
          ctxStatusText = typeof resp.statusText === 'string' ? resp.statusText : ctxStatusText;
          if (typeof resp.clone === 'function') {
            try {
              bodyRaw = (await resp.clone().text()).trim();
            } catch {
              bodyRaw = '';
            }
          }
        }
        let prettyRaw = bodyRaw;
        if (bodyRaw) {
          try {
            prettyRaw = JSON.stringify(JSON.parse(bodyRaw), null, 2);
          } catch {
            prettyRaw = bodyRaw;
          }
        } else {
          prettyRaw = JSON.stringify(
            { status: ctxStatus, error: extractErrorMessage(invokeRes.error) },
            null,
            2
          );
        }
        const errMsg = extractErrorMessage(invokeRes.error);
        const combined = `${errMsg} ${bodyRaw}`.trim();
        const lower = combined.toLowerCase();
        backendPushProbe = {
          endpointHost: host,
          endpointPath,
          dryRun,
          status: ctxStatus,
          statusText: ctxStatusText,
          is410Gone: ctxStatus === 410 || lower.includes('410') || lower.includes('gone'),
          hasVapidHint:
            lower.includes('vapid') || lower.includes('public key') || lower.includes('unauthorized'),
          responseSummary: combined.slice(0, 260) || 'Edge Function invoke error (no response body).',
          rawResponseJson: prettyRaw,
        };
      } else {
        const prettyRaw =
          typeof invokeRes.data === 'string'
            ? (() => {
                try {
                  return JSON.stringify(JSON.parse(invokeRes.data), null, 2);
                } catch {
                  return invokeRes.data;
                }
              })()
            : JSON.stringify(invokeRes.data ?? {}, null, 2);
        const lower = prettyRaw.toLowerCase();
        backendPushProbe = {
          endpointHost: host,
          endpointPath,
          dryRun,
          status: status ?? 200,
          statusText: statusText || 'OK',
          is410Gone: status === 410 || lower.includes('410') || lower.includes('gone'),
          hasVapidHint: lower.includes('vapid'),
          responseSummary: prettyRaw.replace(/\s+/g, ' ').slice(0, 260),
          rawResponseJson: prettyRaw,
        };
      }
    } catch (err: unknown) {
      const msg = extractErrorMessage(err);
      const lower = msg.toLowerCase();
      backendPushProbe = {
        endpointHost: host,
        endpointPath,
        dryRun,
        status: null,
        statusText: null,
        is410Gone: lower.includes('410') || lower.includes('gone'),
        hasVapidHint: lower.includes('vapid'),
        responseSummary: `EXCEPTION: ${msg}`,
        rawResponseJson: JSON.stringify({ error: msg }, null, 2),
      };
    }
  }

  const report: SosAuditReport = {
    timestamp: Date.now(),
    targetPlate: rawPlate,
    canonicalNormalized,
    canonicalHash,
    variantsAllMatch,
    variants,
    savedPlates,
    isTargetSavedInLocalStorage,
    isTargetHashCached,
    allowSelfNotify,
    sentRecordsCount,
    notificationSupported,
    notificationPermission,
    notificationsEnabledPref,
    swRegistered,
    swActive,
    pushSubscriptionHost,
    supabaseHost: host,
    supabaseReadStatus,
    supabaseActiveMatches,
    backendPushProbe,
  };

  addSosDiagnosticLog(
    variantsAllMatch ? 'match' : 'warn',
    `[audit:${canonicalNormalized}] variants=${variants.length} allMatch=${variantsAllMatch} hash=${canonicalHash ? canonicalHash.slice(0, 8) : 'ERR'} saved=${isTargetSavedInLocalStorage} hashCached=${isTargetHashCached} selfNotify=${allowSelfNotify}`
  );
  addSosDiagnosticLog(
    pushSubscriptionHost ? 'info' : 'warn',
    `[audit:${canonicalNormalized}] SW=${swActive ? 'active' : swRegistered ? 'registered' : 'none'} VAPID=${isVapidConfigured() ? 'set' : 'MISSING'} PushSub=${pushSubscriptionHost ?? 'none'} perm=${notificationPermission}`
  );
  addSosDiagnosticLog(
    supabaseActiveMatches !== null ? 'info' : 'warn',
    `[audit:${canonicalNormalized}] DB host=${host} read=${supabaseReadStatus}`
  );
  addSosDiagnosticLog(
    backendPushProbe.status !== null && backendPushProbe.status < 400 ? 'match' : 'warn',
    `[audit:${canonicalNormalized}] Push ${backendPushProbe.endpointHost}${backendPushProbe.endpointPath} status=${backendPushProbe.status ?? 'ERR'}${backendPushProbe.is410Gone ? ' [410 GONE]' : ''}${backendPushProbe.hasVapidHint ? ' [VAPID/AUTH]' : ''} body=${backendPushProbe.responseSummary}`
  );

  if (import.meta.env.DEV && typeof console !== 'undefined') {
    console.info('[Parkingsabac SOS Audit]', report);
  }

  return report;
}
