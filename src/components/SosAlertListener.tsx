import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, Car, Check, CheckCircle2, Siren, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { SosAlert } from '../types/parking';
import {
  getSavedPlates,
  hashOwnerProof,
  hashPlate,
  MY_PLATES_STORAGE_KEY,
  normalizePlate,
  PLATES_CHANGED_EVENT,
} from '../utils/plateHash';
import {
  fetchActiveSosAlerts,
  fetchPublicSosAlertById,
  mapSosRow,
  respondToSosAlert,
  SOS_LOCAL_CHANNEL_NAME,
  SOS_LOCAL_EVENT,
} from '../utils/sosAlerts';

interface MatchedSosAlert {
  alert: SosAlert;
  plate: string;
}

interface GlobalSosToastState {
  alert: SosAlert;
  isClaimOpen: boolean;
  claimPlateInput: string;
  claimError: string | null;
  isBusy: boolean;
  remainingMs: number;
}

const GLOBAL_TOAST_DURATION_MS = 5000;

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
  const tRef = useRef(t);
  tRef.current = t;

  const [savedPlates, setSavedPlates] = useState<string[]>(() => getSavedPlates());
  const [matchedAlerts, setMatchedAlerts] = useState<MatchedSosAlert[]>([]);
  const [busyAlertIds, setBusyAlertIds] = useState<Record<string, boolean>>({});
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [globalToast, setGlobalToast] = useState<GlobalSosToastState | null>(null);

  const hashToPlateRef = useRef<Map<string, string>>(new Map());
  const chimedIdsRef = useRef<Set<string>>(new Set());
  const toastedIdsRef = useRef<Set<string>>(new Set());

  const rebuildHashMap = useCallback(async (plates: string[]) => {
    const map = new Map<string, string>();
    for (const plate of plates) {
      try {
        const digest = await hashPlate(plate);
        map.set(digest, plate);
      } catch {
        // Ignore Web Crypto issues
      }
    }
    hashToPlateRef.current = map;
    return map;
  }, []);

  const syncActiveMatches = useCallback(
    async (plates: string[], playChimeOnNew: boolean) => {
      if (plates.length === 0) {
        hashToPlateRef.current = new Map();
        setMatchedAlerts([]);
        return;
      }

      const map = await rebuildHashMap(plates);
      if (map.size === 0) {
        setMatchedAlerts([]);
        return;
      }

      try {
        const active = await fetchActiveSosAlerts();
        const now = Date.now();
        const matches: MatchedSosAlert[] = [];
        let hasNewChime = false;

        for (const alert of active) {
          if (alert.status === 'resolved') continue;
          if (new Date(alert.expires_at).getTime() <= now) continue;
          const plate = map.get(alert.plate_hash);
          if (!plate) continue;

          matches.push({ alert, plate });
          if (!chimedIdsRef.current.has(alert.id)) {
            chimedIdsRef.current.add(alert.id);
            hasNewChime = true;
          }
        }

        setMatchedAlerts(matches);
        if (playChimeOnNew && hasNewChime) {
          playSosChime();
        }
      } catch {
        // Keep listener silent on transient network issues
      }
    },
    [rebuildHashMap]
  );

  // Listen for local plate additions/removals
  useEffect(() => {
    const handlePlatesChange = () => {
      setSavedPlates(getSavedPlates());
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === MY_PLATES_STORAGE_KEY) {
        setSavedPlates(getSavedPlates());
      }
    };

    window.addEventListener(PLATES_CHANGED_EVENT, handlePlatesChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(PLATES_CHANGED_EVENT, handlePlatesChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // Re-sync persistent owner matches whenever saved plates change
  useEffect(() => {
    void syncActiveMatches(savedPlates, true);
  }, [savedPlates, syncActiveMatches]);

  // Subscribe to all SOS Realtime events (for both saved-plate persistent alerts and 5-second global toast)
  useEffect(() => {
    const handleIncomingAlert = (incoming: SosAlert, isNewInsert: boolean) => {
      const now = Date.now();
      if (incoming.status === 'resolved' || new Date(incoming.expires_at).getTime() <= now) {
        setMatchedAlerts((prev) => prev.filter((item) => item.alert.id !== incoming.id));
        setGlobalToast((prev) => (prev && prev.alert.id === incoming.id ? null : prev));
        return;
      }

      const matchedPlate = hashToPlateRef.current.get(incoming.plate_hash);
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
        return;
      }

      // Not in local saved plates: update existing toast if matching, or open 5-second toast on INSERT
      if (!isNewInsert) {
        setGlobalToast((prev) =>
          prev && prev.alert.id === incoming.id ? { ...prev, alert: incoming } : prev
        );
        return;
      }

      if (toastedIdsRef.current.has(incoming.id)) return;
      toastedIdsRef.current.add(incoming.id);

      setGlobalToast({
        alert: incoming,
        isClaimOpen: false,
        claimPlateInput: '',
        claimError: null,
        isBusy: false,
        remainingMs: GLOBAL_TOAST_DURATION_MS,
      });
    };

    const onLocalSos = (e: Event) => {
      const detail = (e as CustomEvent<SosAlert>).detail;
      if (detail) {
        handleIncomingAlert(detail, detail.status === 'active');
      }
    };
    window.addEventListener(SOS_LOCAL_EVENT, onLocalSos);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(SOS_LOCAL_CHANNEL_NAME);
        bc.onmessage = (event) => {
          if (event.data && typeof event.data === 'object') {
            const alert = event.data as SosAlert;
            handleIncomingAlert(alert, alert.status === 'active');
          }
        };
      } catch {
        // Ignore BroadcastChannel errors
      }
    }

    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      return () => {
        window.removeEventListener(SOS_LOCAL_EVENT, onLocalSos);
        bc?.close();
      };
    }

    const channel = client
      .channel('sos_alerts_global_and_local_watch')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'sos_alerts',
        },
        async (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id?: string | number } | null)?.id;
            if (deletedId !== undefined && deletedId !== null) {
              const idStr = String(deletedId);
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

            if (payload.eventType === 'INSERT') {
              // Read safe public fields from active_sos_alerts_public (never owner_proof_hash or raw plates)
              const safePublicAlert = await fetchPublicSosAlertById(fallbackMapped.id);
              handleIncomingAlert(safePublicAlert ?? fallbackMapped, true);
            } else {
              handleIncomingAlert(fallbackMapped, false);
            }
          }
        }
      )
      .subscribe();

    return () => {
      window.removeEventListener(SOS_LOCAL_EVENT, onLocalSos);
      bc?.close();
      void client.removeChannel(channel);
    };
  }, []);

  // 5-second countdown timer for the global toast banner (paused while user enters borrowed car plate)
  const activeToastId = globalToast?.alert.id ?? null;
  const isClaimOpen = globalToast?.isClaimOpen ?? false;

  useEffect(() => {
    if (!activeToastId || isClaimOpen) return;

    let lastTick = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const delta = now - lastTick;
      lastTick = now;

      setGlobalToast((prev) => {
        if (!prev || prev.alert.id !== activeToastId || prev.isClaimOpen) {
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
  }, [activeToastId, isClaimOpen]);

  // Persistent banner owner response (plate saved in localStorage)
  const handleRespond = async (
    alertId: string,
    newStatus: 'acknowledged' | 'resolved'
  ) => {
    const match = matchedAlerts.find((item) => item.alert.id === alertId);
    const localPlates = getSavedPlates();
    const matchedLocalPlate =
      match && localPlates.includes(match.plate) ? match.plate : null;

    if (!matchedLocalPlate) {
      setActionError(tRef.current.sos.listener.proofRejected);
      return;
    }

    setBusyAlertIds((prev) => ({ ...prev, [alertId]: true }));
    setActionError(null);
    try {
      const proof = await hashOwnerProof(matchedLocalPlate);
      const ok = await respondToSosAlert({
        alertId,
        ownerProofHash: proof,
        newStatus,
      });

      if (!ok) {
        setActionError(tRef.current.sos.listener.proofRejected);
        return;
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
    } catch {
      setActionError(tRef.current.sos.listener.updateFailed);
    } finally {
      setBusyAlertIds((prev) => ({ ...prev, [alertId]: false }));
    }
  };

  // Global toast borrowed/other car claim response (plate typed manually by driver)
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
      const proof = await hashOwnerProof(normalized);
      const ok = await respondToSosAlert({
        alertId: globalToast.alert.id,
        ownerProofHash: proof,
        newStatus,
      });

      if (!ok) {
        setGlobalToast((prev) =>
          prev
            ? {
                ...prev,
                isBusy: false,
                claimError: tRef.current.sos.listener.wrongPlateError,
              }
            : prev
        );
        return;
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
    } catch {
      setGlobalToast((prev) =>
        prev
          ? {
              ...prev,
              isBusy: false,
              claimError: tRef.current.sos.listener.updateFailed,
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

              {!globalToast.isClaimOpen ? (
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setGlobalToast((prev) =>
                        prev ? { ...prev, isClaimOpen: true, claimError: null } : prev
                      )
                    }
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-slate-900 transition-colors hover:bg-slate-100 cursor-pointer"
                  >
                    <Car className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                    {t.sos.listener.thatsMyCarBtn}
                  </button>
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
