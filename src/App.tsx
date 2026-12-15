import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { HelpCircle, LogOut, User as UserIcon } from 'lucide-react';
import { useLanguage } from './i18n/LanguageContext';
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
import { InstallAppPrompt } from './components/InstallAppPrompt';

export default function App() {
  const { lang, setLang, t } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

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
      setAuthError(err instanceof Error ? err.message : t.header.signInCancelled);
    }
  };

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      <OfflineIndicator />
      <SosAlertListener />

      {/* Three-Zone Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6 z-[1150]">
        <a
          href="/"
          className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          {t.header.brand}
        </a>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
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
                  onClick={() => void logOut()}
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
      />

      <HowItWorksModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />
      <InstallAppPrompt />
    </div>
  );
}
