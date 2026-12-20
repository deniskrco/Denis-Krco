import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Send,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../i18n/LanguageContext';
import {
  getNotificationPermission,
  getNotificationsEnabledPreference,
  getSpotNotificationsEnabledPreference,
  isNotificationSupported,
  NOTIFICATIONS_CHANGED_EVENT,
  NOTIFICATIONS_ENABLED_STORAGE_KEY,
  requestBrowserNotificationPermission,
  setNotificationsEnabledPreference,
  setSpotNotificationsEnabledPreference,
  showBrowserNotificationDetailed,
  type BrowserNotificationPermission,
} from '../utils/browserNotifications';
import {
  forceSubscribeAndSavePlate,
  type ForceSubscribeResult,
  syncPushSubscriptionsForSavedPlates,
} from '../utils/webPush';
import {
  DEFAULT_AUDIT_PLATE,
  runSosPlateDryRunAudit,
  type SosAuditReport,
} from '../utils/sosAudit';
import {
  addSosDiagnosticLog,
  ALLOW_SELF_NOTIFY_STORAGE_KEY,
  clearSosDiagnosticLogs,
  getSosDiagnosticsSnapshot,
  setAllowSelfSosNotify,
  SOS_DIAGNOSTICS_EVENT,
  type SosDiagnosticsSnapshot,
} from '../utils/sosDiagnostics';
import {
  clearSwPushTelemetry,
  readSwPushTelemetry,
  sendLocalSwTestNotification,
  type SwPushTelemetry,
} from '../utils/swPushTelemetry';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getSavedPlateHashes, syncSavedPlateHashes } from '../utils/plateHash';

interface NotificationToggleProps {
  variant?: 'header' | 'panel';
}

