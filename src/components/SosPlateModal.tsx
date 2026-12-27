import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  Clock,
  Lock,
  MapPin,
  Plus,
  Send,
  Shield,
  ShieldCheck,
  Siren,
  Trash2,
  X,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { useLanguage } from '../i18n/LanguageContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  getSavedPlates,
  hashOwnerProof,
  hashPlate,
  MAX_SAVED_PLATES,
  normalizePlate,
  removePlate,
  savePlate,
} from '../utils/plateHash';
import {
  broadcastSosDeleted,
  createSosAlert,
  fetchActiveSosAlerts,
  fetchSosAlertsByIds,
  formatSosPlateCooldownMessage,
  getSentSosRecords,
  getSosPlateCooldownRemainingMinutes,
  mapSosRow,
  removeSentSosRecord,
  SosCooldownError,
  SOS_DELETED_EVENT,
  SOS_LOCAL_CHANNEL_NAME,
  SOS_LOCAL_EVENT,
  updateLocalSentSosStatus,
  type SentSosRecord,
} from '../utils/sosAlerts';
import type { SosAlert } from '../types/parking';
import {
  GeoProximityError,
  verifyGpsProximityToTarget,
} from '../utils/geoProximity';
import { getFriendlyErrorMessage } from '../utils/networkError';
import { formatElapsedTime } from '../utils/session';

export interface SosTargetLocation {
  lat: number;
  lng: number;
  label?: string;
}

interface SosPlateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onToast?: (message: string) => void;
  targetCoords?: SosTargetLocation | null;
}

type SosTab = 'send' | 'myPlates';

