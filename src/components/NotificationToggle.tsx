import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Send,
  Smartphone,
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
import { syncPushSubscriptionsForSavedPlates } from '../utils/webPush';
import {
  addSosDiagnosticLog,
  getSosDiagnosticsSnapshot,
  updatePushPipelineStatus,
} from '../utils/sosDiagnostics';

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

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const needsIOSHomeScreen = isIOS && !isInstalled;
  const isActive = supported && permission === 'granted' && enabledPref;

  useEffect(() => {
    const syncState = () => {
      setPermission(getNotificationPermission());
      setEnabledPref(getNotificationsEnabledPreference());
      setSpotsEnabled(getSpotNotificationsEnabledPreference());
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === NOTIFICATIONS_ENABLED_STORAGE_KEY || e.key === null) {
        syncState();
      }
    };

    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, syncState);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, syncState);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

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
    if (needsIOSHomeScreen) {
      setTestFeedback({ ok: false, text: t.notifications.iosHintBody });
      return;
    }
    if (!supported) {
      setTestFeedback({ ok: false, text: t.notifications.statusUnsupported });
      return;
    }

    setIsRequesting(true);
    setTestFeedback(null);
    try {
      // Explicitly await Notification.requestPermission() inside the click gesture
      const nextPerm = await requestBrowserNotificationPermission();
      setPermission(nextPerm);
      if (nextPerm === 'granted') {
        setNotificationsEnabledPreference(true);
        setEnabledPref(true);
        const syncRes = await syncPushSubscriptionsForSavedPlates();
        if (syncRes.failed > 0) {
          const latestErr = getSosDiagnosticsSnapshot().pushPipeline.lastError;
          setTestFeedback({
            ok: false,
            text:
              latestErr ||
              'Obaveštenja su dozvoljena, ali povezivanje push servisa trenutno nije uspelo.',
          });
        }
      } else {
        setNotificationsEnabledPreference(false);
        setEnabledPref(false);
        const errMsg =
          nextPerm === 'denied'
            ? t.notifications.statusBlocked
            : nextPerm === 'unsupported'
              ? t.notifications.statusUnsupported
              : 'Dozvola za obaveštenja nije odobrena. Pokušaj ponovo ako želiš da ih uključiš.';
        setTestFeedback({ ok: false, text: errMsg });
        updatePushPipelineStatus({
          push: 'SUB_SKIPPED',
          db: 'DB_SKIPPED',
          lastError: errMsg,
        });
        addSosDiagnosticLog('warn', `[enable] ${errMsg}`);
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
        </div>
      )}

      {testFeedback && (
        <p
          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold break-words ${
            testFeedback.ok
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {testFeedback.text}
        </p>
      )}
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
