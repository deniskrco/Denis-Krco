import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Accessibility,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  MessageSquare,
  Send,
  Siren,
  Smartphone,
  TrafficCone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../i18n/LanguageContext';
import {
  getAllNotificationCategoryPreferences,
  getNotificationPermission,
  getNotificationsEnabledPreference,
  isNotificationSupported,
  NOTIFICATION_CATEGORY_STORAGE_KEYS,
  NOTIFICATIONS_CHANGED_EVENT,
  NOTIFICATIONS_ENABLED_STORAGE_KEY,
  NOTIFICATIONS_SPOTS_STORAGE_KEY,
  requestBrowserNotificationPermission,
  setNotificationCategoryPreference,
  setNotificationsEnabledPreference,
  showBrowserNotificationDetailed,
  type BrowserNotificationPermission,
  type NotificationCategory,
  type NotificationCategoryPreferences,
} from '../utils/browserNotifications';
import { syncPushSubscriptionsForSavedPlates } from '../utils/webPush';
import {
  addSosDiagnosticLog,
  getSosDiagnosticsSnapshot,
  updatePushPipelineStatus,
} from '../utils/sosDiagnostics';

interface NotificationToggleProps {
  variant?: 'header' | 'panel';
  compactMobile?: boolean;
}

interface CategoryMeta {
  id: NotificationCategory;
  titleSr: string;
  titleEn: string;
  descSr: string;
  descEn: string;
  Icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

const NOTIFICATION_CATEGORIES: readonly CategoryMeta[] = [
  {
    id: 'sos',
    titleSr: 'SOS obaveštenja za tablicu / prijave',
    titleEn: 'SOS license-plate & alert notices',
    descSr: 'Upozorenja kada neko prijavi tvoju tablicu ili pošalje SOS poziv u Šapcu.',
    descEn: 'Alerts when someone reports your license plate or sends an SOS alert in Šabac.',
    Icon: Siren,
    accentClass: 'bg-rose-100 text-rose-700',
  },
  {
    id: 'osi',
    titleSr: 'OSI parking i promene statusa u blizini',
    titleEn: 'Accessible (OSI) & nearby parking updates',
    descSr: 'Obaveštenja o slobodnim OSI mestima i novim parking pinovima u blizini.',
    descEn: 'Updates for accessible (OSI) spots and newly shared parking spots nearby.',
    Icon: Accessibility,
    accentClass: 'bg-sky-100 text-sky-700',
  },
  {
    id: 'zones',
    titleSr: 'Zone / podsetnici za SMS parking (9151, 9152, 9150)',
    titleEn: 'Zone / SMS parking reminders (9151, 9152, 9150)',
    descSr: 'Podsetnici za uplatu i istek vremena u I zoni (9151), II zoni (9152) i dnevnoj karti (9150).',
    descEn: 'Reminders for Zone I (9151), Zone II (9152), and daily ticket (9150) SMS parking.',
    Icon: MessageSquare,
    accentClass: 'bg-amber-100 text-amber-700',
  },
  {
    id: 'traffic',
    titleSr: 'Saobraćajne izmene i Smer 2 upozorenja',
    titleEn: 'Traffic changes & Smer 2 alerts',
    descSr: 'Prijave radova, zabrana, zastoja i novih Smer 2 upozorenja na mapi.',
    descEn: 'Reports of roadworks, closures, delays, and new Smer 2 alerts on the map.',
    Icon: TrafficCone,
    accentClass: 'bg-emerald-100 text-emerald-700',
  },
];

const CATEGORY_STORAGE_KEY_SET = new Set<string>([
  NOTIFICATIONS_ENABLED_STORAGE_KEY,
  NOTIFICATIONS_SPOTS_STORAGE_KEY,
  ...Object.values(NOTIFICATION_CATEGORY_STORAGE_KEYS),
]);

export const NotificationToggle: React.FC<NotificationToggleProps> = ({
  variant = 'header',
  compactMobile = false,
}) => {
  const { lang, t } = useLanguage();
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
  const [categoryPrefs, setCategoryPrefs] = useState<NotificationCategoryPreferences>(() =>
    getAllNotificationCategoryPreferences()
  );
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSendingTest, setIsSendingTest] = useState(false);

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const needsIOSHomeScreen = isIOS && !isInstalled;
  const isActive = supported && permission === 'granted' && enabledPref;