export const NotificationToggle: React.FC<NotificationToggleProps> = ({
  variant = 'header',
}) => {
  const { t } = useLanguage();
  const { isIOS, isInstalled } = usePWAInstall();

  const [isOpen, setIsOpen] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);
  const [supported] = useState<boolean>(() => isNotificationSupported());
  const [permission, setPermission] = useState<BrowserNotificationPermission>(() =>
    getNotificationPermission()
  );
  const [enabledPref, setEnabledPref] = useState<boolean>(() =>
    getNotificationsEnabledPreference()
  );
  const [spotsEnabled, setSpotsEnabled] = useState<boolean>(() =>
    getSpotNotificationsEnabledPreference()
  );
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
  const [diagnostics, setDiagnostics] = useState<SosDiagnosticsSnapshot>(() =>
    getSosDiagnosticsSnapshot()
  );
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditReport, setAuditReport] = useState<SosAuditReport | null>(null);
  const [isForceSubscribing, setIsForceSubscribing] = useState(false);
  const [forceSubResult, setForceSubResult] = useState<ForceSubscribeResult | null>(null);
  const [swTelemetry, setSwTelemetry] = useState<SwPushTelemetry>({
    lastPushAt: null,
    pushCount: 0,
    payloadPreview: null,
    plateHash: null,
  });
  const [isRefreshingTelemetry, setIsRefreshingTelemetry] = useState(false);
  const [isClearingTelemetry, setIsClearingTelemetry] = useState(false);
  const [isSendingLocalSwTest, setIsSendingLocalSwTest] = useState(false);
  const [localSwTestResult, setLocalSwTestResult] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [isRunningE2e, setIsRunningE2e] = useState(false);
  const [e2eResult, setE2eResult] = useState<{
    ok: boolean;
    statusLine: string;
    rawJson: string;
  } | null>(null);

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const needsIOSHomeScreen = isIOS && !isInstalled;
  const isActive = supported && permission === 'granted' && enabledPref;

  useEffect(() => {
    const syncState = () => {
      setPermission(getNotificationPermission());
      setEnabledPref(getNotificationsEnabledPreference());
      setSpotsEnabled(getSpotNotificationsEnabledPreference());
    };
    const syncDiagnostics = () => {
      setDiagnostics(getSosDiagnosticsSnapshot());
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === NOTIFICATIONS_ENABLED_STORAGE_KEY || e.key === null) {
        syncState();
      }
      if (e.key === ALLOW_SELF_NOTIFY_STORAGE_KEY || e.key === null) {
        syncDiagnostics();
      }
    };

    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, syncState);
    window.addEventListener(SOS_DIAGNOSTICS_EVENT, syncDiagnostics);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, syncState);
      window.removeEventListener(SOS_DIAGNOSTICS_EVENT, syncDiagnostics);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const refreshSwTelemetry = async () => {
    setIsRefreshingTelemetry(true);
    try {
      const next = await readSwPushTelemetry();
      setSwTelemetry(next);
    } finally {
      setIsRefreshingTelemetry(false);
    }
  };

  useEffect(() => {
    if (!isDiagnosticsOpen) return;
    void refreshSwTelemetry();
  }, [isDiagnosticsOpen, diagnostics.swPushReceivedCount]);

  useEffect(() => {
    if (variant !== 'header' || !isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [variant, isOpen]);

  const handleEnable = async () => {
    if (!supported || needsIOSHomeScreen) {
      return;
    }

    setIsRequesting(true);
    try {
      const nextPerm = await requestBrowserNotificationPermission();
      setPermission(nextPerm);
      if (nextPerm === 'granted') {
        setNotificationsEnabledPreference(true);
        setEnabledPref(true);
        void syncPushSubscriptionsForSavedPlates();
      } else {
        setNotificationsEnabledPreference(false);
        setEnabledPref(false);
      }
    } finally {
      setIsRequesting(false);
    }
  };

  const handleDisable = () => {
    setNotificationsEnabledPreference(false);
    setEnabledPref(false);
  };

  const handleToggleSpots = (checked: boolean) => {
    setSpotNotificationsEnabledPreference(checked);
    setSpotsEnabled(checked);
  };

  const handleSendTestNotification = async () => {
    setIsSendingTest(true);
    setTestFeedback(null);
    try {
      const res = await showBrowserNotificationDetailed({
        title: t.notifications.testTitle,
        body: t.notifications.testBody,
        tag: `parkingsabac-test-${Date.now()}`,
        url: '/',
      });
      if (res.ok) {
        const msg =
          res.via === 'service_worker' ? t.notifications.testSentSw : t.notifications.testSentBrowser;
        setTestFeedback({ ok: true, text: msg });
        addSosDiagnosticLog('info', `Test notification sent via ${res.via}`);
      } else {
        const reason =
          res.via === 'unsupported'
            ? t.notifications.testFailedUnsupported
            : res.via === 'disabled'
              ? t.notifications.testFailedNotEnabled
              : res.via === 'permission_not_granted'
                ? permission === 'denied'
                  ? t.notifications.testFailedBlocked
                  : t.notifications.testFailedNotEnabled
                : res.error || t.notifications.testFailedUnsupported;
        setTestFeedback({ ok: false, text: reason });
        addSosDiagnosticLog('warn', `Test notification skipped/failed: ${res.via}`);
      }
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleToggleSelfNotify = (checked: boolean) => {
    setAllowSelfSosNotify(checked);
    setDiagnostics(getSosDiagnosticsSnapshot());
  };

  const handleRunSa123baAudit = async (dryRun: boolean = true) => {
    setIsAuditing(true);
    try {
      const report = await runSosPlateDryRunAudit(DEFAULT_AUDIT_PLATE, { dryRun });
      setAuditReport(report);
      setDiagnostics(getSosDiagnosticsSnapshot());
    } finally {
      setIsAuditing(false);
    }
  };

  const handleForceSubscribeSa123ba = async () => {
    setIsForceSubscribing(true);
    setForceSubResult(null);
    try {
      const result = await forceSubscribeAndSavePlate(DEFAULT_AUDIT_PLATE);
      setForceSubResult(result);
      setDiagnostics(getSosDiagnosticsSnapshot());
    } finally {
      setIsForceSubscribing(false);
    }
  };

  const handleClearSwTelemetry = async () => {
    setIsClearingTelemetry(true);
    try {
      await clearSwPushTelemetry();
      setSwTelemetry({
        lastPushAt: null,
        pushCount: 0,
        payloadPreview: null,
        plateHash: null,
      });
      addSosDiagnosticLog('info', '[sw-telemetry] cleared IndexedDB push telemetry');
    } catch (err) {
      addSosDiagnosticLog(
        'warn',
        `[sw-telemetry] failed to clear IndexedDB: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setIsClearingTelemetry(false);
    }
  };

  const handleSendLocalSwTest = async () => {
    setIsSendingLocalSwTest(true);
    setLocalSwTestResult(null);
    try {
      const res = await sendLocalSwTestNotification({
        title: t.notifications.diagnosticsLocalSwTestTitle,
        body: t.notifications.diagnosticsLocalSwTestBody,
      });
      if (res.ok) {
        const text = res.usedFallback
          ? t.notifications.diagnosticsLocalSwTestFallback(res.error ?? 'unknown')
          : t.notifications.diagnosticsLocalSwTestOk;
        setLocalSwTestResult({ ok: true, text });
        addSosDiagnosticLog(
          res.usedFallback ? 'warn' : 'info',
          `[local-sw-test] OK${res.usedFallback ? ` (fallback: ${res.error})` : ''}`
        );
      } else {
        const errText = res.error ?? 'unknown error';
        setLocalSwTestResult({
          ok: false,
          text: t.notifications.diagnosticsLocalSwTestErr(errText),
        });
        addSosDiagnosticLog('warn', `[local-sw-test] FAILED: ${errText}`);
      }
    } finally {
      setIsSendingLocalSwTest(false);
    }
  };

  const handleEndToEndPushCheck = async () => {
    setIsRunningE2e(true);
    setE2eResult(null);
    let localOk = false;
    let localErr: string | null = null;

    // Step 1: Direct local notification via active Service Worker
    try {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        throw new Error('Notifications unsupported');
      }
      if (Notification.permission !== 'granted') {
        throw new Error(`permission=${Notification.permission}`);
      }
      if (!('serviceWorker' in navigator)) {
        throw new Error('SW unsupported');
      }
      let registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        registration = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('SW timeout')), 3000)
          ),
        ]);
      }
      if (!registration || !registration.active) {
        throw new Error('No active SW');
      }
      await registration.showNotification('Test Lokalno', {
        body: 'Samsung prikaz radi',
      });
      localOk = true;
    } catch (err) {
      localErr = err instanceof Error ? err.message : String(err);
    }

    // Step 2: Call deployed send-sos-push Edge Function with currently saved plate_hash
    let status: number | null = null;
    let sent = 0;
    let failed = 0;
    let removed = 0;
    let pushErr: string | null = null;

    try {
      const cached = getSavedPlateHashes();
      const entries =
        Object.entries(cached).length > 0
          ? Object.entries(cached)
          : Object.entries(await syncSavedPlateHashes());

      if (entries.length === 0) {
        throw new Error('No saved plate_hash found');
      }
      if (!isSupabaseConfigured || !supabase) {
        throw new Error('Supabase not configured');
      }

      const [plate, plateHash] = entries[0];
      const invokeRes = await supabase.functions.invoke('send-sos-push', {
        body: {
          plate_hash: plateHash,
          plate,
          message: 'End-to-End Push Check',
          dry_run: false,
        },
      });

      const maybeResp = (invokeRes as { response?: Response }).response;
      status = maybeResp?.status ?? null;

      if (invokeRes.error) {
        let bodyRaw = '';
        const ctx = (invokeRes.error as { context?: unknown }).context;
        if (ctx && typeof ctx === 'object' && 'status' in ctx) {
          const resp = ctx as Response;
          if (typeof resp.status === 'number') status = resp.status;
          if (typeof resp.clone === 'function') {
            try {
              bodyRaw = (await resp.clone().text()).trim();
            } catch {
              bodyRaw = '';
            }
          }
        }
        if (bodyRaw) {
          try {
            const parsed = JSON.parse(bodyRaw) as Record<string, unknown>;
            sent = typeof parsed.sent === 'number' ? parsed.sent : 0;
            failed = typeof parsed.failed === 'number' ? parsed.failed : 0;
            removed = typeof parsed.removed === 'number' ? parsed.removed : 0;
            pushErr =
              typeof parsed.error === 'string' && parsed.error.trim()
                ? parsed.error.trim()
                : invokeRes.error.message;
          } catch {
            pushErr = bodyRaw.slice(0, 300);
          }
        } else {
          pushErr =
            invokeRes.error instanceof Error
              ? invokeRes.error.message
              : String(invokeRes.error);
        }
      } else {
        status = status ?? 200;
        const rawData =
          typeof invokeRes.data === 'string'
            ? (JSON.parse(invokeRes.data) as Record<string, unknown>)
            : ((invokeRes.data ?? {}) as Record<string, unknown>);
        sent = typeof rawData.sent === 'number' ? rawData.sent : 0;
        failed = typeof rawData.failed === 'number' ? rawData.failed : 0;
        removed = typeof rawData.removed === 'number' ? rawData.removed : 0;

        if (typeof rawData.error === 'string' && rawData.error.trim()) {
          pushErr = rawData.error.trim();
        } else if (Array.isArray(rawData.errors) && rawData.errors.length > 0) {
          const first = rawData.errors[0] as { error?: unknown } | undefined;
          if (first && typeof first.error === 'string' && first.error.trim()) {
            pushErr = first.error.trim();
          }
        } else if (Array.isArray(rawData.results)) {
          const failedItem = rawData.results.find(
            (item) => item && typeof item === 'object' && (item as { ok?: unknown }).ok === false
          ) as { error?: unknown } | undefined;
          if (failedItem && typeof failedItem.error === 'string' && failedItem.error.trim()) {
            pushErr = failedItem.error.trim();
          }
        }
      }
    } catch (err) {
      pushErr = err instanceof Error ? err.message : String(err);
    }

    const compact: {
      status: number | null;
      sent: number;
      failed: number;
      removed: number;
      error?: string;
    } = {
      status,
      sent,
      failed,
      removed,
      ...(pushErr ? { error: pushErr } : {}),
    };

    const localPart = localOk ? 'Local: OK' : `Local: ERR (${localErr ?? 'unknown'})`;
    const pushPart = pushErr
      ? `Push: HTTP ${status ?? 'ERR'} (sent=${sent}, failed=${failed}, removed=${removed}) — ${pushErr}`
      : `Push: HTTP ${status ?? 200} (sent=${sent}, failed=${failed}, removed=${removed})`;

    setE2eResult({
      ok: localOk && !pushErr && failed === 0,
      statusLine: `${localPart} | ${pushPart}`,
      rawJson: JSON.stringify(compact, null, 2),
    });
    setIsRunningE2e(false);
  };

  const statusText = !supported
    ? needsIOSHomeScreen
      ? t.notifications.iosHintBody
      : t.notifications.statusUnsupported
    : permission === 'denied'
      ? t.notifications.statusBlocked
      : isActive
        ? t.notifications.statusOn
        : t.notifications.statusOff;

  const renderBodyContent = () => (
    <div className="space-y-3">
      {needsIOSHomeScreen && (
        <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950">
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-extrabold">{t.notifications.iosHintTitle}</p>
            <p className="leading-relaxed text-blue-900">{t.notifications.iosHintBody}</p>
          </div>
        </div>
      )}

      <div
        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
          isActive
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : permission === 'denied'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-slate-200 bg-slate-50 text-slate-700'
        }`}
      >
        {isActive ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
        ) : permission === 'denied' || !supported ? (
          <BellOff className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
        ) : (
          <Bell className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
        )}
        <span className="leading-snug">{statusText}</span>
      </div>

      {supported && !needsIOSHomeScreen && permission !== 'denied' && (
        <div className="space-y-2.5">
          {isActive && (
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={spotsEnabled}
                onChange={(e) => handleToggleSpots(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
              <span>{t.notifications.includeSpotsLabel}</span>
            </label>
          )}

          {isActive ? (
            <div className="space-y-2">
              <button
                type="button"
                disabled={isSendingTest}
                onClick={() => void handleSendTestNotification()}
                className="flex w-full min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-900 transition-colors hover:bg-blue-100 disabled:opacity-60 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t.notifications.testBtn}
              </button>

              <button
                type="button"
                onClick={handleDisable}
                className="flex w-full min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
              >
                <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                {t.notifications.disableBtn}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isRequesting}
              onClick={() => void handleEnable()}
              className="flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
              {isRequesting ? t.notifications.enablingBtn : t.notifications.enableBtn}
            </button>
          )}

          {testFeedback && (
            <p
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                testFeedback.ok
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              {testFeedback.text}
            </p>
          )}
        </div>
      )}

      {/* Collapsible Live SOS Realtime & Notification Diagnostics */}
      <div className="border-t border-slate-100 pt-2">
        <button
          type="button"
          onClick={() => setIsDiagnosticsOpen((prev) => !prev)}
          className="flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-[11px] font-bold text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            {t.notifications.diagnosticsToggle}
          </span>
          {isDiagnosticsOpen ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        {isDiagnosticsOpen && (
          <div className="mt-2 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[10px] text-slate-700">
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-medium">
              <span className="text-slate-500">{t.notifications.diagnosticsRealtimePg}</span>
              <span className="font-mono font-bold text-slate-900 text-right">
                {diagnostics.realtimePgStatus}
              </span>
              <span className="text-slate-500">{t.notifications.diagnosticsRealtimeBc}</span>
              <span className="font-mono font-bold text-slate-900 text-right">
                {diagnostics.realtimeBroadcastStatus}
              </span>
              <span className="text-slate-500">{t.notifications.diagnosticsLastPoll}</span>
              <span className="font-mono font-semibold text-slate-800 text-right">
                {diagnostics.lastPollAt
                  ? `${new Date(diagnostics.lastPollAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })} (${diagnostics.lastPollCount})`
                  : t.notifications.diagnosticsNeverPolled}
              </span>
              <span className="text-slate-500">{t.notifications.diagnosticsSavedPlates}</span>
              <span className="font-mono font-bold text-slate-900 text-right">
                {diagnostics.savedPlatesCount}
              </span>
              <span className="text-slate-500">{t.notifications.diagnosticsSwPushCount}</span>
              <span className="font-mono font-bold text-slate-900 text-right">
                {diagnostics.swPushReceivedCount}
                {diagnostics.lastSwPushAt
                  ? ` (${new Date(diagnostics.lastSwPushAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })})`
                  : ''}
              </span>
            </div>

            {/* Persistent IndexedDB SW Push Delivery Telemetry */}
            <div className="border-t border-slate-200/80 pt-1.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-slate-600">
                  {t.notifications.diagnosticsTelemetryTitle}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isRefreshingTelemetry}
                    onClick={() => void refreshSwTelemetry()}
                    className="inline-flex items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[9px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-2.5 w-2.5 ${isRefreshingTelemetry ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    {t.notifications.diagnosticsTelemetryRefreshBtn}
                  </button>
                  <button
                    type="button"
                    disabled={isClearingTelemetry}
                    onClick={() => void handleClearSwTelemetry()}
                    className="inline-flex items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[9px] font-bold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 cursor-pointer"
                  >
                    <Trash2 className="h-2.5 w-2.5" aria-hidden="true" />
                    {t.notifications.diagnosticsTelemetryClearBtn}
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-1">
                <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                  <span className="text-slate-500">
                    {t.notifications.diagnosticsTelemetryCount}
                  </span>
                  <span className="font-mono font-bold text-slate-900 text-right">
                    {swTelemetry.pushCount}
                  </span>
                  <span className="text-slate-500">
                    {t.notifications.diagnosticsTelemetryLastAt}
                  </span>
                  <span className="font-mono font-semibold text-slate-800 text-right">
                    {swTelemetry.lastPushAt
                      ? new Date(swTelemetry.lastPushAt).toLocaleString()
                      : t.notifications.diagnosticsTelemetryNever}
                  </span>
                </div>
                {swTelemetry.plateHash && (
                  <p className="font-mono text-[9px] text-slate-600 break-all">
                    <span className="font-bold">
                      {t.notifications.diagnosticsTelemetryPlateHash}
                    </span>{' '}
                    {swTelemetry.plateHash}
                  </p>
                )}
                <div>
                  <span className="block text-slate-500 font-semibold">
                    {t.notifications.diagnosticsTelemetryPayload}
                  </span>
                  <pre className="mt-0.5 max-h-20 overflow-auto rounded border border-slate-200 bg-slate-50 p-1 font-mono text-[9px] leading-tight text-slate-800 whitespace-pre-wrap break-all">
                    {swTelemetry.payloadPreview ?? t.notifications.diagnosticsTelemetryEmpty}
                  </pre>
                </div>
              </div>
            </div>

            {/* Live Web Push Step Pipeline Status */}
            <div className="border-t border-slate-200/80 pt-1.5 space-y-1">
              <p className="font-bold text-slate-600">{t.notifications.diagnosticsPipelineTitle}</p>
              <div className="flex flex-wrap gap-1 font-mono text-[9px] font-bold">
                <span
                  className={`rounded px-1.5 py-0.5 border ${
                    diagnostics.pushPipeline.vapid === 'VAPID_OK'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-rose-200 bg-rose-50 text-rose-900'
                  }`}
                >
                  {diagnostics.pushPipeline.vapid}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 border ${
                    diagnostics.pushPipeline.sw === 'SW_READY'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : diagnostics.pushPipeline.sw === 'SW_ERR' ||
                          diagnostics.pushPipeline.sw === 'SW_NOT_READY' ||
                          diagnostics.pushPipeline.sw === 'SW_UNSUPPORTED'
                        ? 'border-rose-200 bg-rose-50 text-rose-900'
                        : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {diagnostics.pushPipeline.sw}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 border ${
                    diagnostics.pushPipeline.push === 'SUBSCRIBED'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : diagnostics.pushPipeline.push === 'SUB_ERR' ||
                          diagnostics.pushPipeline.push === 'PUSH_UNSUPPORTED'
                        ? 'border-rose-200 bg-rose-50 text-rose-900'
                        : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {diagnostics.pushPipeline.push}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 border ${
                    diagnostics.pushPipeline.plate === 'PLATE_OK'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : diagnostics.pushPipeline.plate === 'PLATE_EMPTY'
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {diagnostics.pushPipeline.plate}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 border ${
                    diagnostics.pushPipeline.db === 'DB_UPSERT_OK'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : diagnostics.pushPipeline.db === 'DB_UPSERT_ERR'
                        ? 'border-rose-200 bg-rose-50 text-rose-900'
                        : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {diagnostics.pushPipeline.db}
                </span>
              </div>
              {diagnostics.pushPipeline.endpointHost && (
                <p className="font-mono text-[10px] text-slate-600 break-all">
                  Endpoint: {diagnostics.pushPipeline.endpointHost}
                </p>
              )}
              {diagnostics.pushPipeline.lastError && (
                <p className="rounded border border-rose-200 bg-rose-50 px-1.5 py-1 font-mono text-[10px] text-rose-900 break-words">
                  {diagnostics.pushPipeline.lastError}
                </p>
              )}
            </div>

            <div className="border-t border-slate-200/80 pt-1.5 space-y-1.5">
              <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={diagnostics.allowSelfNotify}
                  onChange={(e) => handleToggleSelfNotify(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                />
                <span className="leading-snug">
                  <span className="block">{t.notifications.diagnosticsSelfNotifyLabel}</span>
                  <span className="block font-normal text-slate-500">
                    {t.notifications.diagnosticsSelfNotifyHint}
                  </span>
                </span>
              </label>

              <button
                type="button"
                disabled={isForceSubscribing}
                onClick={() => void handleForceSubscribeSa123ba()}
                className="flex w-full min-h-[30px] items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-950 transition-colors hover:bg-emerald-100 disabled:opacity-60 cursor-pointer"
              >
                <BellRing className="h-3 w-3 shrink-0" aria-hidden="true" />
                {isForceSubscribing
                  ? t.notifications.diagnosticsForceSubscribing
                  : t.notifications.diagnosticsForceSubscribeBtn}
              </button>

              {forceSubResult && (
                <div
                  className={`rounded-lg border px-2 py-1.5 font-mono text-[10px] leading-snug break-words ${
                    forceSubResult.ok
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                      : 'border-rose-200 bg-rose-50 text-rose-950'
                  }`}
                >
                  <div>
                    <span className="font-bold">Step:</span> {forceSubResult.step} ·{' '}
                    <span className="font-bold">VAPID:</span> {forceSubResult.vapidStatus} ·{' '}
                    <span className="font-bold">perm:</span> {forceSubResult.permission}
                  </div>
                  {forceSubResult.endpointHost && (
                    <div>
                      <span className="font-bold">Endpoint:</span> {forceSubResult.endpointHost}
                    </div>
                  )}
                  {forceSubResult.plateHashPrefix && (
                    <div>
                      <span className="font-bold">Plate:</span> {forceSubResult.plate} (#
                      {forceSubResult.plateHashPrefix})
                    </div>
                  )}
                  {forceSubResult.error && (
                    <div className="mt-0.5 font-semibold">{forceSubResult.error}</div>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={isAuditing}
                onClick={() => void handleRunSa123baAudit(true)}
                className="flex w-full min-h-[30px] items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10px] font-extrabold text-amber-950 transition-colors hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
              >
                <Activity className="h-3 w-3 shrink-0" aria-hidden="true" />
                {isAuditing ? t.notifications.diagnosticsAuditRunning : t.notifications.diagnosticsAuditBtn}
              </button>

              <button
                type="button"
                disabled={isAuditing}
                onClick={() => void handleRunSa123baAudit(false)}
                className="flex w-full min-h-[30px] items-center justify-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1 text-[10px] font-extrabold text-blue-950 transition-colors hover:bg-blue-100 disabled:opacity-60 cursor-pointer"
              >
                <Send className="h-3 w-3 shrink-0" aria-hidden="true" />
                {isAuditing
                  ? t.notifications.diagnosticsSendingLivePush
                  : t.notifications.diagnosticsSendLivePushBtn}
              </button>

              <button
                type="button"
                disabled={isSendingLocalSwTest}
                onClick={() => void handleSendLocalSwTest()}
                className="flex w-full min-h-[30px] items-center justify-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-[10px] font-extrabold text-indigo-950 transition-colors hover:bg-indigo-100 disabled:opacity-60 cursor-pointer"
              >
                <BellRing className="h-3 w-3 shrink-0" aria-hidden="true" />
                {isSendingLocalSwTest
                  ? t.notifications.diagnosticsLocalSwTestSending
                  : t.notifications.diagnosticsLocalSwTestBtn}
              </button>

              {localSwTestResult && (
                <p
                  className={`rounded-lg border px-2 py-1 font-mono text-[10px] leading-snug break-words ${
                    localSwTestResult.ok
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                      : 'border-rose-200 bg-rose-50 text-rose-950'
                  }`}
                >
                  {localSwTestResult.text}
                </p>
              )}

              <button
                type="button"
                disabled={isRunningE2e}
                onClick={() => void handleEndToEndPushCheck()}
                className="flex w-full min-h-[32px] items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[10px] font-extrabold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
              >
                <Activity className="h-3 w-3 shrink-0" aria-hidden="true" />
                {isRunningE2e ? 'End-to-End Push Check...' : 'End-to-End Push Check'}
              </button>

              {e2eResult && (
                <div className="space-y-1">
                  <p
                    className={`rounded-lg border px-2 py-1 font-mono text-[10px] font-bold leading-snug break-words ${
                      e2eResult.ok
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                        : 'border-rose-200 bg-rose-50 text-rose-950'
                    }`}
                  >
                    {e2eResult.statusLine}
                  </p>
                  <pre className="max-h-36 overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-1.5 font-mono text-[9px] leading-tight text-emerald-300 whitespace-pre-wrap break-all">
                    {e2eResult.rawJson}
                  </pre>
                </div>
              )}

              <p className="text-[10px] leading-snug text-amber-900">
                {t.notifications.diagnosticsAuditNoPushBackend}
              </p>

              {auditReport && (
                <div className="rounded-lg border border-slate-200 bg-white p-2 font-mono text-[10px] leading-snug text-slate-800 break-words space-y-1">
                  <div>
                    <span className="font-bold">Plate:</span> {auditReport.canonicalNormalized}{' '}
                    <span className="text-slate-500">
                      (#{auditReport.canonicalHash ? auditReport.canonicalHash.slice(0, 8) : 'ERR'})
                    </span>
                  </div>
                  <div>
                    <span className="font-bold">Variants parity:</span>{' '}
                    <span className={auditReport.variantsAllMatch ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                      {auditReport.variantsAllMatch ? 'OK (6/6)' : 'MISMATCH'}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold">In localStorage:</span>{' '}
                    {auditReport.isTargetSavedInLocalStorage ? 'yes' : 'no'} ·{' '}
                    <span className="font-bold">hashCached:</span>{' '}
                    {auditReport.isTargetHashCached ? 'yes' : 'no'} ·{' '}
                    <span className="font-bold">selfNotify:</span>{' '}
                    {auditReport.allowSelfNotify ? 'ON' : 'OFF'}
                  </div>
                  <div>
                    <span className="font-bold">SW:</span>{' '}
                    {auditReport.swActive ? 'active' : auditReport.swRegistered ? 'registered' : 'none'}{' '}
                    · <span className="font-bold">PushSub:</span>{' '}
                    {auditReport.pushSubscriptionHost ?? 'none'}
                  </div>
                  <div>
                    <span className="font-bold">DB ({auditReport.supabaseHost}):</span>{' '}
                    {auditReport.supabaseReadStatus}
                  </div>
                  <div>
                    <span className="font-bold">
                      Push ({auditReport.backendPushProbe.dryRun ? 'dry-run' : 'LIVE'} ·{' '}
                      {auditReport.backendPushProbe.endpointHost}
                      {auditReport.backendPushProbe.endpointPath}):
                    </span>{' '}
                    status={auditReport.backendPushProbe.status ?? 'ERR'}
                    {auditReport.backendPushProbe.is410Gone ? ' [410 GONE]' : ''}
                    {auditReport.backendPushProbe.hasVapidHint ? ' [VAPID/AUTH]' : ''}
                  </div>
                  <div>
                    <span className="font-bold text-slate-600">
                      {t.notifications.diagnosticsRawJsonTitle}:
                    </span>
                    <pre className="mt-1 max-h-40 overflow-auto rounded border border-slate-200 bg-slate-950 p-1.5 text-[9px] leading-tight text-emerald-300 whitespace-pre-wrap break-all">
                      {auditReport.backendPushProbe.rawResponseJson}
                    </pre>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-slate-200/80 pt-1.5">
              <div className="mb-1 flex items-center justify-between">
                <span className="font-bold text-slate-600">
                  {t.notifications.diagnosticsLogsTitle}
                </span>
                {diagnostics.logs.length > 0 && (
                  <button
                    type="button"
                    onClick={clearSosDiagnosticLogs}
                    className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="h-2.5 w-2.5" aria-hidden="true" />
                    {t.notifications.diagnosticsClearBtn}
                  </button>
                )}
              </div>

              {diagnostics.logs.length === 0 ? (
                <p className="text-[10px] italic text-slate-400">
                  {t.notifications.diagnosticsNoLogs}
                </p>
              ) : (
                <div className="max-h-32 space-y-1 overflow-y-auto pr-0.5 font-mono text-[10px]">
                  {diagnostics.logs.map((entry) => (
                    <div
                      key={entry.id}
                      className={`rounded px-1.5 py-0.5 leading-tight break-words ${
                        entry.level === 'match'
                          ? 'bg-emerald-100/80 text-emerald-950'
                          : entry.level === 'warn'
                            ? 'bg-amber-100/80 text-amber-950'
                            : 'bg-white text-slate-700'
                      }`}
                    >
                      <span className="text-slate-400 mr-1">
                        {new Date(entry.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                      <span>{entry.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (variant === 'panel') {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {isActive ? (
                <BellRing className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Bell className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900">{t.notifications.panelTitle}</p>
              <p className="text-[11px] text-slate-500 truncate">
                {t.notifications.panelSubtitle}
              </p>
            </div>
          </div>
        </div>
        {renderBodyContent()}
      </div>
    );
  }

  return (
    <div className="relative" ref={popoverRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={t.notifications.triggerAria}
        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          isActive
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
        }`}
      >
        {isActive ? (
          <BellRing className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
        ) : (
          <Bell className="h-3.5 w-3.5 text-slate-600 shrink-0" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">{t.notifications.triggerBtn}</span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label={t.notifications.panelTitle}
          className="fixed inset-x-3 top-16 z-[1240] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:absolute sm:inset-x-auto sm:top-11 sm:right-0 sm:w-80"
        >
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900">
                {t.notifications.panelTitle}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {t.notifications.panelSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label={t.notifications.closeAria}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {renderBodyContent()}
        </div>
      )}
    </div>
  );
};
