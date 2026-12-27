import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, Car, Check, CheckCircle2, Siren, Trash2, X } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { useLanguage } from '../i18n/LanguageContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { SosAlert } from '../types/parking';
import {
  findMatchingSavedPlate,
  getSavedPlates,
  hashOwnerProof,
  hashPlate,
  MY_PLATE_HASHES_STORAGE_KEY,
  MY_PLATES_STORAGE_KEY,
  normalizePlate,
  normalizePlateHashHex,
  PLATES_CHANGED_EVENT,
  syncSavedPlateHashes,
} from '../utils/plateHash';
import { getFriendlyErrorMessage } from '../utils/networkError';
import {
  NOTIFICATIONS_CHANGED_EVENT,
  showBrowserNotificationDetailed,
} from '../utils/browserNotifications';
import {
  removePushSubscriptionForPlateHash,
  syncPushSubscriptionsForSavedPlates,
} from '../utils/webPush';
import {
  addSosDiagnosticLog,
  getAllowSelfSosNotify,
  type RealtimeChannelState,
  recordSwPushReceived,
  updateSosDiagnosticsStatus,
} from '../utils/sosDiagnostics';
import {
  broadcastRemoteSosEvent,
  broadcastSosDeleted,
  fetchActiveSosAlerts,
  fetchPublicSosAlertById,
  getSentSosRecords,
  mapSosRow,
  respondToSosAlert,
  SOS_DELETED_EVENT,
  SOS_LOCAL_CHANNEL_NAME,
  SOS_LOCAL_EVENT,
  SOS_REALTIME_BROADCAST_CHANNEL,
  updateLocalSentSosStatus,
} from '../utils/sosAlerts';

interface MatchedSosAlert {
  alert: SosAlert;
  plate: string;
}

interface GlobalSosToastState {
  alert: SosAlert;
  isClaimOpen: boolean;
  isAdminConfirmOpen: boolean;
  claimPlateInput: string;
  claimError: string | null;
  isBusy: boolean;
  remainingMs: number;
}

type SosEventSource = 'pg_changes' | 'broadcast' | 'poll' | 'local';

const GLOBAL_TOAST_DURATION_MS = 5000;
const SOS_POLL_INTERVAL_MS = 10000;
const FRESH_POLL_WINDOW_MS = 10 * 60 * 1000;

function mapRealtimeStatus(status: string): RealtimeChannelState {
  if (
    status === 'SUBSCRIBED' ||
    status === 'CHANNEL_ERROR' ||
    status === 'TIMED_OUT' ||
    status === 'CLOSED'
  ) {
    return status;
  }
  return 'connecting';
}

function playSosChime(): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(880, 0, 0.18);
    playTone(1174.66, 0.2, 0.28);

    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore Web Audio autoplay/device restrictions
  }
}

