import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ChevronLeft, HelpCircle, LogOut, Menu, Shield, User as UserIcon, X } from 'lucide-react';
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
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => isCurrentPathAdmin());

  useEffect(() => {
    const onPopState = () => setIsAdminRoute(isCurrentPathAdmin());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen]);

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
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      <OfflineIndicator />
      <SosAlertListener />

      {/* Slim Single-Row Header: h-12 on mobile with logo + title + menu button; full bar on md+ */}
      <header className="z-[1150] flex h-12 shrink-0 items-center justify-between gap-2.5 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-md md:h-14 md:gap-3 md:px-4 lg:px-6">
        <a href="/" className="flex min-w-0 shrink items-center gap-2">
          <AppLogo className="h-7 w-7 shrink-0 md:h-8 md:w-8 lg:h-9 lg:w-9" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm font-extrabold tracking-tight text-slate-900 md:text-base lg:text-lg">
              {t.header.brand}
            </span>
            <span className="hidden truncate text-[11px] font-medium text-slate-500 xl:block">
              {t.meta.description}
            </span>
          </span>
        </a>

        <nav className="hidden items-center gap-4 text-xs font-medium text-slate-600 md:flex xl:hidden">
          <span className="shrink-0 whitespace-nowrap">{t.header.tapToDrop}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="shrink-0 whitespace-nowrap">{t.header.expires45}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="shrink-0 whitespace-nowrap">{t.header.liveUpdates}</span>
        </nav>

        {/* Mobile visible notification button + menu trigger */}
        <div className="flex shrink-0 items-center gap-1.5 md:hidden">
          <NotificationToggle variant="header" compactMobile />
          <button
            type="button"
            onClick={() => setIsMenuOpen(true)}
            aria-label={lang === 'en' ? 'Open menu and info' : 'Otvori meni i informacije'}
            aria-expanded={isMenuOpen}
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 active:scale-95"
          >
            <Menu className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>

        {/* Desktop header controls */}
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          {isAdmin && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={navigateAdmin}
                title={t.admin.activeBadge}
                className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold whitespace-nowrap text-amber-900 transition-colors hover:bg-amber-100"
              >
                <Shield className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                <span className="hidden sm:inline">{t.admin.triggerBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => void logoutAdmin()}
                title={t.admin.logoutBtn}
                aria-label={t.admin.logoutBtn}
                className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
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
            className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{t.howItWorks.triggerBtn}</span>
          </button>

          <div
            role="group"
            aria-label={t.header.langToggleAria}
            className="inline-flex shrink-0 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5"
          >
            <button
              type="button"
              onClick={() => setLang('sr')}
              aria-pressed={lang === 'sr'}
              className={`min-h-[34px] min-w-[36px] cursor-pointer rounded-md px-2 py-1 text-xs font-bold transition-colors ${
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
              className={`min-h-[34px] min-w-[36px] cursor-pointer rounded-md px-2 py-1 text-xs font-bold transition-colors ${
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
                <span className="hidden text-xs font-medium whitespace-nowrap text-slate-600 sm:inline">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void logOut().catch(() => {});
                  }}
                  aria-label={t.header.signOut}
                  className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.header.signOut}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-50"
              >
                <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {t.header.signIn}
              </button>
            ))}
        </div>
      </header>

      {authError && (
        <div className="z-[1150] border-b border-rose-200 bg-rose-50 px-4 py-1.5 text-center text-xs text-rose-800">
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

      {/* Desktop Footer (hidden on mobile so the map uses full 100dvh) */}
      <footer className="relative z-[990] hidden shrink-0 items-center justify-between gap-3 border-t border-white/15 bg-slate-950/90 px-6 py-2 text-xs text-slate-300 backdrop-blur-md md:flex">
        <div className="text-left">
          <p className="hidden font-semibold tracking-tight text-slate-200 lg:block">
            © Saobraćaj Šabac Uživo · @saobracajsabacuzivo
          </p>
          <p className="text-[11px] leading-snug text-slate-300/90">
            {lang === 'en'
              ? 'Unofficial community service — not an official page of JKP Parking Šabac or the City of Šabac. Information is indicative; check on-street signage before parking or sending SMS. SOS is not a replacement for emergency services.'
              : 'Nezvanični servis zajednice — nije zvanična stranica JKP Parking Šabac ni Grada Šapca. Podaci su informativnog karaktera; pre parkiranja ili slanja SMS-a proveri signalizaciju na terenu. SOS nije zamena za hitne službe.'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setIsFaqOpen(true)}
            aria-label={lang === 'en' ? 'Quick FAQ / Help' : 'Brza pitanja / Pomoć'}
            className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-slate-900/75 px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-white shadow-lg shadow-slate-950/25 backdrop-blur-md transition-all hover:border-white/40 hover:bg-slate-900/90 active:scale-[0.98]"
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-cyan-300" aria-hidden="true" />
            <span>{lang === 'en' ? 'Help / FAQ' : 'Pomoć / FAQ'}</span>
          </button>
          <InstagramContactButton className="min-h-[36px] px-3.5 py-2 text-xs" />
        </div>
      </footer>

      {/* Mobile Menu Full-Screen View */}
      {isMenuOpen && (
        <div
          className="fixed inset-0 z-[1280] flex flex-col bg-white md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'en' ? 'Menu and information' : 'Meni i informacije'}
        >
          {/* Fixed safe-area header */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
            <button
              type="button"
              onClick={() => setIsMenuOpen(false)}
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[15px] font-bold text-slate-900 active:scale-95"
            >
              <ChevronLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{lang === 'en' ? 'Back' : 'Nazad'}</span>
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <AppLogo className="h-7 w-7 shrink-0" />
              <p className="truncate text-[15px] font-extrabold text-slate-900">
                {lang === 'en' ? 'Menu' : 'Meni'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsMenuOpen(false)}
              aria-label={lang === 'en' ? 'Close menu' : 'Zatvori meni'}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div>
              <p className="text-base font-extrabold text-slate-900">{t.header.brand}</p>
              <p className="mt-0.5 text-[15px] leading-snug text-slate-600">
                {t.meta.description}
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  setIsGuideOpen(true);
                }}
                className="flex w-full min-h-[52px] cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-[15px] font-bold text-slate-900 transition-colors hover:bg-slate-100"
              >
                <HelpCircle className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{t.howItWorks.triggerBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  setIsFaqOpen(true);
                }}
                className="flex w-full min-h-[52px] cursor-pointer items-center gap-3 rounded-2xl border border-slate-900 bg-slate-900 px-4 py-3 text-left text-[15px] font-bold text-white transition-colors hover:bg-slate-800"
              >
                <HelpCircle className="h-5 w-5 shrink-0 text-cyan-300" aria-hidden="true" />
                <span>
                  {lang === 'en' ? 'Help, FAQ & Contacts' : 'Pomoć, FAQ i kontakti'}
                </span>
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {lang === 'en' ? 'Notifications' : 'Obaveštenja'}
              </p>
              <NotificationToggle variant="panel" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <span className="text-[15px] font-bold text-slate-800">
                {lang === 'en' ? 'Language' : 'Jezik'}
              </span>
              <div
                role="group"
                aria-label={t.header.langToggleAria}
                className="inline-flex shrink-0 items-center rounded-xl border border-slate-200 bg-white p-1"
              >
                <button
                  type="button"
                  onClick={() => setLang('sr')}
                  aria-pressed={lang === 'sr'}
                  className={`min-h-[38px] min-w-[48px] cursor-pointer rounded-lg px-3 py-1.5 text-sm font-bold transition-colors ${
                    lang === 'sr'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  SR
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  aria-pressed={lang === 'en'}
                  className={`min-h-[38px] min-w-[48px] cursor-pointer rounded-lg px-3 py-1.5 text-sm font-bold transition-colors ${
                    lang === 'en'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="flex justify-center">
              <PWAInstallButton />
            </div>

            {isAdmin && (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    navigateAdmin();
                  }}
                  className="flex flex-1 min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-[15px] font-bold text-amber-900"
                >
                  <Shield className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  <span>{t.admin.triggerBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    void logoutAdmin();
                  }}
                  className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[15px] font-bold text-rose-700"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.admin.logoutBtn}</span>
                </button>
              </div>
            )}

            {isFirebaseConfigured &&
              (user ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    void logOut().catch(() => {});
                  }}
                  className="flex w-full min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[15px] font-semibold text-slate-700"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.header.signOut}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    void handleSignIn();
                  }}
                  className="flex w-full min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[15px] font-semibold text-slate-700"
                >
                  <UserIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.header.signIn}</span>
                </button>
              ))}

            <InstagramContactButton className="w-full min-h-[46px] justify-center px-4 py-2.5 text-[15px]" />

            <p className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-[15px] leading-relaxed text-slate-600">
              {lang === 'en'
                ? 'Unofficial community service — not an official page of JKP Parking Šabac or the City of Šabac. Information is indicative; check on-street signage before parking or sending SMS. SOS is not a replacement for emergency services.'
                : 'Nezvanični servis zajednice — nije zvanična stranica JKP Parking Šabac ni Grada Šapca. Podaci su informativnog karaktera; pre parkiranja ili slanja SMS-a proveri signalizaciju na terenu. SOS nije zamena za hitne službe.'}
            </p>
          </div>
        </div>
      )}

      <HowItWorksModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />
      <QuickFaqModal isOpen={isFaqOpen} onClose={() => setIsFaqOpen(false)} />
      <InstallAppPrompt />
    </div>
  );
}
