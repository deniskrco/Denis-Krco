import React, { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AlertTriangle,
  ArrowLeft,
  Bus,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Siren,
  Trash2,
} from 'lucide-react';
import { BUS_OPERATORS, type BusOperator } from '../data/busRoutes';
import { useLanguage } from '../i18n/LanguageContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  isBusTrackingDisabled,
  setBusTrackingDisabled,
} from '../utils/antiAbuse';
import { extractErrorMessage } from '../utils/networkError';
import { broadcastSosDeleted } from '../utils/sosAlerts';

interface AdminPageProps {
  onExit: () => void;
}

interface AdminSosRow {
  id: string;
  plate_hash: string;
  message_text: string;
  location_hint: string | null;
  status: string;
  created_at: string;
  expires_at: string;
}

interface BusDriverRow {
  id: string;
  name: string;
  operator: BusOperator;
  pin: string;
  active: boolean;
  created_at?: string;
}

type RawBusDriverRow = Record<string, unknown>;

function normalizeBusDriverRow(row: RawBusDriverRow): BusDriverRow {
  const operator: BusOperator = row.operator === 'Mačva Express' ? 'Mačva Express' : 'Duga';
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? row.driver_name ?? ''),
    operator,
    pin: String(row.pin ?? row.pin_code ?? ''),
    active: Boolean(row.active ?? row.is_active ?? false),
    created_at: typeof row.created_at === 'string' ? row.created_at : undefined,
  };
}

function isColumnMissingError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.code === '42703' || err.code === 'PGRST204') return true;
  const msg = (err.message ?? '').toLowerCase();
  return msg.includes('column') && msg.includes('does not exist');
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.code === '42P01' || err.code === 'PGRST205') return true;
  const msg = (err.message ?? '').toLowerCase();
  return msg.includes('does not exist') || msg.includes('schema cache');
}