  useEffect(() => {
    const syncState = () => {
      setPermission(getNotificationPermission());
      setEnabledPref(getNotificationsEnabledPreference());
      setCategoryPrefs(getAllNotificationCategoryPreferences());
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || CATEGORY_STORAGE_KEY_SET.has(e.key)) {
        syncState();
      }
    };

    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, syncState);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', syncState);
    return () => {
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, syncState);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', syncState);
    };
  }, []);

  useEffect(() => {
    if (variant !== 'header' || !isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        (!dialogRef.current || !dialogRef.current.contains(target))
      ) {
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

  const handleRequestPermission = async () => {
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
      // Strictly invoked inside the direct click user gesture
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
              (lang === 'en'
                ? 'Notifications are allowed, but push service sync failed right now.'
                : 'Obaveštenja su dozvoljena, ali povezivanje push servisa trenutno nije uspelo.'),
          });
        } else {
          setTestFeedback({
            ok: true,
            text:
              lang === 'en'
                ? 'Notifications are now enabled on this device.'
                : 'Obaveštenja su sada uključena na ovom uređaju.',
          });
        }
      } else if (nextPerm === 'denied') {
        setTestFeedback({
          ok: false,
          text:
            lang === 'en'
              ? 'Blocked in browser. Use the steps below to allow notifications manually.'
              : 'Blokirano u pregledaču. Prati uputstvo ispod da ručno odblokiraš obaveštenja.',
        });
        updatePushPipelineStatus({
          push: 'SUB_SKIPPED',
          db: 'DB_SKIPPED',
          lastError: 'Notification.permission=denied',
        });
        addSosDiagnosticLog('warn', '[enable] Notification.permission=denied');
      } else {
        setTestFeedback({
          ok: false,
          text:
            lang === 'en'
              ? 'Notifications are not turned on yet. Tap the button again to allow them.'
              : 'Obaveštenja još nisu uključena. Dodirni dugme ponovo kada želiš da ih dozvoliš.',
        });
      }
    } finally {
      setIsRequesting(false);
    }
  };

  const handleToggleMaster = (nextEnabled: boolean) => {
    setTestFeedback(null);
    if (permission !== 'granted') return;
    setNotificationsEnabledPreference(nextEnabled);
    setEnabledPref(nextEnabled);
    if (nextEnabled) {
      void syncPushSubscriptionsForSavedPlates();
    }
  };

  const handleToggleCategory = (category: NotificationCategory, nextValue: boolean) => {
    setNotificationCategoryPreference(category, nextValue);
    setCategoryPrefs((prev) => ({ ...prev, [category]: nextValue }));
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
                  ? lang === 'en'
                    ? 'Blocked in browser settings.'
                    : 'Blokirano u pregledaču.'
                  : t.notifications.testFailedNotEnabled
                : res.error || t.notifications.testFailedUnsupported;
        setTestFeedback({ ok: false, text: reason });
        addSosDiagnosticLog('warn', `Test notification skipped/failed: ${res.via}`);
      }
    } finally {
      setIsSendingTest(false);
    }
  };

  // Real state badge — never shows "Blokirano" just because local toggle is off or missing!
  const statusHeading = !supported
    ? needsIOSHomeScreen
      ? t.notifications.iosHintTitle
      : lang === 'en'
        ? 'Not supported in this browser'
        : 'Nije podržano u ovom pregledaču'
    : permission === 'denied'
      ? lang === 'en'
        ? 'Blocked in browser'
        : 'Blokirano u pregledaču'
      : permission === 'default'
        ? lang === 'en'
          ? 'Not turned on'
          : 'Nije uključeno'
        : enabledPref
          ? lang === 'en'
            ? 'On'
            : 'Uključeno'
          : lang === 'en'
            ? 'Off'
            : 'Isključeno';

  const statusDetail = !supported
    ? needsIOSHomeScreen
      ? t.notifications.iosHintBody
      : t.notifications.statusUnsupported
    : permission === 'denied'
      ? lang === 'en'
        ? 'The browser is currently blocking notifications for this site.'
        : 'Pregledač trenutno blokira obaveštenja za ovaj sajt.'
      : permission === 'default'
        ? lang === 'en'
          ? 'Tap the button below to allow local notifications.'
          : 'Dodirni dugme ispod da dozvoliš lokalna obaveštenja.'
        : enabledPref
          ? lang === 'en'
            ? 'Local notifications are active according to your selected types below.'
            : 'Lokalna obaveštenja su aktivna prema izabranim tipovima ispod.'
          : lang === 'en'
            ? 'Browser permission is granted, but local app notifications are turned off.'
            : 'Dozvola u pregledaču postoji, ali su obaveštenja u aplikaciji trenutno isključena.';

  const statusBoxClass =
    permission === 'denied'
      ? 'border-rose-200 bg-rose-50 text-rose-900'
      : isActive
        ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
        : permission === 'granted'
          ? 'border-slate-200 bg-slate-100 text-slate-800'
          : 'border-amber-200 bg-amber-50 text-amber-950';

  const renderBodyContent = () => (
    <div className="space-y-4 sm:space-y-3">
      {needsIOSHomeScreen && (
        <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-3.5 text-[15px] text-blue-950 sm:rounded-xl sm:p-3 sm:text-xs">
          <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-blue-700 sm:h-4 sm:w-4" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-extrabold">{t.notifications.iosHintTitle}</p>
            <p className="leading-relaxed text-blue-900">{t.notifications.iosHintBody}</p>
          </div>
        </div>
      )}

      {/* Real Browser Permission Status Banner */}
      <div className={`rounded-2xl border p-3.5 sm:rounded-xl sm:p-3 ${statusBoxClass}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            {isActive ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 sm:h-4 sm:w-4" aria-hidden="true" />
            ) : permission === 'denied' ? (
              <BellOff className="mt-0.5 h-5 w-5 shrink-0 text-rose-700 sm:h-4 sm:w-4" aria-hidden="true" />
            ) : (
              <Bell className="mt-0.5 h-5 w-5 shrink-0 text-slate-700 sm:h-4 sm:w-4" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <p className="text-[15px] font-extrabold leading-snug sm:text-xs">
                {statusHeading}
              </p>
              <p className="mt-0.5 text-[15px] leading-relaxed opacity-90 sm:text-[11px]">
                {statusDetail}
              </p>
            </div>
          </div>

          {/* Master toggle switch ONLY when real Notification.permission === 'granted' */}
          {supported && permission === 'granted' && (
            <button
              type="button"
              role="switch"
              aria-checked={enabledPref}
              aria-label={
                enabledPref
                  ? lang === 'en'
                    ? 'Turn off notifications'
                    : 'Isključi obaveštenja'
                  : lang === 'en'
                    ? 'Turn on notifications'
                    : 'Uključi obaveštenja'
              }
              onClick={() => handleToggleMaster(!enabledPref)}
              className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/40 sm:h-6 sm:w-11 ${
                enabledPref ? 'bg-emerald-600' : 'bg-slate-400'
              }`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform sm:h-4 sm:w-4 ${
                  enabledPref ? 'translate-x-6 sm:translate-x-5' : 'translate-x-1 sm:translate-x-0.5'
                }`}
              />
            </button>
          )}
        </div>

        {/* Manual unblock guide when Notification.permission === 'denied' */}
        {permission === 'denied' && (
          <div className="mt-3 space-y-2 rounded-xl border border-rose-200/80 bg-white/90 p-3 text-[15px] leading-relaxed text-slate-800 sm:text-[11px]">
            <p className="font-extrabold text-rose-900">
              {lang === 'en'
                ? 'How to unblock notifications manually:'
                : 'Kako da ručno odblokiraš obaveštenja:'}
            </p>
            <ul className="list-disc space-y-1 pl-4 text-slate-700">
              <li>
                <strong>Chrome:</strong>{' '}
                {lang === 'en'
                  ? 'Tap the lock/settings icon in the address bar → Permissions / Site settings → Notifications → Allow.'
                  : 'Dodirni ikonicu katanca / podešavanja pored adrese → Dozvole sajta → Obaveštenja → Dozvoli.'}
              </li>
              <li>
                <strong>Safari (iPhone):</strong>{' '}
                {lang === 'en'
                  ? 'Settings → Apps/Notifications → find the saved app icon (PWA) or Safari → Allow Notifications.'
                  : 'Podešavanja → Obaveštenja → pronađi instaliranu PWA ikonicu aplikacije (ili Safari) → Dozvoli obaveštenja.'}
              </li>
              <li>
                <strong>{lang === 'en' ? 'Installed PWA icon:' : 'Instalirana PWA ikonica:'}</strong>{' '}
                {lang === 'en'
                  ? 'Long-press the app icon → App info / Site settings → Notifications → Allow, then reload.'
                  : 'Zadrži prst na ikonici aplikacije → Informacije o aplikaciji → Obaveštenja → Dozvoli, pa osveži ekran.'}
              </li>
            </ul>
          </div>
        )}
      </div>

      {/* Explicit user-gesture enable button when permission === 'default' */}
      {supported && !needsIOSHomeScreen && permission === 'default' && (
        <button
          type="button"
          disabled={isRequesting}
          onClick={() => void handleRequestPermission()}
          className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-[15px] font-bold text-white shadow-xs transition-colors hover:bg-slate-800 disabled:opacity-60 sm:min-h-[40px] sm:py-2 sm:text-xs cursor-pointer"
        >
          <BellRing className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
          <span>
            {isRequesting
              ? t.notifications.enablingBtn
              : lang === 'en'
                ? 'Enable notifications'
                : 'Uključi obaveštenja'}
          </span>
        </button>
      )}

      {/* Per-category notification toggles */}
      <div className="space-y-2.5 sm:space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-extrabold text-slate-900 sm:text-xs">
            {lang === 'en' ? 'Notification types' : 'Izaberi koja obaveštenja želiš'}
          </p>
          {permission === 'granted' && !enabledPref && (
            <span className="text-xs font-semibold text-slate-500 sm:text-[10px]">
              {lang === 'en' ? 'Paused (master off)' : 'Pauzirano (glavni prekidač)'}
            </span>
          )}
        </div>

        <div className="space-y-2">
          {NOTIFICATION_CATEGORIES.map(({ id, titleSr, titleEn, descSr, descEn, Icon, accentClass }) => {
            const checked = categoryPrefs[id];
            const isMuted = permission === 'denied' || !supported;
            return (
              <label
                key={id}
                className={`flex min-h-[56px] items-start gap-3 rounded-2xl border p-3.5 transition-colors sm:min-h-0 sm:rounded-xl sm:p-2.5 ${
                  isMuted
                    ? 'border-slate-200 bg-slate-50/70 opacity-65 cursor-not-allowed'
                    : checked
                      ? 'border-slate-300 bg-white hover:bg-slate-50 cursor-pointer'
                      : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50 cursor-pointer'
                }`}
              >
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-7 sm:w-7 sm:rounded-lg ${accentClass}`}
                >
                  <Icon className="h-5 w-5 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold leading-snug text-slate-900 sm:text-xs">
                    {lang === 'en' ? titleEn : titleSr}
                  </span>
                  <span className="mt-0.5 block text-sm leading-snug text-slate-600 sm:text-[11px]">
                    {lang === 'en' ? descEn : descSr}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={isMuted}
                  onChange={(e) => handleToggleCategory(id, e.target.checked)}
                  className="mt-1 h-5 w-5 shrink-0 cursor-pointer rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 disabled:cursor-not-allowed sm:h-4 sm:w-4"
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Explicit master On/Off button & test notification when granted */}
      {supported && permission === 'granted' && (
        <div className="space-y-2 pt-1">
          {enabledPref && (
            <button
              type="button"
              disabled={isSendingTest}
              onClick={() => void handleSendTestNotification()}
              className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-[15px] font-bold text-blue-900 transition-colors hover:bg-blue-100 disabled:opacity-60 sm:min-h-[38px] sm:py-1.5 sm:text-xs cursor-pointer"
            >
              <Send className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              {t.notifications.testBtn}
            </button>
          )}

          <button
            type="button"
            onClick={() => handleToggleMaster(!enabledPref)}
            className={`flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-[15px] font-bold transition-colors sm:min-h-[38px] sm:py-1.5 sm:text-xs cursor-pointer ${
              enabledPref
                ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                : 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
            }`}
          >
            {enabledPref ? (
              <>
                <BellOff className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span>{lang === 'en' ? 'Turn off notifications' : 'Isključi obaveštenja'}</span>
              </>
            ) : (
              <>
                <BellRing className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span>{lang === 'en' ? 'Turn on notifications' : 'Ponovo uključi obaveštenja'}</span>
              </>
            )}
          </button>
        </div>
      )}

      {testFeedback && (
        <p
          role="status"
          className={`rounded-xl px-3.5 py-2.5 text-[15px] font-semibold break-words sm:rounded-lg sm:px-2.5 sm:py-1.5 sm:text-[11px] ${
            testFeedback.ok
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-900'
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
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:space-y-3 sm:rounded-xl sm:p-3.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-8 sm:w-8 ${
                isActive
                  ? 'bg-emerald-100 text-emerald-700'
                  : permission === 'denied'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {isActive ? (
                <BellRing className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
              ) : permission === 'denied' ? (
                <BellOff className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
              ) : (
                <Bell className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[15px] font-extrabold text-slate-900 sm:text-xs">
                {t.notifications.panelTitle}
              </p>
              <p className="truncate text-sm text-slate-500 sm:text-[11px]">
                {statusHeading}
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
        className={`relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 border font-bold whitespace-nowrap transition-colors ${
          compactMobile
            ? 'h-9 w-9 rounded-xl shadow-2xs active:scale-95'
            : 'min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs'
        } ${
          isActive
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
            : permission === 'denied'
              ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
        }`}
      >
        {isActive ? (
          <BellRing
            className={`${compactMobile ? 'h-4 w-4' : 'h-3.5 w-3.5'} shrink-0 text-emerald-600`}
            aria-hidden="true"
          />
        ) : permission === 'denied' ? (
          <BellOff
            className={`${compactMobile ? 'h-4 w-4' : 'h-3.5 w-3.5'} shrink-0 text-rose-600`}
            aria-hidden="true"
          />
        ) : (
          <Bell
            className={`${compactMobile ? 'h-4 w-4' : 'h-3.5 w-3.5'} shrink-0 text-slate-700`}
            aria-hidden="true"
          />
        )}
        {!compactMobile && (
          <span className="hidden sm:inline">{t.notifications.triggerBtn}</span>
        )}
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={t.notifications.panelTitle}
            className="fixed inset-0 z-[1310] flex flex-col bg-white sm:inset-auto sm:top-14 sm:right-4 sm:block sm:max-h-[82dvh] sm:w-96 sm:overflow-y-auto sm:rounded-2xl sm:border sm:border-slate-200 sm:p-4 sm:shadow-2xl"
          >
            {/* Mobile fixed safe-area header with Back & Close */}
            <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-slate-200 bg-white px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:mb-3 sm:border-0 sm:p-0 sm:pt-0">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm font-bold text-slate-900 active:scale-95 sm:hidden"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                <span>{lang === 'en' ? 'Back' : 'Nazad'}</span>
              </button>

              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-extrabold text-slate-900 sm:text-sm">
                  {t.notifications.panelTitle}
                </p>
                <p className="hidden text-xs text-slate-500 sm:block">
                  {t.notifications.panelSubtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label={t.notifications.closeAria}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 sm:h-8 sm:w-8 sm:bg-transparent sm:text-slate-400 sm:hover:bg-slate-100"
              >
                <X className="h-5 w-5 sm:h-4 sm:w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:overflow-visible sm:p-0">
              {renderBodyContent()}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