export const SosAlertListener: React.FC = () => {
  const { t } = useLanguage();
  const { isAdmin, deleteRecordAsAdmin } = useAdmin();
  const tRef = useRef(t);
  tRef.current = t;

  const [savedPlates, setSavedPlates] = useState<string[]>(() => getSavedPlates());
  const [matchedAlerts, setMatchedAlerts] = useState<MatchedSosAlert[]>([]);
  const [busyAlertIds, setBusyAlertIds] = useState<Record<string, boolean>>({});
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [confirmAdminBannerId, setConfirmAdminBannerId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [globalToast, setGlobalToast] = useState<GlobalSosToastState | null>(null);

  const hashToPlateRef = useRef<Map<string, string>>(new Map());
  const hashMapPromiseRef = useRef<Promise<Map<string, string>>>(Promise.resolve(new Map()));
  const knownAlertIdsRef = useRef<Set<string>>(new Set());
  const hasPollInitializedRef = useRef(false);
  const chimedIdsRef = useRef<Set<string>>(new Set());
  const toastedIdsRef = useRef<Set<string>>(new Set());
  const notifiedSosIdsRef = useRef<Set<string>>(new Set());

  const rebuildHashMap = useCallback((plates: string[]): Promise<Map<string, string>> => {
    const task = (async () => {
      const previousHashes = new Set(hashToPlateRef.current.keys());
      const map = new Map<string, string>();
      const synced = await syncSavedPlateHashes(plates);
      for (const [plate, digest] of Object.entries(synced)) {
        const hex = normalizePlateHashHex(digest);
        if (hex) {
          map.set(hex, plate);
        }
      }
      hashToPlateRef.current = map;
      updateSosDiagnosticsStatus({ savedPlatesCount: map.size });

      // Remove stale push subscriptions for plates deleted locally
      for (const oldHash of previousHashes) {
        if (!map.has(oldHash)) {
          void removePushSubscriptionForPlateHash(oldHash);
        }
      }
      // Upsert Web Push subscription for current saved plates when enabled & granted
      if (Object.keys(synced).length > 0) {
        void syncPushSubscriptionsForSavedPlates(synced);
      }
      return map;
    })();
    hashMapPromiseRef.current = task;
    return task;
  }, []);

  const handleIncomingAlert = useCallback(
    async (incoming: SosAlert, isNewInsert: boolean, source: SosEventSource) => {
      const now = Date.now();
      if (incoming.status === 'resolved' || new Date(incoming.expires_at).getTime() <= now) {
        setMatchedAlerts((prev) => prev.filter((item) => item.alert.id !== incoming.id));
        setGlobalToast((prev) => (prev && prev.alert.id === incoming.id ? null : prev));
        return;
      }

      const map = await hashMapPromiseRef.current;
      const normalizedAlertHash = normalizePlateHashHex(incoming.plate_hash);
      const matchedPlate = map.get(normalizedAlertHash);
      const shortHash = normalizedAlertHash.slice(0, 8);

      if (matchedPlate) {
        setMatchedAlerts((prev) => {
          const idx = prev.findIndex((item) => item.alert.id === incoming.id);
          if (idx === -1) {
            return [{ alert: incoming, plate: matchedPlate }, ...prev];
          }
          const next = [...prev];
          next[idx] = { alert: incoming, plate: matchedPlate };
          return next;
        });

        setGlobalToast((prev) => (prev && prev.alert.id === incoming.id ? null : prev));

        if (!chimedIdsRef.current.has(incoming.id)) {
          chimedIdsRef.current.add(incoming.id);
          playSosChime();
        }
        if (isNewInsert && !notifiedSosIdsRef.current.has(incoming.id)) {
          notifiedSosIdsRef.current.add(incoming.id);
          const dict = tRef.current;
          const notifResult = await showBrowserNotificationDetailed({
            title: dict.notifications.sosTitleMatched,
            body: `${dict.notifications.sosPlateMatched(matchedPlate)} — ${incoming.message_text}`,
            tag: `sos-${incoming.id}`,
            requireInteraction: true,
            url: '/',
            category: 'sos',
          });
          addSosDiagnosticLog(
            notifResult.ok ? 'match' : 'warn',
            `[${source}] #${shortHash} matched saved plate → notify: ${notifResult.via}${
              notifResult.error ? ` err=${notifResult.error}` : ''
            }`
          );
        }
        return;
      }

      // Not in local saved plates: update existing toast if matching, or open 5-second toast on INSERT
      if (!isNewInsert) {
        setGlobalToast((prev) =>
          prev && prev.alert.id === incoming.id ? { ...prev, alert: incoming } : prev
        );
        return;
      }

      const isOwnSent = getSentSosRecords().some((r) => r.id === incoming.id);
      const allowSelfNotify = getAllowSelfSosNotify();
      if (isOwnSent && !allowSelfNotify) {
        addSosDiagnosticLog(
          'info',
          `[${source}] #${shortHash} skipped self-notification (created on this device)`
        );
        return;
      }
      if (isOwnSent && allowSelfNotify) {
        addSosDiagnosticLog(
          'match',
          `[${source}] #${shortHash} self-notification ALLOWED (single-device test flag ON)`
        );
      }

      if (toastedIdsRef.current.has(incoming.id)) return;
      toastedIdsRef.current.add(incoming.id);

      if (!notifiedSosIdsRef.current.has(incoming.id)) {
        notifiedSosIdsRef.current.add(incoming.id);
        const dict = tRef.current;
        const hashBadge = dict.notifications.sosPlateHash(shortHash);
        const locationPrefix = incoming.location_hint ? `${incoming.location_hint} · ` : '';
        const notifResult = await showBrowserNotificationDetailed({
          title: dict.notifications.sosTitlePublic,
          body: `${locationPrefix}${hashBadge} — ${incoming.message_text}`,
          tag: `sos-${incoming.id}`,
          url: '/',
          category: 'sos',
        });
        addSosDiagnosticLog(
          notifResult.ok ? 'info' : 'warn',
          `[${source}] #${shortHash} no local plate match (public notify) → ${
            notifResult.ok ? notifResult.via : notifResult.via
          }`
        );
      }

      setGlobalToast({
        alert: incoming,
        isClaimOpen: false,
        isAdminConfirmOpen: false,
        claimPlateInput: '',
        claimError: null,
        isBusy: false,
        remainingMs: GLOBAL_TOAST_DURATION_MS,
      });
    },
    []
  );

  const handleIncomingAlertRef = useRef(handleIncomingAlert);
  handleIncomingAlertRef.current = handleIncomingAlert;

  const syncActiveAlerts = useCallback(async () => {
    const map = await hashMapPromiseRef.current;

    try {
      const active = await fetchActiveSosAlerts();
      const now = Date.now();
      const isInitial = !hasPollInitializedRef.current;
      const freshCutoff = now - FRESH_POLL_WINDOW_MS;
      const initialNotifyCutoff = now - 2 * 60 * 1000;
      const matches: MatchedSosAlert[] = [];
      let hasNewChime = false;
      let newPollInserts = 0;

      for (const alert of active) {
        if (alert.status === 'resolved') continue;
        if (new Date(alert.expires_at).getTime() <= now) continue;

        const isUnseen = !knownAlertIdsRef.current.has(alert.id);
        knownAlertIdsRef.current.add(alert.id);

        const plate = map.get(normalizePlateHashHex(alert.plate_hash));
        if (plate) {
          matches.push({ alert, plate });
          if (!chimedIdsRef.current.has(alert.id)) {
            chimedIdsRef.current.add(alert.id);
            hasNewChime = true;
          }
          const createdMs = new Date(alert.created_at).getTime();
          const shouldNotifyMatch =
            isUnseen &&
            !notifiedSosIdsRef.current.has(alert.id) &&
            (!isInitial || (Number.isFinite(createdMs) && createdMs >= initialNotifyCutoff));

          if (shouldNotifyMatch) {
            notifiedSosIdsRef.current.add(alert.id);
            const dict = tRef.current;
            const notifResult = await showBrowserNotificationDetailed({
              title: dict.notifications.sosTitleMatched,
              body: `${dict.notifications.sosPlateMatched(plate)} — ${alert.message_text}`,
              tag: `sos-${alert.id}`,
              requireInteraction: true,
              url: '/',
              category: 'sos',
            });
            addSosDiagnosticLog(
              notifResult.ok ? 'match' : 'warn',
              `[poll] #${alert.plate_hash.slice(0, 8)} matched saved plate → notify: ${notifResult.via}`
            );
          }
          continue;
        }

        if (!isInitial && isUnseen) {
          const createdMs = new Date(alert.created_at).getTime();
          if (Number.isFinite(createdMs) && createdMs >= freshCutoff) {
            newPollInserts += 1;
            void handleIncomingAlertRef.current(alert, true, 'poll');
          }
        }
      }

      hasPollInitializedRef.current = true;
      updateSosDiagnosticsStatus({
        lastPollAt: now,
        lastPollCount: active.length,
      });
      if (!isInitial && newPollInserts > 0) {
        addSosDiagnosticLog('info', `[poll] detected ${newPollInserts} new active SOS alert(s)`);
      }

      setMatchedAlerts(matches);
      if (hasNewChime) {
        playSosChime();
      }
    } catch {
      // Keep listener resilient on transient network issues
    }
  }, []);

  // Listen for local plate additions/removals
  useEffect(() => {
    const handlePlatesChange = () => {
      setSavedPlates(getSavedPlates());
    };
    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === MY_PLATES_STORAGE_KEY ||
        e.key === MY_PLATE_HASHES_STORAGE_KEY ||
        e.key === null
      ) {
        setSavedPlates(getSavedPlates());
      }
    };

    const handleNotificationsChange = () => {
      void syncPushSubscriptionsForSavedPlates();
    };

    const handleSwMessage = (event: MessageEvent) => {
      if (
        event.data &&
        typeof event.data === 'object' &&
        (event.data as { type?: string }).type === 'SW_PUSH_RECEIVED'
      ) {
        recordSwPushReceived(
          event.data as {
            timestamp?: number;
            rawFormat?: string;
            title?: string;
            plate?: string | null;
            shown?: boolean;
            error?: string | null;
          }
        );
      }
    };

    window.addEventListener(PLATES_CHANGED_EVENT, handlePlatesChange);
    window.addEventListener('storage', handleStorage);
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, handleNotificationsChange);
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }
    return () => {
      window.removeEventListener(PLATES_CHANGED_EVENT, handlePlatesChange);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, handleNotificationsChange);
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, []);

  // Rebuild hash map & re-sync whenever saved plates change
  useEffect(() => {
    void rebuildHashMap(savedPlates).then(() => syncActiveAlerts());
  }, [savedPlates, rebuildHashMap, syncActiveAlerts]);

  // Subscribe to dual Realtime (postgres_changes + broadcast) + fallback polling + tab focus sync
  useEffect(() => {
    const onLocalSos = (e: Event) => {
      const detail = (e as CustomEvent<SosAlert>).detail;
      if (detail) {
        knownAlertIdsRef.current.add(detail.id);
        void handleIncomingAlertRef.current(detail, detail.status === 'active', 'local');
      }
    };
    const onLocalDeleted = (e: Event) => {
      const deletedId = (e as CustomEvent<string>).detail;
      if (!deletedId) return;
      knownAlertIdsRef.current.delete(deletedId);
      setMatchedAlerts((prev) => prev.filter((item) => item.alert.id !== deletedId));
      setGlobalToast((prev) => (prev && prev.alert.id === deletedId ? null : prev));
    };
    window.addEventListener(SOS_LOCAL_EVENT, onLocalSos);
    window.addEventListener(SOS_DELETED_EVENT, onLocalDeleted);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(SOS_LOCAL_CHANNEL_NAME);
        bc.onmessage = (event) => {
          if (event.data && typeof event.data === 'object') {
            const alert = event.data as SosAlert;
            knownAlertIdsRef.current.add(alert.id);
            void handleIncomingAlertRef.current(alert, alert.status === 'active', 'local');
          }
        };
      } catch {
        // Ignore BroadcastChannel errors
      }
    }

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void syncActiveAlerts();
    };
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('online', handleVisibilityOrFocus);

    const pollTimer = window.setInterval(() => {
      void syncActiveAlerts();
    }, SOS_POLL_INTERVAL_MS);

    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      updateSosDiagnosticsStatus({
        realtimePgStatus: 'offline',
        realtimeBroadcastStatus: 'offline',
      });
      return () => {
        window.clearInterval(pollTimer);
        document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
        window.removeEventListener('focus', handleVisibilityOrFocus);
        window.removeEventListener('online', handleVisibilityOrFocus);
        window.removeEventListener(SOS_LOCAL_EVENT, onLocalSos);
        window.removeEventListener(SOS_DELETED_EVENT, onLocalDeleted);
        bc?.close();
      };
    }

    updateSosDiagnosticsStatus({
      realtimePgStatus: 'connecting',
      realtimeBroadcastStatus: 'connecting',
    });

    let hadPgError = false;
    const pgChannel = client
      .channel('sos_alerts_global_and_local_watch')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'sos_alerts',
        },
        async (payload) => {
          try {
            if (payload.eventType === 'DELETE') {
              const deletedId = (payload.old as { id?: string | number } | null)?.id;
              if (deletedId !== undefined && deletedId !== null) {
                const idStr = String(deletedId);
                knownAlertIdsRef.current.delete(idStr);
                setMatchedAlerts((prev) => prev.filter((item) => item.alert.id !== idStr));
                setGlobalToast((prev) => (prev && prev.alert.id === idStr ? null : prev));
              }
              return;
            }

            if (payload.new && typeof payload.new === 'object') {
              const fallbackMapped = mapSosRow(
                payload.new as {
                  id: string | number;
                  plate_hash: string;
                  message_text: string;
                  location_hint: string | null;
                  status: string;
                  created_at: string;
                  expires_at: string;
                }
              );

              knownAlertIdsRef.current.add(fallbackMapped.id);

              if (payload.eventType === 'INSERT') {
                const safePublicAlert = await fetchPublicSosAlertById(fallbackMapped.id);
                void handleIncomingAlertRef.current(
                  safePublicAlert ?? fallbackMapped,
                  true,
                  'pg_changes'
                );
              } else {
                void handleIncomingAlertRef.current(fallbackMapped, false, 'pg_changes');
              }
            }
          } catch {
            // Keep Realtime listener resilient to transient network/fetch issues
          }
        }
      )
      .subscribe((status, err) => {
        const mappedStatus = mapRealtimeStatus(status);
        updateSosDiagnosticsStatus({ realtimePgStatus: mappedStatus });
        if (mappedStatus === 'SUBSCRIBED') {
          addSosDiagnosticLog('info', 'Realtime postgres_changes subscribed (sos_alerts)');
          if (hadPgError) {
            hadPgError = false;
            void syncActiveAlerts();
          }
        } else if (mappedStatus === 'CHANNEL_ERROR' || mappedStatus === 'TIMED_OUT') {
          hadPgError = true;
          const errMsg = err?.message ?? '';
          const lowerMsg = errMsg.toLowerCase();
          const isTransientTransport =
            mappedStatus === 'TIMED_OUT' ||
            lowerMsg.includes('transport failure') ||
            lowerMsg.includes('connection lost') ||
            lowerMsg.includes('socket closed');

          addSosDiagnosticLog(
            isTransientTransport ? 'info' : 'warn',
            `Realtime postgres_changes ${mappedStatus}${errMsg ? `: ${errMsg}` : ''}`
          );
          // Immediately catch up via REST polling while Realtime auto-reconnects
          void syncActiveAlerts();
        }
      });

    const broadcastChannel = client
      .channel(SOS_REALTIME_BROADCAST_CHANNEL, {
        config: { broadcast: { self: false } },
      })
      .on('broadcast', { event: 'sos_created' }, ({ payload }) => {
        if (!payload || typeof payload !== 'object') return;
        const row = payload as {
          id?: string | number;
          plate_hash?: string;
          message_text?: string;
          location_hint?: string | null;
          status?: string;
          created_at?: string;
          expires_at?: string;
        };
        if (!row.id || !row.plate_hash || !row.message_text) return;
        const mapped = mapSosRow({
          id: row.id,
          plate_hash: row.plate_hash,
          message_text: row.message_text,
          location_hint: row.location_hint ?? null,
          status: row.status ?? 'active',
          created_at: row.created_at ?? new Date().toISOString(),
          expires_at: row.expires_at ?? new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
        });
        knownAlertIdsRef.current.add(mapped.id);
        void handleIncomingAlertRef.current(mapped, true, 'broadcast');
      })
      .on('broadcast', { event: 'sos_updated' }, ({ payload }) => {
        if (!payload || typeof payload !== 'object') return;
        const { id, status } = payload as { id?: string; status?: string };
        if (!id || !status) return;
        if (status === 'resolved') {
          setMatchedAlerts((prev) => prev.filter((item) => item.alert.id !== id));
          setGlobalToast((prev) => (prev && prev.alert.id === id ? null : prev));
        } else if (status === 'acknowledged') {
          setMatchedAlerts((prev) =>
            prev.map((item) =>
              item.alert.id === id
                ? { ...item, alert: { ...item.alert, status: 'acknowledged' } }
                : item
            )
          );
          setGlobalToast((prev) =>
            prev && prev.alert.id === id
              ? { ...prev, alert: { ...prev.alert, status: 'acknowledged' } }
              : prev
          );
        }
      })
      .subscribe((status) => {
        const mappedStatus = mapRealtimeStatus(status);
        updateSosDiagnosticsStatus({ realtimeBroadcastStatus: mappedStatus });
        if (mappedStatus === 'SUBSCRIBED') {
          addSosDiagnosticLog('info', 'Realtime SOS broadcast channel subscribed');
        }
      });

    return () => {
      window.clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('online', handleVisibilityOrFocus);
      window.removeEventListener(SOS_LOCAL_EVENT, onLocalSos);
      window.removeEventListener(SOS_DELETED_EVENT, onLocalDeleted);
      bc?.close();
      void client.removeChannel(pgChannel).catch(() => {});
      void client.removeChannel(broadcastChannel).catch(() => {});
    };
  }, [syncActiveAlerts]);

  // 5-second countdown timer for the global toast banner (paused while user enters plate or confirms admin delete)
  const activeToastId = globalToast?.alert.id ?? null;
  const isClaimOpen = globalToast?.isClaimOpen ?? false;
  const isAdminConfirmOpen = globalToast?.isAdminConfirmOpen ?? false;

  useEffect(() => {
    if (!activeToastId || isClaimOpen || isAdminConfirmOpen) return;

    let lastTick = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const delta = now - lastTick;
      lastTick = now;

      setGlobalToast((prev) => {
        if (!prev || prev.alert.id !== activeToastId || prev.isClaimOpen || prev.isAdminConfirmOpen) {
          return prev;
        }
        const nextRemaining = prev.remainingMs - delta;
        if (nextRemaining <= 0) {
          return null;
        }
        return { ...prev, remainingMs: nextRemaining };
      });
    }, 50);

    return () => {
      window.clearInterval(timer);
    };
  }, [activeToastId, isClaimOpen, isAdminConfirmOpen]);

  // Persistent banner owner response (plate hash verified against localStorage saved plates)
  const handleRespond = async (
    alertId: string,
    newStatus: 'acknowledged' | 'resolved'
  ) => {
    const match = matchedAlerts.find((item) => item.alert.id === alertId);
    if (!match) {
      return;
    }

    setBusyAlertIds((prev) => ({ ...prev, [alertId]: true }));
    setActionError(null);
    try {
      const verification = await findMatchingSavedPlate(match.alert.plate_hash);
      const shortHash = verification.targetHash.slice(0, 8) || match.alert.plate_hash.slice(0, 8);

      if (!verification.matchedPlate) {
        const activeList = verification.activePlates.join(', ');
        addSosDiagnosticLog(
          'warn',
          `[respond] mismatch: active=[${activeList || 'none'}] vs alert=#${shortHash}`
        );
        setActionError(
          verification.activePlates.length > 0
            ? tRef.current.sos.listener.proofMismatchWithActive(activeList, shortHash)
            : tRef.current.sos.listener.proofMismatchNoSaved(shortHash)
        );
        return;
      }

      const proof = await hashOwnerProof(verification.matchedPlate);
      const ok = await respondToSosAlert({
        alertId,
        ownerProofHash: proof,
        newStatus,
      });

      if (!ok) {
        // Plate hash in localStorage matched the SOS alert's plate_hash; apply local sync cleanly
        updateLocalSentSosStatus(alertId, newStatus);
        void broadcastRemoteSosEvent('sos_updated', { id: alertId, status: newStatus });
        addSosDiagnosticLog(
          'match',
          `[respond] verified by saved plate hash #${shortHash} (local status=${newStatus})`
        );
      } else {
        addSosDiagnosticLog('match', `[respond] confirmed #${shortHash} → ${newStatus}`);
      }

      if (newStatus === 'resolved') {
        setMatchedAlerts((prev) => prev.filter((item) => item.alert.id !== alertId));
      } else {
        setMatchedAlerts((prev) =>
          prev.map((item) =>
            item.alert.id === alertId
              ? { ...item, alert: { ...item.alert, status: 'acknowledged' } }
              : item
          )
        );
      }
    } catch (err: unknown) {
      setActionError(
        getFriendlyErrorMessage(
          err,
          tRef.current.hooks.networkError,
          tRef.current.sos.listener.updateFailed
        )
      );
    } finally {
      setBusyAlertIds((prev) => ({ ...prev, [alertId]: false }));
    }
  };

  // Global toast borrowed/other car claim response (plate typed manually or auto-filled from saved)
  const handleClaimRespond = async (newStatus: 'acknowledged' | 'resolved') => {
    if (!globalToast) return;

    const normalized = normalizePlate(globalToast.claimPlateInput);
    if (normalized.length < 3) {
      setGlobalToast((prev) =>
        prev ? { ...prev, claimError: tRef.current.sos.listener.invalidPlate } : prev
      );
      return;
    }

    setGlobalToast((prev) => (prev ? { ...prev, isBusy: true, claimError: null } : prev));
    try {
      const typedHash = normalizePlateHashHex(await hashPlate(normalized));
      const alertHash = normalizePlateHashHex(globalToast.alert.plate_hash);
      const shortHash = alertHash.slice(0, 8);

      if (typedHash !== alertHash) {
        addSosDiagnosticLog(
          'warn',
          `[claim] plate ${normalized} (#${typedHash.slice(0, 8)}) != alert #${shortHash}`
        );
        setGlobalToast((prev) =>
          prev
            ? {
                ...prev,
                isBusy: false,
                claimError: tRef.current.sos.listener.wrongPlateMismatch(normalized, shortHash),
              }
            : prev
        );
        return;
      }

      const proof = await hashOwnerProof(normalized);
      const ok = await respondToSosAlert({
        alertId: globalToast.alert.id,
        ownerProofHash: proof,
        newStatus,
      });

      if (!ok) {
        updateLocalSentSosStatus(globalToast.alert.id, newStatus);
        void broadcastRemoteSosEvent('sos_updated', {
          id: globalToast.alert.id,
          status: newStatus,
        });
      }

      if (newStatus === 'resolved') {
        setGlobalToast(null);
      } else {
        setGlobalToast((prev) =>
          prev
            ? {
                ...prev,
                isBusy: false,
                isClaimOpen: false,
                remainingMs: 3000,
                alert: { ...prev.alert, status: 'acknowledged' },
              }
            : prev
        );
      }
    } catch (err: unknown) {
      setGlobalToast((prev) =>
        prev
          ? {
              ...prev,
              isBusy: false,
              claimError: getFriendlyErrorMessage(
                err,
                tRef.current.hooks.networkError,
                tRef.current.sos.listener.updateFailed
              ),
            }
          : prev
      );
    }
  };

  const handleAdminDeleteBanner = async (alertId: string) => {
    setBusyAlertIds((prev) => ({ ...prev, [alertId]: true }));
    setActionError(null);
    try {
      const ok = await deleteRecordAsAdmin('sos_alerts', alertId);
      if (!ok) {
        setActionError(tRef.current.admin.sosDeleteFailed);
        return;
      }
      broadcastSosDeleted(alertId);
      setMatchedAlerts((prev) => prev.filter((item) => item.alert.id !== alertId));
      setConfirmAdminBannerId((curr) => (curr === alertId ? null : curr));
    } catch (err: unknown) {
      setActionError(
        getFriendlyErrorMessage(
          err,
          tRef.current.hooks.networkError,
          tRef.current.admin.sosDeleteFailed
        )
      );
    } finally {
      setBusyAlertIds((prev) => ({ ...prev, [alertId]: false }));
    }
  };

  const handleAdminDeleteToast = async () => {
    if (!globalToast) return;
    const alertId = globalToast.alert.id;
    setGlobalToast((prev) => (prev ? { ...prev, isBusy: true, claimError: null } : prev));
    try {
      const ok = await deleteRecordAsAdmin('sos_alerts', alertId);
      if (!ok) {
        setGlobalToast((prev) =>
          prev
            ? { ...prev, isBusy: false, claimError: tRef.current.admin.sosDeleteFailed }
            : prev
        );
        return;
      }
      broadcastSosDeleted(alertId);
      setGlobalToast(null);
    } catch (err: unknown) {
      setGlobalToast((prev) =>
        prev
          ? {
              ...prev,
              isBusy: false,
              claimError: getFriendlyErrorMessage(
                err,
                tRef.current.hooks.networkError,
                tRef.current.admin.sosDeleteFailed
              ),
            }
          : prev
      );
    }
  };

  const visibleAlerts = matchedAlerts.filter((item) => !dismissedIds[item.alert.id]);
  const progressPct = globalToast
    ? Math.max(0, Math.min(100, (globalToast.remainingMs / GLOBAL_TOAST_DURATION_MS) * 100))
    : 0;

  return (
    <>
      {/* Persistent High-Priority Banner for Locally Saved Plates */}
      {visibleAlerts.length > 0 && (
        <div
          role="alert"
          aria-live="assertive"
          className="z-[1240] w-full shrink-0 border-b border-rose-700 bg-rose-600 text-white shadow-lg"
        >
          <div className="mx-auto max-w-6xl divide-y divide-rose-500/70 px-4 py-2.5 lg:px-6">
            {visibleAlerts.map(({ alert, plate }) => {
              const isBusy = Boolean(busyAlertIds[alert.id]);
              const isAcknowledged = alert.status === 'acknowledged';

              return (
                <div
                  key={alert.id}
                  className="flex flex-col gap-2.5 py-1.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
                      <Siren className="h-4 w-4 animate-pulse" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 text-xs sm:text-sm leading-snug">
                      <span className="font-extrabold">{t.sos.listener.alertTitle(plate)} </span>
                      <span className="font-semibold">{alert.message_text}</span>
                      {alert.location_hint && (
                        <span className="font-medium text-rose-100"> ({alert.location_hint})</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isAcknowledged ? (
                      <span className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-amber-300 px-3 py-1 text-xs font-extrabold text-slate-950">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        {t.sos.listener.acknowledgedBadge}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRespond(alert.id, 'acknowledged')}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-rose-700 shadow-xs transition-colors hover:bg-rose-50 disabled:opacity-60 cursor-pointer"
                      >
                        {isBusy ? t.sos.listener.updatingBtn : t.sos.listener.comingIn2MinBtn}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRespond(alert.id, 'resolved')}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.sos.listener.movedCarBtn}
                    </button>

                    {isAdmin &&
                      (confirmAdminBannerId === alert.id ? (
                        <div className="inline-flex items-center gap-1 rounded-lg bg-rose-900/70 px-2 py-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleAdminDeleteBanner(alert.id)}
                            className="min-h-[26px] rounded bg-white px-2 py-0.5 text-[11px] font-extrabold text-rose-800 hover:bg-rose-50 cursor-pointer"
                          >
                            {isBusy ? t.admin.deletingBtn : t.admin.confirmBtn}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmAdminBannerId(null)}
                            className="min-h-[26px] rounded px-2 py-0.5 text-[11px] font-semibold text-rose-100 hover:bg-rose-800 cursor-pointer"
                          >
                            {t.admin.cancelDeleteBtn}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmAdminBannerId(alert.id)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/40 bg-rose-800/70 px-2.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-rose-800 disabled:opacity-60 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.admin.deleteBtn}
                        </button>
                      ))}

                    <button
                      type="button"
                      onClick={() => setDismissedIds((prev) => ({ ...prev, [alert.id]: true }))}
                      aria-label={t.sos.listener.closeBannerAria}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-100 transition-colors hover:bg-rose-700 hover:text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}

            {actionError && (
              <p className="pt-1 text-xs font-semibold text-amber-200">{actionError}</p>
            )}
          </div>
        </div>
      )}

      {/* 5-Second Global Toast Banner (no raw plate shown publicly) */}
      {globalToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-3 inset-x-3 z-[1260] mx-auto max-w-xl"
        >
          <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-white shadow-2xl">
            <div className="p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
                    <BellRing className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 text-xs leading-relaxed">
                    <p className="font-extrabold text-rose-300">
                      {t.sos.listener.globalToastTitle}
                    </p>
                    <p className="mt-0.5 font-semibold text-white">
                      {globalToast.alert.message_text}
                    </p>
                    {globalToast.alert.location_hint && (
                      <p className="mt-0.5 text-[11px] font-medium text-slate-300">
                        {globalToast.alert.location_hint}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setGlobalToast(null)}
                  aria-label={t.sos.listener.closeBannerAria}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {globalToast.alert.status === 'acknowledged' && !globalToast.isClaimOpen && (
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-300 px-2.5 py-1 text-[11px] font-extrabold text-slate-950">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.sos.listener.acknowledgedBadge}
                </div>
              )}

              {!globalToast.isClaimOpen && !globalToast.isAdminConfirmOpen ? (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() =>
                        setGlobalToast((prev) =>
                          prev
                            ? {
                                ...prev,
                                isAdminConfirmOpen: true,
                                isClaimOpen: false,
                                claimError: null,
                              }
                            : prev
                        )
                      }
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-950/60 px-3 py-1.5 text-xs font-extrabold text-rose-200 transition-colors hover:bg-rose-900 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                      {t.admin.deleteBtn}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setGlobalToast((prev) => {
                        if (!prev) return prev;
                        const matchedSaved = hashToPlateRef.current.get(
                          normalizePlateHashHex(prev.alert.plate_hash)
                        );
                        return {
                          ...prev,
                          isClaimOpen: true,
                          claimPlateInput: prev.claimPlateInput || matchedSaved || '',
                          claimError: null,
                        };
                      })
                    }
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-slate-900 transition-colors hover:bg-slate-100 cursor-pointer"
                  >
                    <Car className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                    {t.sos.listener.thatsMyCarBtn}
                  </button>
                </div>
              ) : globalToast.isAdminConfirmOpen ? (
                <div className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-950/40 p-3">
                  <p className="text-xs font-bold text-rose-200">{t.admin.confirmSosDelete}</p>
                  {globalToast.claimError && (
                    <p className="text-[11px] font-semibold text-amber-300">
                      {globalToast.claimError}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={globalToast.isBusy}
                      onClick={() => void handleAdminDeleteToast()}
                      className="inline-flex min-h-[32px] items-center rounded-lg bg-rose-600 px-3 py-1 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                    >
                      {globalToast.isBusy ? t.admin.deletingBtn : t.admin.confirmBtn}
                    </button>
                    <button
                      type="button"
                      disabled={globalToast.isBusy}
                      onClick={() =>
                        setGlobalToast((prev) =>
                          prev
                            ? {
                                ...prev,
                                isAdminConfirmOpen: false,
                                claimError: null,
                                remainingMs: GLOBAL_TOAST_DURATION_MS,
                              }
                            : prev
                        )
                      }
                      className="inline-flex min-h-[32px] items-center rounded-lg border border-slate-600 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                    >
                      {t.admin.cancelDeleteBtn}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 rounded-xl border border-slate-700/80 bg-slate-800/80 p-3">
                  <label
                    htmlFor="sos-claim-plate-input"
                    className="block text-[11px] font-bold text-slate-200"
                  >
                    {t.sos.listener.enterPlateLabel}
                  </label>
                  <input
                    id="sos-claim-plate-input"
                    type="text"
                    value={globalToast.claimPlateInput}
                    onChange={(e) =>
                      setGlobalToast((prev) =>
                        prev
                          ? { ...prev, claimPlateInput: e.target.value, claimError: null }
                          : prev
                      )
                    }
                    placeholder={t.sos.listener.enterPlatePlaceholder}
                    maxLength={20}
                    autoComplete="off"
                    className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
                  />
                  <p className="text-[10px] leading-snug text-slate-400">
                    {t.sos.myPlatesTab.formatHint}
                  </p>

                  {globalToast.claimError && (
                    <p className="text-[11px] font-semibold text-rose-300">
                      {globalToast.claimError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={globalToast.isBusy}
                      onClick={() => void handleClaimRespond('acknowledged')}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-extrabold text-rose-700 hover:bg-rose-50 disabled:opacity-60 cursor-pointer"
                    >
                      {globalToast.isBusy
                        ? t.sos.listener.updatingBtn
                        : t.sos.listener.comingIn2MinBtn}
                    </button>
                    <button
                      type="button"
                      disabled={globalToast.isBusy}
                      onClick={() => void handleClaimRespond('resolved')}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.sos.listener.movedCarBtn}
                    </button>
                    <button
                      type="button"
                      disabled={globalToast.isBusy}
                      onClick={() =>
                        setGlobalToast((prev) =>
                          prev
                            ? {
                                ...prev,
                                isClaimOpen: false,
                                claimError: null,
                                remainingMs: GLOBAL_TOAST_DURATION_MS,
                              }
                            : prev
                        )
                      }
                      className="ml-auto inline-flex min-h-[34px] items-center rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
                    >
                      {t.sos.listener.cancelClaimBtn}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 5-second progress bar */}
            <div className="h-1 w-full bg-slate-800">
              <div
                className="h-full bg-rose-500 transition-[width] duration-75 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