export const AdminPage: React.FC<AdminPageProps> = ({ onExit }) => {
  const { lang, setLang, t } = useLanguage();
  const ap = t.adminPage;

  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isAdminVerified, setIsAdminVerified] = useState(false);
  const [adminCheckError, setAdminCheckError] = useState<string | null>(null);
  const [deniedEmail, setDeniedEmail] = useState<string | null>(null);

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard state
  const [sosAlerts, setSosAlerts] = useState<AdminSosRow[]>([]);
  const [sosLoading, setSosLoading] = useState(false);
  const [sosError, setSosError] = useState<string | null>(null);
  const [confirmDeleteSosId, setConfirmDeleteSosId] = useState<string | null>(null);
  const [deletingSosId, setDeletingSosId] = useState<string | null>(null);

  const [drivers, setDrivers] = useState<BusDriverRow[]>([]);
  const [driversLoading, setDriversLoading] = useState(false);
  const [driversError, setDriversError] = useState<string | null>(null);
  const [driversTableMissing, setDriversTableMissing] = useState(false);
  const [showPins, setShowPins] = useState(false);

  const [newDriverName, setNewDriverName] = useState('');
  const [newDriverOperator, setNewDriverOperator] = useState<BusOperator>('Duga');
  const [newDriverPin, setNewDriverPin] = useState('');
  const [addingDriver, setAddingDriver] = useState(false);
  const [addDriverError, setAddDriverError] = useState<string | null>(null);
  const [busyDriverId, setBusyDriverId] = useState<string | null>(null);

  const [busDisabled, setBusDisabled] = useState<boolean>(() => isBusTrackingDisabled());

  const verifyAdminRole = useCallback(async (activeUser: User | null) => {
    const client = supabase;
    if (!activeUser || !client) {
      setIsAdminVerified(false);
      setAuthLoading(false);
      return;
    }

    setAuthLoading(true);
    setAdminCheckError(null);
    try {
      const { data, error } = await client
        .from('app_admins')
        .select('user_id')
        .eq('user_id', activeUser.id)
        .maybeSingle();

      if (error) {
        setIsAdminVerified(false);
        setDeniedEmail(activeUser.email ?? '');
        setAdminCheckError(
          isMissingTableError(error)
            ? ap.appAdminsMissing
            : extractErrorMessage(error) || ap.accessCheckFailed
        );
        await client.auth.signOut().catch(() => {});
        setUser(null);
        return;
      }

      if (!data) {
        setIsAdminVerified(false);
        setDeniedEmail(activeUser.email ?? '');
        setAdminCheckError(ap.unauthorizedBody);
        await client.auth.signOut().catch(() => {});
        setUser(null);
        return;
      }

      setDeniedEmail(null);
      setIsAdminVerified(true);
    } catch (err: unknown) {
      setIsAdminVerified(false);
      setDeniedEmail(activeUser.email ?? '');
      setAdminCheckError(extractErrorMessage(err) || ap.accessCheckFailed);
      await client.auth.signOut().catch(() => {});
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, [ap.accessCheckFailed, ap.appAdminsMissing, ap.unauthorizedBody]);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    void client.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const nextUser = data.session?.user ?? null;
      setUser(nextUser);
      void verifyAdminRole(nextUser);
    });

    const { data: subscription } = client.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      void verifyAdminRole(nextUser);
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [verifyAdminRole]);

  const loadSosAlerts = useCallback(async () => {
    const client = supabase;
    if (!client) return;
    setSosLoading(true);
    setSosError(null);
    try {
      const { data, error } = await client
        .from('sos_alerts')
        .select('id, plate_hash, message_text, location_hint, status, created_at, expires_at')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        setSosError(extractErrorMessage(error) || ap.sosLoadError);
        return;
      }
      setSosAlerts((data ?? []) as AdminSosRow[]);
    } catch (err: unknown) {
      setSosError(extractErrorMessage(err) || ap.sosLoadError);
    } finally {
      setSosLoading(false);
    }
  }, [ap.sosLoadError]);

  const loadBusDrivers = useCallback(async () => {
    const client = supabase;
    if (!client) return;
    setDriversLoading(true);
    setDriversError(null);
    setDriversTableMissing(false);
    try {
      const { data, error } = await client
        .from('bus_drivers')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        if (isMissingTableError(error)) {
          setDriversTableMissing(true);
        } else {
          setDriversError(extractErrorMessage(error) || ap.driversLoadError);
        }
        return;
      }
      setDrivers(((data ?? []) as RawBusDriverRow[]).map(normalizeBusDriverRow));
    } catch (err: unknown) {
      setDriversError(extractErrorMessage(err) || ap.driversLoadError);
    } finally {
      setDriversLoading(false);
    }
  }, [ap.driversLoadError]);

  useEffect(() => {
    if (!isAdminVerified) return;
    void loadSosAlerts();
    void loadBusDrivers();
  }, [isAdminVerified, loadBusDrivers, loadSosAlerts]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = supabase;
    if (!client) return;

    setLoginBusy(true);
    setLoginError(null);
    setDeniedEmail(null);
    setAdminCheckError(null);
    try {
      const { error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setLoginError(extractErrorMessage(error) || ap.invalidCredentials);
        return;
      }
      setPassword('');
    } catch (err: unknown) {
      setLoginError(extractErrorMessage(err) || ap.invalidCredentials);
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    const client = supabase;
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
    setIsAdminVerified(false);
    setDeniedEmail(null);
    setAdminCheckError(null);
    setUser(null);
    onExit();
  };

  const handleDeleteSos = async (alertId: string) => {
    const client = supabase;
    if (!client) return;
    setDeletingSosId(alertId);
    setSosError(null);
    try {
      const { error } = await client.from('sos_alerts').delete().eq('id', alertId);
      if (error) {
        setSosError(extractErrorMessage(error) || ap.sosDeleteError);
        return;
      }
      broadcastSosDeleted(alertId);
      setSosAlerts((prev) => prev.filter((item) => item.id !== alertId));
      setConfirmDeleteSosId(null);
    } catch (err: unknown) {
      setSosError(extractErrorMessage(err) || ap.sosDeleteError);
    } finally {
      setDeletingSosId(null);
    }
  };

  const handleAddDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = supabase;
    if (!client) return;

    const driverName = newDriverName.trim();
    const pinCode = newDriverPin.trim();
    if (!driverName || !pinCode) {
      setAddDriverError(ap.driverValidation);
      return;
    }

    setAddingDriver(true);
    setAddDriverError(null);
    try {
      let { data, error } = await client
        .from('bus_drivers')
        .insert({
          name: driverName,
          operator: newDriverOperator,
          pin: pinCode,
          active: true,
        })
        .select('*')
        .single();

      if (error && isColumnMissingError(error)) {
        const retry = await client
          .from('bus_drivers')
          .insert({
            name: driverName,
            operator: newDriverOperator,
            pin_code: pinCode,
            active: true,
          })
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error) {
        setAddDriverError(extractErrorMessage(error) || ap.driverAddError);
        return;
      }
      if (data) {
        setDrivers((prev) => [normalizeBusDriverRow(data as RawBusDriverRow), ...prev]);
      }
      setNewDriverName('');
      setNewDriverPin('');
    } catch (err: unknown) {
      setAddDriverError(extractErrorMessage(err) || ap.driverAddError);
    } finally {
      setAddingDriver(false);
    }
  };

  const handleToggleDriverActive = async (driver: BusDriverRow) => {
    const client = supabase;
    if (!client) return;
    setBusyDriverId(driver.id);
    setDriversError(null);
    try {
      const nextActive = !driver.active;
      const { error } = await client
        .from('bus_drivers')
        .update({ active: nextActive })
        .eq('id', driver.id);

      if (error) {
        setDriversError(extractErrorMessage(error) || ap.driverToggleError);
        return;
      }
      setDrivers((prev) =>
        prev.map((d) => (d.id === driver.id ? { ...d, active: nextActive } : d))
      );
    } catch (err: unknown) {
      setDriversError(extractErrorMessage(err) || ap.driverToggleError);
    } finally {
      setBusyDriverId(null);
    }
  };

  const handleDeleteDriver = async (driverId: string) => {
    const client = supabase;
    if (!client) return;
    setBusyDriverId(driverId);
    setDriversError(null);
    try {
      const { error } = await client.from('bus_drivers').delete().eq('id', driverId);
      if (error) {
        setDriversError(extractErrorMessage(error) || ap.driverDeleteError);
        return;
      }
      setDrivers((prev) => prev.filter((d) => d.id !== driverId));
    } catch (err: unknown) {
      setDriversError(extractErrorMessage(err) || ap.driverDeleteError);
    } finally {
      setBusyDriverId(null);
    }
  };

  const handleToggleBusTracking = () => {
    const nextDisabled = !busDisabled;
    setBusDisabled(nextDisabled);
    setBusTrackingDisabled(nextDisabled);
  };

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 lg:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ap.backToMap}</span>
          </button>
          <span className="truncate text-sm font-extrabold tracking-tight text-slate-900">
            {ap.brandTitle}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setLang('sr')}
              className={`min-h-[30px] cursor-pointer rounded-md px-2 text-xs font-bold ${
                lang === 'sr' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              SR
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`min-h-[30px] cursor-pointer rounded-md px-2 text-xs font-bold ${
                lang === 'en' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              EN
            </button>
          </div>

          {user && (
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{ap.logoutBtn}</span>
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        {!isSupabaseConfigured ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
            <p className="font-bold">{ap.supabaseMissing}</p>
          </div>
        ) : authLoading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-600">
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            <p className="text-sm font-medium">{ap.verifyingAccess}</p>
          </div>
        ) : deniedEmail !== null ? (
          /* Signed out unauthorized user — show clear Access denied */
          <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h1 className="text-base font-extrabold text-slate-900">{ap.unauthorizedTitle}</h1>
                <p className="text-xs leading-relaxed text-slate-600">
                  {adminCheckError || ap.unauthorizedBody}
                </p>
                {deniedEmail && (
                  <p className="font-mono text-[11px] text-slate-500">{deniedEmail}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeniedEmail(null);
                  setAdminCheckError(null);
                }}
                className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-extrabold text-white hover:bg-slate-800"
              >
                {ap.signInBtn}
              </button>
              <button
                type="button"
                onClick={onExit}
                className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {ap.backToMap}
              </button>
            </div>
          </div>
        ) : !user ? (
          /* Login Card */
          <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-base font-extrabold text-slate-900">{ap.loginTitle}</h1>
                <p className="text-xs text-slate-500">{ap.loginSubtitle}</p>
              </div>
            </div>

            <form onSubmit={(e) => void handleLogin(e)} className="mt-5 space-y-3.5">
              <div>
                <label htmlFor="admin-email" className="block text-xs font-bold text-slate-700">
                  {ap.emailLabel}
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs font-bold text-slate-700">
                  {ap.passwordLabel}
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                />
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
                >
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loginBusy}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {loginBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    {ap.signingInBtn}
                  </>
                ) : (
                  ap.signInBtn
                )}
              </button>
            </form>
          </div>
        ) : !isAdminVerified ? (
          /* Signed in but NOT in app_admins */
          <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h1 className="text-base font-extrabold text-slate-900">{ap.unauthorizedTitle}</h1>
                <p className="text-xs leading-relaxed text-slate-600">
                  {adminCheckError || ap.unauthorizedBody}
                </p>
                <p className="font-mono text-[11px] text-slate-500">{user.email}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-extrabold text-white hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {ap.logoutBtn}
              </button>
              <button
                type="button"
                onClick={onExit}
                className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {ap.backToMap}
              </button>
            </div>
          </div>
        ) : (
          /* Verified Admin Dashboard */
          <div className="space-y-6">
            {/* Verified banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-emerald-950">{ap.dashboardTitle}</p>
                  <p className="truncate text-xs text-emerald-800">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void loadSosAlerts();
                  void loadBusDrivers();
                }}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {ap.refreshBtn}
              </button>
            </div>

            {/* Section C: Quick Live Bus Tracking Toggle */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                    <Bus className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900">{ap.busToggleTitle}</h2>
                    <p className="mt-0.5 text-xs text-slate-500">{ap.busToggleSubtitle}</p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={!busDisabled}
                  onClick={handleToggleBusTracking}
                  className={`inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold transition-colors ${
                    busDisabled
                      ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  }`}
                >
                  {busDisabled ? ap.busStatusHidden : ap.busStatusVisible}
                </button>
              </div>
            </section>

            {/* Section A: Active / Recent SOS Alerts */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Siren className="h-4 w-4 text-rose-600" aria-hidden="true" />
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {ap.sosHeading} ({sosAlerts.length})
                  </h2>
                </div>
              </div>

              {sosError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
                >
                  {sosError}
                </div>
              )}

              {sosLoading ? (
                <p className="py-4 text-center text-xs text-slate-500">{ap.loadingLabel}</p>
              ) : sosAlerts.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500">
                  {ap.noSosAlerts}
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {sosAlerts.map((alert) => {
                    const isBusy = deletingSosId === alert.id;
                    const isConfirming = confirmDeleteSosId === alert.id;
                    return (
                      <div
                        key={alert.id}
                        className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                              #{alert.plate_hash.slice(0, 8)}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                alert.status === 'resolved'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : alert.status === 'acknowledged'
                                    ? 'bg-amber-50 text-amber-800'
                                    : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {alert.status}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {new Date(alert.created_at).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-slate-900">
                            {alert.message_text}
                          </p>
                          {alert.location_hint && (
                            <p className="text-[11px] text-slate-500">{alert.location_hint}</p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteSos(alert.id)}
                                className="min-h-[34px] cursor-pointer rounded-lg bg-rose-600 px-3 py-1 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-60"
                              >
                                {isBusy ? ap.deletingBtn : ap.confirmDeleteBtn}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteSosId(null)}
                                className="min-h-[34px] cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50"
                              >
                                {ap.cancelBtn}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSosId(alert.id)}
                              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              {ap.deleteBtn}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section B: Bus Drivers Management */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bus className="h-4 w-4 text-sky-600" aria-hidden="true" />
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {ap.driversHeading} ({drivers.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPins((prev) => !prev)}
                  className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                >
                  {showPins ? (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {showPins ? ap.hidePinsBtn : ap.showPinsBtn}
                </button>
              </div>

              {driversTableMissing ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-medium text-amber-950">
                  {ap.driversTableMissing}
                </div>
              ) : (
                <>
                  {/* Add Driver Form */}
                  <form
                    onSubmit={(e) => void handleAddDriver(e)}
                    className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4"
                  >
                    <input
                      type="text"
                      value={newDriverName}
                      onChange={(e) => setNewDriverName(e.target.value)}
                      placeholder={ap.driverNamePlaceholder}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <select
                      value={newDriverOperator}
                      onChange={(e) => setNewDriverOperator(e.target.value as BusOperator)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      {BUS_OPERATORS.map((op) => (
                        <option key={op} value={op}>
                          {op}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newDriverPin}
                      onChange={(e) => setNewDriverPin(e.target.value)}
                      placeholder={ap.driverPinPlaceholder}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={addingDriver}
                      className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      {addingDriver ? ap.addingBtn : ap.addDriverBtn}
                    </button>
                  </form>

                  {addDriverError && (
                    <p className="text-xs font-semibold text-rose-700" role="alert">
                      {addDriverError}
                    </p>
                  )}

                  {driversError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
                    >
                      {driversError}
                    </div>
                  )}

                  {driversLoading ? (
                    <p className="py-4 text-center text-xs text-slate-500">{ap.loadingLabel}</p>
                  ) : drivers.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500">
                      {ap.noDrivers}
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {drivers.map((driver) => {
                        const isBusy = busyDriverId === driver.id;
                        return (
                          <div
                            key={driver.id}
                            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-extrabold text-slate-900">
                                  {driver.name}
                                </span>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                                  {driver.operator}
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                    driver.active
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-rose-50 text-rose-700'
                                  }`}
                                >
                                  {driver.active ? ap.activeStatus : ap.disabledStatus}
                                </span>
                              </div>
                              {driver.pin && (
                                <p className="font-mono text-[11px] text-slate-500">
                                  PIN: {showPins ? driver.pin : '••••••'}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleToggleDriverActive(driver)}
                                className={`min-h-[34px] cursor-pointer rounded-lg border px-3 py-1 text-xs font-bold transition-colors disabled:opacity-60 ${
                                  driver.active
                                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                    : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                }`}
                              >
                                {driver.active ? ap.disablePinBtn : ap.enablePinBtn}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteDriver(driver.id)}
                                aria-label={ap.deleteBtn}
                                className="flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
};
