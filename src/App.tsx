import React, { useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { LogOut, User as UserIcon } from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import { useParkingSpots } from './hooks/useParkingSpots';
import { ParkingMapView } from './components/ParkingMapView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import type { ContributorStats } from './types/parking';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<ContributorStats | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    spots,
    nowMs,
    isLoading,
    error,
    createSpot,
    confirmSpot,
    markTaken,
  } = useParkingSpots();

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setStats(null);
        return;
      }
      try {
        const res = await authFetch('/api/me');
        if (res.ok) {
          const data = (await res.json()) as ContributorStats;
          setStats(data);
        }
      } catch {
        // Non-blocking profile sync
      }
    });
    return () => unsubscribe();
  }, []);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in cancelled.');
    }
  };

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <OfflineIndicator />

      {/* Three-Zone Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6 z-30">
        <a
          href="/"
          className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          CurbFree
        </a>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
          <span className="whitespace-nowrap shrink-0">Tap map to drop pin</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="whitespace-nowrap shrink-0">Green spots expire in 45 min</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="whitespace-nowrap shrink-0">Live driver updates</span>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton />

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-xs font-medium text-slate-600 whitespace-nowrap">
                {user.displayName || user.email}
                {stats ? ` · ${stats.spotsReported} spots` : ''}
              </span>
              <button
                type="button"
                onClick={() => void logOut()}
                aria-label="Sign out"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Sign in
            </button>
          )}
        </div>
      </header>

      {authError && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 text-xs text-rose-800 text-center">
          {authError}
        </div>
      )}

      {!MAPS_API_KEY ? (
        <main className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <h1 className="text-lg font-bold text-slate-900">Google Maps API Key Required</h1>
            <p className="mt-2 text-sm text-slate-600">
              Set <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">VITE_GOOGLE_MAPS_API_KEY</code> in your environment configuration to load the interactive parking map.
            </p>
          </div>
        </main>
      ) : (
        <APIProvider apiKey={MAPS_API_KEY} libraries={['marker']} language="en" region="US">
          <ParkingMapView
            spots={spots}
            nowMs={nowMs}
            isLoading={isLoading}
            serverError={error}
            onCreateSpot={createSpot}
            onConfirmSpot={confirmSpot}
            onMarkTaken={markTaken}
          />
        </APIProvider>
      )}
    </div>
  );
}