export const SosPlateModal: React.FC<SosPlateModalProps> = ({
  isOpen,
  onClose,
  onToast,
  targetCoords,
}) => {
  const { lang, t } = useLanguage();
  const { isAdmin, deleteRecordAsAdmin } = useAdmin();
  const [activeTab, setActiveTab] = useState<SosTab>('send');

  // Tab 1: Alert Driver
  const [plateInput, setPlateInput] = useState('');
  const [locationHint, setLocationHint] = useState('');
  const [messageText, setMessageText] = useState('');
  const [isCheckingGps, setIsCheckingGps] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sentAlerts, setSentAlerts] = useState<SentSosRecord[]>(() => getSentSosRecords());
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Admin active SOS alerts state
  const [adminAlerts, setAdminAlerts] = useState<SosAlert[]>([]);
  const [isLoadingAdminAlerts, setIsLoadingAdminAlerts] = useState(false);
  const [confirmAdminSosId, setConfirmAdminSosId] = useState<string | null>(null);
  const [deletingSosId, setDeletingSosId] = useState<string | null>(null);
  const [adminSosError, setAdminSosError] = useState<string | null>(null);

  // Tab 2: My Plate (Protection)
  const [savedPlates, setSavedPlates] = useState<string[]>(() => getSavedPlates());
  const [plateHashes, setPlateHashes] = useState<Record<string, string>>({});
  const [myPlateInput, setMyPlateInput] = useState('');
  const [myPlateError, setMyPlateError] = useState<string | null>(null);

  const normalizedTargetPlate = normalizePlate(plateInput);
  const normalizedMyPlate = normalizePlate(myPlateInput);
  const plateCooldownMinutes =
    normalizedTargetPlate.length >= 3
      ? getSosPlateCooldownRemainingMinutes(normalizedTargetPlate, nowMs)
      : 0;

  // Sync saved plates & hashes locally
  useEffect(() => {
    let cancelled = false;
    const computeHashes = async () => {
      const next: Record<string, string> = {};
      for (const p of savedPlates) {
        try {
          next[p] = await hashPlate(p);
        } catch {
          // Ignore unavailable Web Crypto edge cases
        }
      }
      if (!cancelled) {
        setPlateHashes(next);
      }
    };
    void computeHashes();
    return () => {
      cancelled = true;
    };
  }, [savedPlates]);

  const refreshSentAlerts = useCallback(async () => {
    const localRecords = getSentSosRecords();
    setSentAlerts(localRecords);
    if (localRecords.length === 0) return;

    try {
      const remoteRows = await fetchSosAlertsByIds(localRecords.map((r) => r.id));
      if (remoteRows.length === 0) return;

      const byId = new Map(remoteRows.map((row) => [row.id, row]));
      let updatedRecords = localRecords;
      for (const rec of localRecords) {
        const fresh = byId.get(rec.id);
        if (fresh && fresh.status !== rec.status) {
          updatedRecords = updateLocalSentSosStatus(rec.id, fresh.status);
        }
      }
      setSentAlerts(updatedRecords);
    } catch {
      // Keep locally saved sentAlerts intact on transient network failure
    }
  }, []);

  const loadAdminAlerts = useCallback(async () => {
    if (!isAdmin) {
      setAdminAlerts([]);
      return;
    }
    setIsLoadingAdminAlerts(true);
    try {
      const list = await fetchActiveSosAlerts();
      setAdminAlerts(list.filter((a) => a.status !== 'resolved'));
      setAdminSosError(null);
    } catch (err: unknown) {
      setAdminSosError(
        getFriendlyErrorMessage(err, t.hooks.networkError, t.admin.sosDeleteFailed)
      );
    } finally {
      setIsLoadingAdminAlerts(false);
    }
  }, [isAdmin, t.hooks.networkError, t.admin.sosDeleteFailed]);

  useEffect(() => {
    if (!isOpen) {
      setConfirmAdminSosId(null);
      setAdminSosError(null);
      return;
    }
    setSavedPlates(getSavedPlates());
    void refreshSentAlerts();
    if (isAdmin) {
      void loadAdminAlerts();
    }
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [isOpen, isAdmin, refreshSentAlerts, loadAdminAlerts]);

  useEffect(() => {
    if (!isOpen || !isAdmin) return;

    const handleLocalUpdate = (e: Event) => {
      const detail = (e as CustomEvent<SosAlert>).detail;
      if (!detail) return;
      setAdminAlerts((prev) => {
        if (detail.status === 'resolved') {
          return prev.filter((a) => a.id !== detail.id);
        }
        const exists = prev.some((a) => a.id === detail.id);
        if (!exists) return [detail, ...prev];
        return prev.map((a) => (a.id === detail.id ? detail : a));
      });
    };

    const handleDeleted = (e: Event) => {
      const deletedId = (e as CustomEvent<string>).detail;
      if (!deletedId) return;
      setAdminAlerts((prev) => prev.filter((a) => a.id !== deletedId));
      setSentAlerts(removeSentSosRecord(deletedId));
    };

    window.addEventListener(SOS_LOCAL_EVENT, handleLocalUpdate);
    window.addEventListener(SOS_DELETED_EVENT, handleDeleted);

    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      return () => {
        window.removeEventListener(SOS_LOCAL_EVENT, handleLocalUpdate);
        window.removeEventListener(SOS_DELETED_EVENT, handleDeleted);
      };
    }

    const ch = client
      .channel('admin_sos_alerts_watch')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sos_alerts' },
        () => {
          void loadAdminAlerts();
        }
      )
      .subscribe();

    return () => {
      window.removeEventListener(SOS_LOCAL_EVENT, handleLocalUpdate);
      window.removeEventListener(SOS_DELETED_EVENT, handleDeleted);
      void client.removeChannel(ch).catch(() => {});
    };
  }, [isOpen, isAdmin, loadAdminAlerts]);

  // Subscribe to Realtime updates for sent SOS alert IDs so blocked driver sees "Stižem za 2 min"
  useEffect(() => {
    const trackedIds = sentAlerts.map((r) => r.id);
    if (!isOpen || trackedIds.length === 0) return;

    const trackedSet = new Set(trackedIds);

    const handleLocalUpdate = (incoming: SosAlert) => {
      if (!trackedSet.has(incoming.id)) return;
      const next = updateLocalSentSosStatus(incoming.id, incoming.status);
      setSentAlerts(next);
    };

    const onCustomEvent = (e: Event) => {
      const detail = (e as CustomEvent<SosAlert>).detail;
      if (detail) handleLocalUpdate(detail);
    };
    window.addEventListener(SOS_LOCAL_EVENT, onCustomEvent);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(SOS_LOCAL_CHANNEL_NAME);
        bc.onmessage = (event) => {
          if (event.data && typeof event.data === 'object') {
            handleLocalUpdate(event.data as SosAlert);
          }
        };
      } catch {
        // Ignore BroadcastChannel issues
      }
    }

    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      return () => {
        window.removeEventListener(SOS_LOCAL_EVENT, onCustomEvent);
        bc?.close();
      };
    }

    const channels = trackedIds.map((id) =>
      client
        .channel(`sos_sent_${id}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'sos_alerts',
            filter: `id=eq.${id}`,
          },
          (payload) => {
            if (payload.new && typeof payload.new === 'object') {
              const mapped = mapSosRow(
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
              setSentAlerts(updateLocalSentSosStatus(mapped.id, mapped.status));
            }
          }
        )
        .subscribe()
    );

    return () => {
      window.removeEventListener(SOS_LOCAL_EVENT, onCustomEvent);
      bc?.close();
      for (const ch of channels) {
        void client.removeChannel(ch).catch(() => {});
      }
    };
  }, [isOpen, sentAlerts.map((r) => r.id).join(',')]);

  if (!isOpen) return null;

  const handleSendSos = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendError(null);

    if (normalizedTargetPlate.length < 3) {
      setSendError(t.sos.sendTab.validationPlate);
      return;
    }

    const activeCooldownMins = getSosPlateCooldownRemainingMinutes(normalizedTargetPlate);
    if (activeCooldownMins > 0) {
      setNowMs(Date.now());
      setSendError(formatSosPlateCooldownMessage(activeCooldownMins, lang));
      return;
    }

    const cleanMessage = messageText.trim().slice(0, 160);
    if (!cleanMessage) {
      setSendError(t.sos.sendTab.validationMessage);
      return;
    }

    setIsCheckingGps(true);
    let gpsReading: { lat: number; lng: number; accuracy: number };
    try {
      const check = await verifyGpsProximityToTarget(targetCoords);
      gpsReading = check.reading;
      if (!check.allowed && check.distanceMeters !== null) {
        setSendError(t.sos.sendTab.gpsTooFarError(Math.round(check.distanceMeters)));
        return;
      }
    } catch (err: unknown) {
      if (err instanceof GeoProximityError) {
        if (err.code === 'denied') {
          setSendError(t.sos.sendTab.gpsDeniedError);
        } else if (err.code === 'timeout') {
          setSendError(t.sos.sendTab.gpsTimeoutError);
        } else if (err.code === 'unsupported') {
          setSendError(t.sos.sendTab.gpsUnsupportedError);
        } else {
          setSendError(t.sos.sendTab.gpsUnavailableError);
        }
      } else {
        setSendError(t.sos.sendTab.gpsUnavailableError);
      }
      return;
    } finally {
      setIsCheckingGps(false);
    }

    setIsSending(true);
    try {
      const [plateHash, ownerProofHash] = await Promise.all([
        hashPlate(normalizedTargetPlate),
        hashOwnerProof(normalizedTargetPlate),
      ]);
      await createSosAlert({
        plateHash,
        ownerProofHash,
        normalizedPlate: normalizedTargetPlate,
        messageText: cleanMessage,
        locationHint: locationHint.trim() || undefined,
        senderLat: gpsReading.lat,
        senderLng: gpsReading.lng,
        accuracy: gpsReading.accuracy,
      });

      setNowMs(Date.now());
      setSentAlerts(getSentSosRecords());
      if (isAdmin) {
        void loadAdminAlerts();
      }
      setPlateInput('');
      setLocationHint('');
      setMessageText('');
      onToast?.(t.sos.sendTab.sentSuccessToast);
    } catch (err: unknown) {
      if (err instanceof SosCooldownError) {
        setNowMs(Date.now());
        setSendError(formatSosPlateCooldownMessage(err.remainingMinutes, lang));
        return;
      }
      setSendError(
        getFriendlyErrorMessage(err, t.hooks.networkError, t.sos.sendTab.sendFailed)
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleDismissSent = (id: string) => {
    setSentAlerts(removeSentSosRecord(id));
  };

  const handleAdminDeleteSos = async (alertId: string) => {
    setDeletingSosId(alertId);
    setAdminSosError(null);
    try {
      const ok = await deleteRecordAsAdmin('sos_alerts', alertId);
      if (!ok) {
        setAdminSosError(t.admin.sosDeleteFailed);
        return;
      }
      broadcastSosDeleted(alertId);
      setAdminAlerts((prev) => prev.filter((item) => item.id !== alertId));
      setSentAlerts((prev) => prev.filter((item) => item.id !== alertId));
      setConfirmAdminSosId(null);
      onToast?.(t.admin.sosDeletedToast);
    } catch (err: unknown) {
      setAdminSosError(
        getFriendlyErrorMessage(err, t.hooks.networkError, t.admin.sosDeleteFailed)
      );
    } finally {
      setDeletingSosId(null);
    }
  };

  const handleAddMyPlate = (e: React.FormEvent) => {
    e.preventDefault();
    setMyPlateError(null);

    if (savedPlates.length >= MAX_SAVED_PLATES) {
      setMyPlateError(t.sos.myPlatesTab.limitReached(MAX_SAVED_PLATES));
      return;
    }

    const normalized = normalizePlate(myPlateInput);
    if (normalized.length < 3) {
      setMyPlateError(t.sos.myPlatesTab.invalidPlate);
      return;
    }

    if (savedPlates.includes(normalized)) {
      setMyPlateError(t.sos.myPlatesTab.duplicatePlate);
      return;
    }

    const next = savePlate(normalized);
    setSavedPlates(next);
    setMyPlateInput('');
  };

  const handleRemoveMyPlate = (plate: string) => {
    setMyPlateError(null);
    setSavedPlates(removePlate(plate));
  };

  return (
    <div
      className="fixed inset-0 z-[1250] flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-modal-title"
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden rounded-none border-0 bg-white shadow-2xl sm:h-auto sm:max-h-[86dvh] sm:max-w-lg sm:rounded-3xl sm:border sm:border-slate-200/70 sm:bg-white/95 sm:backdrop-blur-md">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-slate-100 bg-white px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:py-4 sm:pt-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={t.sos.closeAria}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-100 sm:hidden cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              <span>{lang === 'en' ? 'Back' : 'Nazad'}</span>
            </button>
            <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs sm:flex">
              <Siren className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 id="sos-modal-title" className="truncate text-lg font-extrabold text-slate-900 sm:text-base">
              {t.sos.modalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.sos.closeAria}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900 sm:h-9 sm:w-9 sm:bg-transparent sm:text-slate-500 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="shrink-0 border-b border-slate-200/70 bg-slate-50/80 px-4 py-2.5 backdrop-blur-sm sm:px-5 sm:py-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-full border border-slate-200/70 bg-slate-200/60 p-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'send'}
              onClick={() => setActiveTab('send')}
              className={`min-h-[42px] rounded-full px-3 py-2 text-[15px] font-bold transition-all duration-200 active:scale-[0.98] sm:min-h-[38px] sm:py-1.5 sm:text-xs cursor-pointer ${
                activeTab === 'send'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.sos.tabs.send}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'myPlates'}
              onClick={() => setActiveTab('myPlates')}
              className={`min-h-[42px] rounded-full px-3 py-2 text-[15px] font-bold transition-all duration-200 active:scale-[0.98] sm:min-h-[38px] sm:py-1.5 sm:text-xs cursor-pointer ${
                activeTab === 'myPlates'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.sos.tabs.myPlates} ({savedPlates.length}/{MAX_SAVED_PLATES})
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
          {activeTab === 'send' ? (
            <>
              {/* Privacy reassurance */}
              <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-[15px] text-emerald-900 sm:rounded-xl sm:p-3 sm:text-xs">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 sm:h-4 sm:w-4" aria-hidden="true" />
                <p className="leading-relaxed font-medium">{t.sos.sendTab.privacyNote}</p>
              </div>

              {/* GPS proximity verification notice */}
              <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50/80 p-3.5 text-[15px] text-sky-950 sm:rounded-xl sm:p-3 sm:text-xs">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-sky-700 sm:h-4 sm:w-4" aria-hidden="true" />
                <p className="leading-relaxed font-medium">
                  {targetCoords
                    ? t.sos.sendTab.gpsNoticeWithTarget(
                        targetCoords.label ||
                          `${targetCoords.lat.toFixed(5)}, ${targetCoords.lng.toFixed(5)}`
                      )
                    : t.sos.sendTab.gpsNoticeNoTarget}
                </p>
              </div>

              <form onSubmit={(e) => void handleSendSos(e)} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="sos-target-plate"
                    className="block text-xs font-bold text-slate-700"
                  >
                    {t.sos.sendTab.plateLabel}
                  </label>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      id="sos-target-plate"
                      type="text"
                      value={plateInput}
                      onChange={(e) => setPlateInput(e.target.value)}
                      placeholder={t.sos.sendTab.platePlaceholder}
                      maxLength={20}
                      autoComplete="off"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm font-bold uppercase tracking-wider text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
                    {t.sos.sendTab.formatHint}
                  </p>
                  {normalizedTargetPlate && (
                    <p className="mt-1 text-[11px] font-medium text-slate-500">
                      {t.sos.sendTab.normalizedPreview}{' '}
                      <span className="font-mono font-bold text-slate-800">
                        {normalizedTargetPlate}
                      </span>
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="sos-location-hint"
                    className="block text-xs font-bold text-slate-700"
                  >
                    {t.sos.sendTab.locationLabel}
                  </label>
                  <div className="relative mt-1.5">
                    <MapPin
                      className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="sos-location-hint"
                      type="text"
                      value={locationHint}
                      onChange={(e) => setLocationHint(e.target.value)}
                      placeholder={t.sos.sendTab.locationPlaceholder}
                      maxLength={120}
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3.5 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-700">
                    {t.sos.sendTab.presetsLabel}
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {t.sos.sendTab.presets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setMessageText(preset.slice(0, 160))}
                        className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors cursor-pointer ${
                          messageText === preset
                            ? 'border-rose-300 bg-rose-50 text-rose-800'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="sos-message-text"
                      className="block text-xs font-bold text-slate-700"
                    >
                      {t.sos.sendTab.messageLabel}
                    </label>
                    <span className="font-mono text-[11px] font-medium text-slate-400">
                      {t.sos.sendTab.charCount(messageText.length, 160)}
                    </span>
                  </div>
                  <textarea
                    id="sos-message-text"
                    rows={2}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value.slice(0, 160))}
                    placeholder={t.sos.sendTab.messagePlaceholder}
                    maxLength={160}
                    className="mt-1.5 w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                </div>

                {plateCooldownMinutes > 0 && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950"
                  >
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                    <span>{formatSosPlateCooldownMessage(plateCooldownMinutes, lang)}</span>
                  </div>
                )}

                {sendError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800">
                    {sendError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isCheckingGps || isSending || plateCooldownMinutes > 0}
                  className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {isCheckingGps
                    ? t.sos.sendTab.gpsCheckingBtn
                    : isSending
                      ? t.sos.sendTab.submittingBtn
                      : plateCooldownMinutes > 0
                        ? formatSosPlateCooldownMessage(plateCooldownMinutes, lang)
                        : t.sos.sendTab.submitBtn}
                </button>
              </form>

              {/* Live status of sent SOS alerts */}
              {sentAlerts.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {t.sos.sendTab.activeTrackingTitle}
                  </h3>
                  <div className="space-y-2">
                    {sentAlerts.map((item) => {
                      const isAck = item.status === 'acknowledged';
                      const isResolved = item.status === 'resolved';
                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-3 text-xs ${
                            isAck
                              ? 'border-amber-300 bg-amber-50 text-amber-950'
                              : isResolved
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                                : 'border-slate-200 bg-slate-50 text-slate-800'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="font-semibold text-slate-900">{item.message_text}</p>
                              {item.location_hint && (
                                <p className="text-[11px] text-slate-600">{item.location_hint}</p>
                              )}
                              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                    isAck
                                      ? 'bg-amber-200/80 text-amber-950'
                                      : isResolved
                                        ? 'bg-emerald-200/80 text-emerald-950'
                                        : 'bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  {isAck || isResolved ? (
                                    <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  ) : (
                                    <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  )}
                                  {isAck
                                    ? t.sos.sendTab.statusAcknowledged
                                    : isResolved
                                      ? t.sos.sendTab.statusResolved
                                      : t.sos.sendTab.statusActive}
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {formatElapsedTime(new Date(item.created_at).getTime(), nowMs, t.time)}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {isAdmin && confirmAdminSosId !== `sent-${item.id}` && (
                                <button
                                  type="button"
                                  disabled={deletingSosId === item.id}
                                  onClick={() => setConfirmAdminSosId(`sent-${item.id}`)}
                                  className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-800 hover:bg-rose-100 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  {t.admin.deleteBtn}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDismissSent(item.id)}
                                aria-label={t.sos.sendTab.clearTrackingAria}
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-white/80 hover:text-slate-700 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {isAdmin && confirmAdminSosId === `sent-${item.id}` && (
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2">
                              <span className="text-[11px] font-bold text-rose-900">
                                {t.admin.confirmSosDelete}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingSosId === item.id}
                                  onClick={() => void handleAdminDeleteSos(item.id)}
                                  className="min-h-[28px] rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                                >
                                  {deletingSosId === item.id
                                    ? t.admin.deletingBtn
                                    : t.admin.confirmBtn}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingSosId === item.id}
                                  onClick={() => setConfirmAdminSosId(null)}
                                  className="min-h-[28px] rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                  {t.admin.cancelDeleteBtn}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Admin-only list of ALL active SOS alerts */}
              {isAdmin && (
                <div className="space-y-2 border-t border-amber-200/80 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-900">
                      <Shield className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                      {t.admin.activeSosHeading}
                    </h3>
                    <span className="font-mono text-[11px] font-bold text-amber-800">
                      {adminAlerts.length}
                    </span>
                  </div>

                  {adminSosError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
                    >
                      {adminSosError}
                    </div>
                  )}

                  {isLoadingAdminAlerts && adminAlerts.length === 0 ? (
                    <p className="text-xs text-slate-500">{t.admin.loadingSos}</p>
                  ) : adminAlerts.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-center text-xs text-slate-500">
                      {t.admin.noActiveSos}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {adminAlerts.map((alert) => {
                        const isConfirming = confirmAdminSosId === `admin-${alert.id}`;
                        const isDeleting = deletingSosId === alert.id;
                        return (
                          <div
                            key={alert.id}
                            className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1 space-y-1">
                                <p className="font-semibold text-slate-900 break-words">
                                  {alert.message_text}
                                </p>
                                {alert.location_hint && (
                                  <p className="text-[11px] text-slate-600">{alert.location_hint}</p>
                                )}
                                <p className="text-[11px] text-slate-500">
                                  {formatElapsedTime(
                                    new Date(alert.created_at).getTime(),
                                    nowMs,
                                    t.time
                                  )}
                                </p>
                              </div>

                              {!isConfirming && (
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => setConfirmAdminSosId(`admin-${alert.id}`)}
                                  className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-rose-800 hover:bg-rose-100 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  {t.admin.deleteBtn}
                                </button>
                              )}
                            </div>

                            {isConfirming && (
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2">
                                <span className="text-[11px] font-bold text-rose-900">
                                  {t.admin.confirmSosDelete}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => void handleAdminDeleteSos(alert.id)}
                                    className="min-h-[28px] rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                                  >
                                    {isDeleting ? t.admin.deletingBtn : t.admin.confirmBtn}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setConfirmAdminSosId(null)}
                                    className="min-h-[28px] rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                  >
                                    {t.admin.cancelDeleteBtn}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Privacy Badge */}
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
                <ShieldCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <p className="font-semibold leading-relaxed">{t.sos.myPlatesTab.privacyBadge}</p>
              </div>

              <form onSubmit={handleAddMyPlate} className="space-y-2.5">
                <label
                  htmlFor="sos-my-plate-input"
                  className="block text-xs font-bold text-slate-700"
                >
                  {t.sos.myPlatesTab.addLabel}
                </label>
                <div className="flex gap-2">
                  <input
                    id="sos-my-plate-input"
                    type="text"
                    value={myPlateInput}
                    onChange={(e) => setMyPlateInput(e.target.value)}
                    placeholder={t.sos.myPlatesTab.addPlaceholder}
                    maxLength={20}
                    disabled={savedPlates.length >= MAX_SAVED_PLATES}
                    autoComplete="off"
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm font-bold uppercase tracking-wider text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={savedPlates.length >= MAX_SAVED_PLATES}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {t.sos.myPlatesTab.addBtn}
                  </button>
                </div>
                <p className="text-[11px] leading-snug text-slate-500">
                  {t.sos.myPlatesTab.formatHint}
                </p>
                {normalizedMyPlate && (
                  <p className="text-[11px] font-medium text-slate-500">
                    {t.sos.sendTab.normalizedPreview}{' '}
                    <span className="font-mono font-bold text-slate-800">{normalizedMyPlate}</span>
                  </p>
                )}
                {savedPlates.length >= MAX_SAVED_PLATES && (
                  <p className="text-[11px] font-medium text-amber-700">
                    {t.sos.myPlatesTab.limitReached(MAX_SAVED_PLATES)}
                  </p>
                )}
                {myPlateError && (
                  <p className="text-xs font-semibold text-rose-700">{myPlateError}</p>
                )}
              </form>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>{t.sos.myPlatesTab.savedCount(savedPlates.length, MAX_SAVED_PLATES)}</span>
                </div>

                {savedPlates.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs leading-relaxed text-slate-500">
                    {t.sos.myPlatesTab.emptyState}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {savedPlates.map((plate) => (
                      <div
                        key={plate}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-sm font-extrabold tracking-wider text-slate-900">
                            {plate}
                          </p>
                          {plateHashes[plate] && (
                            <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
                              {t.sos.myPlatesTab.localHashPrefix} {plateHashes[plate].slice(0, 12)}...
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveMyPlate(plate)}
                          aria-label={t.sos.myPlatesTab.removeAria(plate)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 transition-colors hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
