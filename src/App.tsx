import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { HelpCircle, LogOut, Shield, User as UserIcon } from 'lucide-react';
import { useAdmin } from './context/AdminContext';
import { useLanguage } from './i18n/LanguageContext';
import { getFriendlyErrorMessage } from './utils/networkError';
import {
  auth,
  isFirebaseConfigured,
  logOut,
  signInWithGoogle,
} from './lib/firebase';
import { useParkingSpots } from './hooks/useParkingSpots';
import { ParkingMapView } from './components/ParkingMapView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SosAlertListener } from './components/SosAlertListener';
import { HowItWorksModal } from './components/HowItWorksModal';
import { NotificationToggle } from './components/NotificationToggle';
import { InstallAppPrompt } from './components/InstallAppPrompt';
import { AdminPage } from './components/AdminPage';
import { InstagramContactButton } from './components/InstagramContactButton';
import { QuickFaqModal } from './components/QuickFaqModal';
import { AppLogo } from './components/AppLogo';

function isCurrentPathAdmin(): boolean {
  if (typeof window === 'undefined') return false;
  return /^\/admin\/?$/i.test(window.location.pathname);
}

export default function App() {
  const { lang, setLang, t } = useLanguage();
  const { isAdmin, logoutAdmin } = useAdmin();
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isFaqOpen, setIsFaqOpen] = useState(false);
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => isCurrentPathAdmin());

  useEffect(() => {
    const onPopState = () => setIsAdminRoute(isCurrentPathAdmin());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateHome = () => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setIsAdminRoute(false);
  };

  const navigateAdmin = () => {
    if (typeof window !== 'undefined' && !isCurrentPathAdmin()) {
      window.history.pushState({}, '', '/admin');
    }
    setIsAdminRoute(true);
  };

  const {
    spots,
    nowMs,
    isLoading,
    error,
    createSpot,
    confirmSpot,
    markTaken,
    updateVenueAvailability,
    updateVenueOffer,
    togglePrivateAvailability,
    deleteSpot,
    adminUpdateSpot,
    adminDeleteSpot,
  } = useParkingSpots();

  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
    });
    return () => unsubscribe();
  }, []);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setAuthError(getFriendlyErrorMessage(err, t.hooks.networkError, t.header.signInCancelled));
    }
  };

  if (isAdminRoute) {
    return <AdminPage onExit={navigateHome} />;
  }

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      <OfflineIndicator />
      <SosAlertListener />

      {/* Three-Zone Top Bar */}
      <header className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-1.5 sm:px-4 lg:px-6 z-[1150]">
        <a href="/" className="flex min-w-0 items-center gap-2.5 shrink">
          <AppLogo className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-base lg:text-lg">
              {t.header.brand}
            </span>
            <span className="hidden truncate text-[11px] font-medium text-slate-500 xl:block">
              {t.meta.description}
            </span>
          </span>
        </a>

        <nav className="hidden md:flex xl:hidden items-center gap-4 text-xs font-medium text-slate-600">
          <span className="whitespace-nowrap shrink-0">{t.header.tapToDrop}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="whitespace-nowrap shrink-0">{t.header.expires45}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="whitespace-nowrap shrink-0">{t.header.liveUpdates}</span>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={navigateAdmin}
                title={t.admin.activeBadge}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shield className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{t.admin.triggerBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => void logoutAdmin()}
                title={t.admin.logoutBtn}
                aria-label={t.admin.logoutBtn}
                className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <NotificationToggle variant="header" />

          <button
            type="button"
            onClick={() => setIsGuideOpen(true)}
            aria-label={t.howItWorks.triggerAria}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HelpCircle className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>{t.howItWorks.triggerBtn}</span>
          </button>

          <div
            role="group"
            aria-label={t.header.langToggleAria}
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => setLang('sr')}
              aria-pressed={lang === 'sr'}
              className={`min-h-[34px] min-w-[36px] rounded-md px-2 py-1 text-xs font-bold transition-colors cursor-pointer ${
                lang === 'sr'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              SR
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`min-h-[34px] min-w-[36px] rounded-md px-2 py-1 text-xs font-bold transition-colors cursor-pointer ${
                lang === 'en'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
          </div>

          <PWAInstallButton />

          {isFirebaseConfigured &&
            (user ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs font-medium text-slate-600 whitespace-nowrap">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void logOut().catch(() => {});
                  }}
                  aria-label={t.header.signOut}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.header.signOut}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {t.header.signIn}
              </button>
            ))}
        </div>
      </header>

      {authError && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 text-xs text-rose-800 text-center z-[1150]">
          {authError}
        </div>
      )}

      <ParkingMapView
        spots={spots}
        nowMs={nowMs}
        isLoading={isLoading}
        serverError={error}
        onCreateSpot={createSpot}
        onConfirmSpot={confirmSpot}
        onMarkTaken={markTaken}
        onUpdateVenueAvailability={updateVenueAvailability}
        onUpdateVenueOffer={updateVenueOffer}
        onTogglePrivateAvailability={togglePrivateAvailability}
        onDeleteSpot={deleteSpot}
        onAdminUpdateSpot={adminUpdateSpot}
        onAdminDeleteSpot={adminDeleteSpot}
      />

      <footer className="relative z-[990] flex shrink-0 flex-col items-center justify-center gap-1.5 border-t border-white/15 bg-slate-950/90 px-3 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] text-xs text-slate-300 backdrop-blur-md lg:flex-row lg:justify-between lg:gap-3 lg:px-6 lg:py-2">
        <div className="text-center lg:text-left">
          <p className="hidden font-semibold tracking-tight text-slate-200 lg:block">
            © Saobraćaj Šabac Uživo · @saobracajsabacuzivo
          </p>
          <p className="text-[10px] leading-snug text-slate-300/90 lg:text-[11px]">
            {lang === 'en'
              ? 'Unofficial community service — not an official page of JKP Parking Šabac or the City of Šabac. Information is indicative; check on-street signage before parking or sending SMS. SOS is not a replacement for emergency services.'
              : 'Nezvanični servis zajednice — nije zvanična stranica JKP Parking Šabac ni Grada Šapca. Podaci su informativnog karaktera; pre parkiranja ili slanja SMS-a proveri signalizaciju na terenu. SOS nije zamena za hitne službe.'}
          </p>
        </div>
        <div className="flex w-full max-w-md items-center justify-center gap-2 lg:w-auto lg:max-w-none shrink-0">
          <button
            type="button"
            onClick={() => setIsFaqOpen(true)}
            aria-label={lang === 'en' ? 'Quick FAQ / Help' : 'Brza pitanja / Pomoć'}
            className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-slate-900/75 px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg shadow-slate-950/25 backdrop-blur-md transition-all hover:border-white/40 hover:bg-slate-900/90 active:scale-[0.98] whitespace-nowrap cursor-pointer lg:min-h-[36px] lg:px-3.5 lg:py-2 lg:text-xs"
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-cyan-300" aria-hidden="true" />
            <span>{lang === 'en' ? 'Help / FAQ' : 'Pomoć / FAQ'}</span>
          </button>
          <InstagramContactButton className="flex-1 min-h-[34px] py-1.5 px-2.5 text-[11px] lg:flex-none lg:min-h-[36px] lg:px-3.5 lg:py-2 lg:text-xs" />
        </div>
      </footer>

      <HowItWorksModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />
      <QuickFaqModal isOpen={isFaqOpen} onClose={() => setIsFaqOpen(false)} />
      <InstallAppPrompt />
    </div>
  );
}
