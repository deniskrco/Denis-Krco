import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AlertTriangle,
  ArrowLeft,
  Bus,
  Car,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Pencil,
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
  SPOT_STATUS_LABELS,
  isAlertStatus,
  type SosAlertStatus,
  type SpotStatus,
} from '../types/parking';
import { fetchBusTrackingDisabled, setBusTrackingDisabled } from '../utils/antiAbuse';
import { extractErrorMessage } from '../utils/networkError';
import { broadcastSosDeleted } from '../utils/sosAlerts';
import {
  formatVerifiedDate,
  notifyAppMetaUpdated,
  type AppMetaKey,
} from './FreshnessBanner';

interface AdminPageProps {
  onExit: () => void;
}

type AdminTab = 'parking_spots' | 'sos_alerts' | 'bus_drivers' | 'taxi_drivers';
type SpotFilter = 'all' | 'private_parking' | 'venue_parking' | 'alerts';

interface AdminSpotRow {
  id: string;
  title: string;
  description: string | null;
  status: SpotStatus;
  is_free: boolean;
  lat: number;
  lng: number;
  venue_name: string | null;
  capacity: number;
  available_spots: number;
  access_note: string | null;
  daily_offer: string | null;
  updated_at: string | null;
  created_at: string;
}

interface AdminSosRow {
  id: string;
  plate_hash: string;
  message_text: string;
  location_hint: string | null;
  status: SosAlertStatus;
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

interface TaxiDriverRow {
  driver_code: string;
  association_name: string | null;
  phone: string;
  lat: number;
  lng: number;
  is_active: boolean;
  updated_at: string;
}

type RawRecord = Record<string, unknown>;

const ALL_SPOT_STATUSES: readonly SpotStatus[] = [
  'free_now',
  'always_free',
  'disabled_spot',
  'venue_parking',
  'private_parking',
  'taken',
  'do_not_park',
  'no_parking',
  'roadworks',
  'police',
];

function normalizeSpotRow(row: RawRecord): AdminSpotRow {
  const rawStatus = typeof row.status === 'string' ? row.status : 'free_now';
  const status: SpotStatus = (ALL_SPOT_STATUSES as readonly string[]).includes(rawStatus)
    ? (rawStatus as SpotStatus)
    : row.is_free === false
      ? 'taken'
      : 'free_now';
  return {
    id: String(row.id ?? ''),
    title: String(row.title ?? ''),
    description: typeof row.description === 'string' ? row.description : null,
    status,
    is_free: row.is_free !== false,
    lat: Number(row.lat ?? 0),
    lng: Number(row.lng ?? 0),
    venue_name: typeof row.venue_name === 'string' ? row.venue_name : null,
    capacity: Number.isFinite(Number(row.capacity)) ? Number(row.capacity) : 1,
    available_spots: Number.isFinite(Number(row.available_spots))
      ? Number(row.available_spots)
      : 0,
    access_note: typeof row.access_note === 'string' ? row.access_note : null,
    daily_offer: typeof row.daily_offer === 'string' ? row.daily_offer : null,
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : null,
    created_at: typeof row.created_at === 'string' ? row.created_at : '',
  };
}

function normalizeBusDriverRow(row: RawRecord): BusDriverRow {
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

function normalizeTaxiDriverRow(row: RawRecord): TaxiDriverRow {
  return {
    driver_code: String(row.driver_code ?? ''),
    association_name: typeof row.association_name === 'string' ? row.association_name : null,
    phone: String(row.phone ?? ''),
    lat: Number(row.lat ?? 0),
    lng: Number(row.lng ?? 0),
    is_active: Boolean(row.is_active ?? false),
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : '',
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

  // Active table tab
  const [activeTab, setActiveTab] = useState<AdminTab>('parking_spots');

  // Parking spots state
  const [spots, setSpots] = useState<AdminSpotRow[]>([]);
  const [spotsLoading, setSpotsLoading] = useState(false);
  const [spotsError, setSpotsError] = useState<string | null>(null);
  const [spotFilter, setSpotFilter] = useState<SpotFilter>('all');
  const [spotSearch, setSpotSearch] = useState('');
  const [editingSpotId, setEditingSpotId] = useState<string | null>(null);
  const [spotDraft, setSpotDraft] = useState<{
    title: string;
    status: SpotStatus;
    is_free: boolean;
    venue_name: string;
    capacity: string;
    available_spots: string;
    description: string;
    access_note: string;
    daily_offer: string;
    lat: string;
    lng: string;
  } | null>(null);
  const [confirmDeleteSpotId, setConfirmDeleteSpotId] = useState<string | null>(null);
  const [busySpotId, setBusySpotId] = useState<string | null>(null);

  // SOS alerts state
  const [sosAlerts, setSosAlerts] = useState<AdminSosRow[]>([]);
  const [sosLoading, setSosLoading] = useState(false);
  const [sosError, setSosError] = useState<string | null>(null);
  const [editingSosId, setEditingSosId] = useState<string | null>(null);
  const [sosDraft, setSosDraft] = useState<{
    status: SosAlertStatus;
    message_text: string;
    location_hint: string;
  } | null>(null);
  const [confirmDeleteSosId, setConfirmDeleteSosId] = useState<string | null>(null);
  const [busySosId, setBusySosId] = useState<string | null>(null);

  // Bus drivers state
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
  const [editingDriverId, setEditingDriverId] = useState<string | null>(null);
  const [driverDraft, setDriverDraft] = useState<{
    name: string;
    operator: BusOperator;
    pin: string;
    active: boolean;
  } | null>(null);
  const [confirmDeleteDriverId, setConfirmDeleteDriverId] = useState<string | null>(null);
  const [busyDriverId, setBusyDriverId] = useState<string | null>(null);

  // Taxi drivers state
  const [taxis, setTaxis] = useState<TaxiDriverRow[]>([]);
  const [taxisLoading, setTaxisLoading] = useState(false);
  const [taxisError, setTaxisError] = useState<string | null>(null);
  const [taxisTableMissing, setTaxisTableMissing] = useState(false);
  const [editingTaxiCode, setEditingTaxiCode] = useState<string | null>(null);
  const [taxiDraft, setTaxiDraft] = useState<{
    association_name: string;
    phone: string;
    is_active: boolean;
  } | null>(null);
  const [confirmDeleteTaxiCode, setConfirmDeleteTaxiCode] = useState<string | null>(null);
  const [busyTaxiCode, setBusyTaxiCode] = useState<string | null>(null);

  // Quick bus visibility toggle
  const [busDisabled, setBusDisabled] = useState<boolean>(false);
  const [busyBusToggle, setBusyBusToggle] = useState<boolean>(false);

  // App meta freshness verification state
  const [metaVerifiedAt, setMetaVerifiedAt] = useState<Record<AppMetaKey, string | null>>({
    bus_schedule: null,
    taxi_list: null,
  });
  const [busyMetaKey, setBusyMetaKey] = useState<AppMetaKey | null>(null);
  const [metaMessage, setMetaMessage] = useState<string | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);

  const verifyAdminRole = useCallback(
    async (activeUser: User | null) => {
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

        if (!data?.user_id) {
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
    },
    [ap.accessCheckFailed, ap.appAdminsMissing, ap.unauthorizedBody]
  );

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

  const loadSpots = useCallback(async () => {
    const client = supabase;
    if (!client) return;
    setSpotsLoading(true);
    setSpotsError(null);
    try {
      const { data, error } = await client
        .from('parking_spots')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(300);

      if (error) {
        setSpotsError(extractErrorMessage(error) || ap.spotsLoadError);
        return;
      }
      setSpots(((data ?? []) as RawRecord[]).map(normalizeSpotRow));
    } catch (err: unknown) {
      setSpotsError(extractErrorMessage(err) || ap.spotsLoadError);
    } finally {
      setSpotsLoading(false);
    }
  }, [ap.spotsLoadError]);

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
        .limit(100);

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
      setDrivers(((data ?? []) as RawRecord[]).map(normalizeBusDriverRow));
    } catch (err: unknown) {
      setDriversError(extractErrorMessage(err) || ap.driversLoadError);
    } finally {
      setDriversLoading(false);
    }
  }, [ap.driversLoadError]);

  const loadTaxiDrivers = useCallback(async () => {
    const client = supabase;
    if (!client) return;
    setTaxisLoading(true);
    setTaxisError(null);
    setTaxisTableMissing(false);
    try {
      const { data, error } = await client
        .from('taxi_drivers')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) {
        if (isMissingTableError(error)) {
          setTaxisTableMissing(true);
        } else {
          setTaxisError(extractErrorMessage(error) || ap.taxisLoadError);
        }
        return;
      }
      setTaxis(((data ?? []) as RawRecord[]).map(normalizeTaxiDriverRow));
    } catch (err: unknown) {
      setTaxisError(extractErrorMessage(err) || ap.taxisLoadError);
    } finally {
      setTaxisLoading(false);
    }
  }, [ap.taxisLoadError]);

  const loadAppMeta = useCallback(async () => {
    const client = supabase;
    if (!client) return;
    try {
      const { data, error } = await client
        .from('app_meta')
        .select('key, verified_at')
        .in('key', ['bus_schedule', 'taxi_list']);

      if (error || !data) return;
      const next: Record<AppMetaKey, string | null> = {
        bus_schedule: null,
        taxi_list: null,
      };
      for (const row of data as Array<{ key?: string; verified_at?: string | null }>) {
        if (row.key === 'bus_schedule' || row.key === 'taxi_list') {
          next[row.key] = typeof row.verified_at === 'string' ? row.verified_at : null;
        }
      }
      setMetaVerifiedAt(next);
      const disabled = await fetchBusTrackingDisabled();
      setBusDisabled(disabled);
    } catch {
      // Non-fatal if app_meta is not yet provisioned
    }
  }, []);

  const handleConfirmAppMeta = useCallback(
    async (key: AppMetaKey) => {
      const client = supabase;
      if (!client) return;
      setBusyMetaKey(key);
      setMetaError(null);
      setMetaMessage(null);
      const nowIso = new Date().toISOString();
      try {
        let { error } = await client
          .from('app_meta')
          .upsert({ key, verified_at: nowIso }, { onConflict: 'key' });

        if (error) {
          const fallback = await client
            .from('app_meta')
            .update({ verified_at: nowIso })
            .eq('key', key);
          error = fallback.error;
        }

        if (error) {
          setMetaError(extractErrorMessage(error) || ap.metaUpdateError);
          return;
        }

        setMetaVerifiedAt((prev) => ({ ...prev, [key]: nowIso }));
        notifyAppMetaUpdated(key, nowIso);
        setMetaMessage(ap.metaUpdatedSuccess);
      } catch (err: unknown) {
        setMetaError(extractErrorMessage(err) || ap.metaUpdateError);
      } finally {
        setBusyMetaKey(null);
      }
    },
    [ap.metaUpdateError, ap.metaUpdatedSuccess]
  );

  const refreshAll = useCallback(() => {
    void loadSpots();
    void loadSosAlerts();
    void loadBusDrivers();
    void loadTaxiDrivers();
    void loadAppMeta();
  }, [loadAppMeta, loadBusDrivers, loadSosAlerts, loadSpots, loadTaxiDrivers]);

  useEffect(() => {
    if (!isAdminVerified) return;
    refreshAll();
  }, [isAdminVerified, refreshAll]);

  const filteredSpots = useMemo(() => {
    const query = spotSearch.trim().toLowerCase();
    return spots.filter((spot) => {
      if (spotFilter === 'private_parking' && spot.status !== 'private_parking') return false;
      if (spotFilter === 'venue_parking' && spot.status !== 'venue_parking') return false;
      if (spotFilter === 'alerts' && !isAlertStatus(spot.status)) return false;
      if (!query) return true;
      return (
        spot.title.toLowerCase().includes(query) ||
        (spot.venue_name ?? '').toLowerCase().includes(query) ||
        (spot.description ?? '').toLowerCase().includes(query) ||
        (spot.access_note ?? '').toLowerCase().includes(query) ||
        spot.status.toLowerCase().includes(query)
      );
    });
  }, [spotFilter, spotSearch, spots]);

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

  // --- Parking spots CRUD ---
  const startEditSpot = (spot: AdminSpotRow) => {
    setConfirmDeleteSpotId(null);
    setEditingSpotId(spot.id);
    setSpotDraft({
      title: spot.title,
      status: spot.status,
      is_free: spot.is_free,
      venue_name: spot.venue_name ?? '',
      capacity: String(spot.capacity),
      available_spots: String(spot.available_spots),
      description: spot.description ?? '',
      access_note: spot.access_note ?? '',
      daily_offer: spot.daily_offer ?? '',
      lat: String(spot.lat),
      lng: String(spot.lng),
    });
  };

  const handleSaveSpot = async (e: React.FormEvent, spotId: string) => {
    e.preventDefault();
    const client = supabase;
    if (!client || !spotDraft) return;
    setBusySpotId(spotId);
    setSpotsError(null);
    try {
      const cap = Math.max(1, Math.min(500, Math.round(Number(spotDraft.capacity) || 1)));
      const avail = Math.max(0, Math.min(cap, Math.round(Number(spotDraft.available_spots) || 0)));
      const lat = Number(spotDraft.lat);
      const lng = Number(spotDraft.lng);

      const fullPayload: Record<string, unknown> = {
        title: spotDraft.title.trim(),
        status: spotDraft.status,
        is_free: spotDraft.is_free,
        venue_name: spotDraft.venue_name.trim() || null,
        capacity: cap,
        available_spots: avail,
        description: spotDraft.description.trim() || null,
        access_note: spotDraft.access_note.trim() || null,
        daily_offer: spotDraft.daily_offer.trim() || null,
        updated_at: new Date().toISOString(),
      };
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        fullPayload.lat = lat;
        fullPayload.lng = lng;
      }

      let { data, error } = await client
        .from('parking_spots')
        .update(fullPayload)
        .eq('id', spotId)
        .select('*')
        .single();

      if (error && isColumnMissingError(error)) {
        const corePayload: Record<string, unknown> = {
          title: fullPayload.title,
          status: fullPayload.status,
          is_free: fullPayload.is_free,
          description: fullPayload.description,
          updated_at: fullPayload.updated_at,
        };
        if (fullPayload.lat !== undefined) corePayload.lat = fullPayload.lat;
        if (fullPayload.lng !== undefined) corePayload.lng = fullPayload.lng;
        const retry = await client
          .from('parking_spots')
          .update(corePayload)
          .eq('id', spotId)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) {
        setSpotsError(extractErrorMessage(error) || ap.spotsUpdateError);
        return;
      }

      const normalized = normalizeSpotRow(data as RawRecord);
      setSpots((prev) => prev.map((s) => (s.id === spotId ? normalized : s)));
      setEditingSpotId(null);
      setSpotDraft(null);
    } catch (err: unknown) {
      setSpotsError(extractErrorMessage(err) || ap.spotsUpdateError);
    } finally {
      setBusySpotId(null);
    }
  };

  const handleDeleteSpot = async (spotId: string) => {
    const client = supabase;
    if (!client) return;
    setBusySpotId(spotId);
    setSpotsError(null);
    try {
      const { error } = await client.from('parking_spots').delete().eq('id', spotId);
      if (error) {
        setSpotsError(extractErrorMessage(error) || ap.spotsDeleteError);
        return;
      }
      setSpots((prev) => prev.filter((s) => s.id !== spotId));
      setConfirmDeleteSpotId(null);
    } catch (err: unknown) {
      setSpotsError(extractErrorMessage(err) || ap.spotsDeleteError);
    } finally {
      setBusySpotId(null);
    }
  };

  // --- SOS alerts CRUD ---
  const startEditSos = (alert: AdminSosRow) => {
    setConfirmDeleteSosId(null);
    setEditingSosId(alert.id);
    setSosDraft({
      status: alert.status,
      message_text: alert.message_text,
      location_hint: alert.location_hint ?? '',
    });
  };

  const handleSaveSos = async (e: React.FormEvent, alertId: string) => {
    e.preventDefault();
    const client = supabase;
    if (!client || !sosDraft) return;
    setBusySosId(alertId);
    setSosError(null);
    try {
      const { data, error } = await client
        .from('sos_alerts')
        .update({
          status: sosDraft.status,
          message_text: sosDraft.message_text.trim(),
          location_hint: sosDraft.location_hint.trim() || null,
        })
        .eq('id', alertId)
        .select('id, plate_hash, message_text, location_hint, status, created_at, expires_at')
        .single();

      if (error || !data) {
        setSosError(extractErrorMessage(error) || ap.sosUpdateError);
        return;
      }
      setSosAlerts((prev) => prev.map((a) => (a.id === alertId ? (data as AdminSosRow) : a)));
      setEditingSosId(null);
      setSosDraft(null);
    } catch (err: unknown) {
      setSosError(extractErrorMessage(err) || ap.sosUpdateError);
    } finally {
      setBusySosId(null);
    }
  };

  const handleDeleteSos = async (alertId: string) => {
    const client = supabase;
    if (!client) return;
    setBusySosId(alertId);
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
      setBusySosId(null);
    }
  };

  // --- Bus drivers CRUD ---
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
        setDrivers((prev) => [normalizeBusDriverRow(data as RawRecord), ...prev]);
      }
      setNewDriverName('');
      setNewDriverPin('');
    } catch (err: unknown) {
      setAddDriverError(extractErrorMessage(err) || ap.driverAddError);
    } finally {
      setAddingDriver(false);
    }
  };

  const startEditDriver = (driver: BusDriverRow) => {
    setConfirmDeleteDriverId(null);
    setEditingDriverId(driver.id);
    setDriverDraft({
      name: driver.name,
      operator: driver.operator,
      pin: driver.pin,
      active: driver.active,
    });
  };

  const handleSaveDriver = async (e: React.FormEvent, driverId: string) => {
    e.preventDefault();
    const client = supabase;
    if (!client || !driverDraft) return;
    setBusyDriverId(driverId);
    setDriversError(null);
    try {
      let { data, error } = await client
        .from('bus_drivers')
        .update({
          name: driverDraft.name.trim(),
          operator: driverDraft.operator,
          pin: driverDraft.pin.trim(),
          active: driverDraft.active,
        })
        .eq('id', driverId)
        .select('*')
        .single();

      if (error && isColumnMissingError(error)) {
        const retry = await client
          .from('bus_drivers')
          .update({
            name: driverDraft.name.trim(),
            operator: driverDraft.operator,
            pin_code: driverDraft.pin.trim(),
            active: driverDraft.active,
          })
          .eq('id', driverId)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) {
        setDriversError(extractErrorMessage(error) || ap.driverToggleError);
        return;
      }
      setDrivers((prev) =>
        prev.map((d) => (d.id === driverId ? normalizeBusDriverRow(data as RawRecord) : d))
      );
      setEditingDriverId(null);
      setDriverDraft(null);
    } catch (err: unknown) {
      setDriversError(extractErrorMessage(err) || ap.driverToggleError);
    } finally {
      setBusyDriverId(null);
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
      setConfirmDeleteDriverId(null);
    } catch (err: unknown) {
      setDriversError(extractErrorMessage(err) || ap.driverDeleteError);
    } finally {
      setBusyDriverId(null);
    }
  };

  // --- Taxi drivers CRUD ---
  const startEditTaxi = (taxi: TaxiDriverRow) => {
    setConfirmDeleteTaxiCode(null);
    setEditingTaxiCode(taxi.driver_code);
    setTaxiDraft({
      association_name: taxi.association_name ?? '',
      phone: taxi.phone,
      is_active: taxi.is_active,
    });
  };

  const handleSaveTaxi = async (e: React.FormEvent, driverCode: string) => {
    e.preventDefault();
    const client = supabase;
    if (!client || !taxiDraft) return;
    setBusyTaxiCode(driverCode);
    setTaxisError(null);
    try {
      const { data, error } = await client
        .from('taxi_drivers')
        .update({
          association_name: taxiDraft.association_name.trim() || null,
          phone: taxiDraft.phone.trim(),
          is_active: taxiDraft.is_active,
          updated_at: new Date().toISOString(),
        })
        .eq('driver_code', driverCode)
        .select('*')
        .single();

      if (error || !data) {
        setTaxisError(extractErrorMessage(error) || ap.taxisUpdateError);
        return;
      }
      setTaxis((prev) =>
        prev.map((row) =>
          row.driver_code === driverCode ? normalizeTaxiDriverRow(data as RawRecord) : row
        )
      );
      setEditingTaxiCode(null);
      setTaxiDraft(null);
    } catch (err: unknown) {
      setTaxisError(extractErrorMessage(err) || ap.taxisUpdateError);
    } finally {
      setBusyTaxiCode(null);
    }
  };

  const handleToggleTaxiActive = async (taxi: TaxiDriverRow) => {
    const client = supabase;
    if (!client) return;
    setBusyTaxiCode(taxi.driver_code);
    setTaxisError(null);
    try {
      const nextActive = !taxi.is_active;
      const { error } = await client
        .from('taxi_drivers')
        .update({ is_active: nextActive, updated_at: new Date().toISOString() })
        .eq('driver_code', taxi.driver_code);

      if (error) {
        setTaxisError(extractErrorMessage(error) || ap.taxisUpdateError);
        return;
      }
      setTaxis((prev) =>
        prev.map((row) =>
          row.driver_code === taxi.driver_code ? { ...row, is_active: nextActive } : row
        )
      );
    } catch (err: unknown) {
      setTaxisError(extractErrorMessage(err) || ap.taxisUpdateError);
    } finally {
      setBusyTaxiCode(null);
    }
  };

  const handleDeleteTaxi = async (driverCode: string) => {
    const client = supabase;
    if (!client) return;
    setBusyTaxiCode(driverCode);
    setTaxisError(null);
    try {
      const { error } = await client
        .from('taxi_drivers')
        .delete()
        .eq('driver_code', driverCode);
      if (error) {
        setTaxisError(extractErrorMessage(error) || ap.taxisDeleteError);
        return;
      }
      setTaxis((prev) => prev.filter((row) => row.driver_code !== driverCode));
      setConfirmDeleteTaxiCode(null);
    } catch (err: unknown) {
      setTaxisError(extractErrorMessage(err) || ap.taxisDeleteError);
    } finally {
      setBusyTaxiCode(null);
    }
  };

  const handleToggleBusTracking = async () => {
    const nextDisabled = !busDisabled;
    setBusyBusToggle(true);
    setMetaError(null);
    setMetaMessage(null);
    try {
      const result = await setBusTrackingDisabled(nextDisabled);
      if (!result.ok) {
        setMetaError(result.error || ap.metaUpdateError);
        return;
      }
      setBusDisabled(nextDisabled);
    } finally {
      setBusyBusToggle(false);
    }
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

      <main className="mx-auto max-w-5xl px-4 py-6">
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
          <div className="space-y-5">
            {/* Verified banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-emerald-950">{ap.dashboardTitle}</p>
                  <p className="truncate text-xs text-emerald-800">{user.email}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={!busDisabled}
                  disabled={busyBusToggle}
                  onClick={() => void handleToggleBusTracking()}
                  className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-60 ${
                    busDisabled
                      ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                      : 'border-sky-300 bg-white text-sky-900 hover:bg-sky-50'
                  }`}
                >
                  <Bus className="h-3.5 w-3.5" aria-hidden="true" />
                  {busDisabled ? ap.busStatusHidden : ap.busStatusVisible}
                </button>
                <button
                  type="button"
                  onClick={refreshAll}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  {ap.refreshBtn}
                </button>
              </div>
            </div>

            {/* Data freshness verification (app_meta) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  {ap.metaHeading}
                </p>
                {metaMessage && (
                  <span className="text-xs font-bold text-emerald-700">{metaMessage}</span>
                )}
              </div>

              {metaError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
                >
                  {metaError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={busyMetaKey !== null}
                  onClick={() => void handleConfirmAppMeta('bus_schedule')}
                  className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-sky-300 bg-sky-50 px-4 py-2.5 text-left transition-colors hover:bg-sky-100 disabled:opacity-60"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                    <span className="text-xs font-extrabold text-sky-950 truncate">
                      {busyMetaKey === 'bus_schedule' ? ap.confirmingMetaBtn : ap.confirmBusBtn}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-sky-800">
                    {formatVerifiedDate(metaVerifiedAt.bus_schedule) ?? ap.metaNotVerified}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={busyMetaKey !== null}
                  onClick={() => void handleConfirmAppMeta('taxi_list')}
                  className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-left transition-colors hover:bg-amber-100 disabled:opacity-60"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <span className="text-xs font-extrabold text-amber-950 truncate">
                      {busyMetaKey === 'taxi_list' ? ap.confirmingMetaBtn : ap.confirmTaxiBtn}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-amber-800">
                    {formatVerifiedDate(metaVerifiedAt.taxi_list) ?? ap.metaNotVerified}
                  </span>
                </button>
              </div>
            </div>

            {/* Table tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
              {(
                [
                  {
                    id: 'parking_spots' as AdminTab,
                    label: ap.tabs.spots,
                    count: spots.length,
                    icon: MapPin,
                  },
                  {
                    id: 'sos_alerts' as AdminTab,
                    label: ap.tabs.sos,
                    count: sosAlerts.length,
                    icon: Siren,
                  },
                  {
                    id: 'bus_drivers' as AdminTab,
                    label: ap.tabs.busDrivers,
                    count: drivers.length,
                    icon: Bus,
                  },
                  {
                    id: 'taxi_drivers' as AdminTab,
                    label: ap.tabs.taxiDrivers,
                    count: taxis.length,
                    icon: Car,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* TAB: parking_spots */}
            {activeTab === 'parking_spots' && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all' as SpotFilter, label: ap.spotFilters.all },
                        { id: 'private_parking' as SpotFilter, label: ap.spotFilters.private },
                        { id: 'venue_parking' as SpotFilter, label: ap.spotFilters.venues },
                        { id: 'alerts' as SpotFilter, label: ap.spotFilters.alerts },
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setSpotFilter(chip.id)}
                        className={`min-h-[32px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                          spotFilter === chip.id
                            ? 'border-amber-400 bg-amber-50 text-amber-950'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="search"
                    value={spotSearch}
                    onChange={(e) => setSpotSearch(e.target.value)}
                    placeholder={ap.searchPlaceholder}
                    className="w-full sm:w-64 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                {spotsError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
                  >
                    {spotsError}
                  </div>
                )}

                {spotsLoading ? (
                  <p className="py-6 text-center text-xs text-slate-500">{ap.loadingLabel}</p>
                ) : filteredSpots.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500">
                    {ap.noSpots}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredSpots.map((spot) => {
                      const isEditing = editingSpotId === spot.id && spotDraft !== null;
                      const isConfirming = confirmDeleteSpotId === spot.id;
                      const isBusy = busySpotId === spot.id;
                      return (
                        <div key={spot.id} className="py-3 space-y-2">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-extrabold text-slate-900 truncate">
                                  {spot.venue_name || spot.title || SPOT_STATUS_LABELS[spot.status]}
                                </span>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                                  {spot.status}
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                    spot.is_free
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-rose-50 text-rose-700'
                                  }`}
                                >
                                  {spot.is_free ? ap.freeLabel : ap.occupiedLabel}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500">
                                {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}
                                {spot.description ? ` · ${spot.description}` : ''}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {isConfirming ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleDeleteSpot(spot.id)}
                                    className="min-h-[32px] cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                                  >
                                    {isBusy ? ap.deletingBtn : ap.confirmDeleteBtn}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmDeleteSpotId(null)}
                                    className="min-h-[32px] cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50"
                                  >
                                    {ap.cancelBtn}
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      isEditing ? setEditingSpotId(null) : startEditSpot(spot)
                                    }
                                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100"
                                  >
                                    <Pencil className="h-3 w-3" aria-hidden="true" />
                                    {ap.editBtn}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      setEditingSpotId(null);
                                      setConfirmDeleteSpotId(spot.id);
                                    }}
                                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100"
                                  >
                                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                                    {ap.deleteBtn}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {isEditing && spotDraft && (
                            <form
                              onSubmit={(e) => void handleSaveSpot(e, spot.id)}
                              className="grid grid-cols-1 gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 sm:grid-cols-3"
                            >
                              <input
                                type="text"
                                value={spotDraft.title}
                                onChange={(e) =>
                                  setSpotDraft({ ...spotDraft, title: e.target.value })
                                }
                                placeholder={t.admin.fieldTitle}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                              <select
                                value={spotDraft.status}
                                onChange={(e) =>
                                  setSpotDraft({
                                    ...spotDraft,
                                    status: e.target.value as SpotStatus,
                                  })
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                              >
                                {ALL_SPOT_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                              <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={spotDraft.is_free}
                                  onChange={(e) =>
                                    setSpotDraft({ ...spotDraft, is_free: e.target.checked })
                                  }
                                  className="h-4 w-4 accent-emerald-600"
                                />
                                {t.admin.fieldIsFree}
                              </label>
                              <input
                                type="text"
                                value={spotDraft.venue_name}
                                onChange={(e) =>
                                  setSpotDraft({ ...spotDraft, venue_name: e.target.value })
                                }
                                placeholder={t.admin.fieldVenueName}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                              <input
                                type="number"
                                min={1}
                                max={500}
                                value={spotDraft.capacity}
                                onChange={(e) =>
                                  setSpotDraft({ ...spotDraft, capacity: e.target.value })
                                }
                                placeholder={t.admin.fieldCapacity}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                              <input
                                type="number"
                                min={0}
                                max={500}
                                value={spotDraft.available_spots}
                                onChange={(e) =>
                                  setSpotDraft({ ...spotDraft, available_spots: e.target.value })
                                }
                                placeholder={t.admin.fieldAvailable}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                              <input
                                type="text"
                                value={spotDraft.description}
                                onChange={(e) =>
                                  setSpotDraft({ ...spotDraft, description: e.target.value })
                                }
                                placeholder={t.admin.fieldDescription}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                              <input
                                type="text"
                                value={spotDraft.access_note}
                                onChange={(e) =>
                                  setSpotDraft({ ...spotDraft, access_note: e.target.value })
                                }
                                placeholder={t.admin.fieldAccessNote}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                              <input
                                type="text"
                                value={spotDraft.daily_offer}
                                onChange={(e) =>
                                  setSpotDraft({ ...spotDraft, daily_offer: e.target.value })
                                }
                                placeholder={t.admin.fieldOffer}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                              <input
                                type="text"
                                value={spotDraft.lat}
                                onChange={(e) =>
                                  setSpotDraft({ ...spotDraft, lat: e.target.value })
                                }
                                placeholder="lat"
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                              />
                              <input
                                type="text"
                                value={spotDraft.lng}
                                onChange={(e) =>
                                  setSpotDraft({ ...spotDraft, lng: e.target.value })
                                }
                                placeholder="lng"
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                              />
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="submit"
                                  disabled={isBusy}
                                  className="min-h-[34px] flex-1 cursor-pointer rounded-lg bg-slate-900 px-3 py-1 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-60"
                                >
                                  {isBusy ? t.admin.savingBtn : t.admin.saveBtn}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSpotId(null);
                                    setSpotDraft(null);
                                  }}
                                  className="min-h-[34px] cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                >
                                  {ap.cancelBtn}
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* TAB: sos_alerts */}
            {activeTab === 'sos_alerts' && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
                <div className="flex items-center gap-2">
                  <Siren className="h-4 w-4 text-rose-600" aria-hidden="true" />
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {ap.sosHeading} ({sosAlerts.length})
                  </h2>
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
                      const isBusy = busySosId === alert.id;
                      const isConfirming = confirmDeleteSosId === alert.id;
                      const isEditing = editingSosId === alert.id && sosDraft !== null;
                      return (
                        <div key={alert.id} className="py-3 space-y-2">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      isEditing ? setEditingSosId(null) : startEditSos(alert)
                                    }
                                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100"
                                  >
                                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                    {ap.editBtn}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingSosId(null);
                                      setConfirmDeleteSosId(alert.id);
                                    }}
                                    className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    {ap.deleteBtn}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {isEditing && sosDraft && (
                            <form
                              onSubmit={(e) => void handleSaveSos(e, alert.id)}
                              className="grid grid-cols-1 gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 sm:grid-cols-4"
                            >
                              <select
                                value={sosDraft.status}
                                onChange={(e) =>
                                  setSosDraft({
                                    ...sosDraft,
                                    status: e.target.value as SosAlertStatus,
                                  })
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                              >
                                <option value="active">active</option>
                                <option value="acknowledged">acknowledged</option>
                                <option value="resolved">resolved</option>
                              </select>
                              <input
                                type="text"
                                value={sosDraft.message_text}
                                onChange={(e) =>
                                  setSosDraft({ ...sosDraft, message_text: e.target.value })
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                              <input
                                type="text"
                                value={sosDraft.location_hint}
                                onChange={(e) =>
                                  setSosDraft({ ...sosDraft, location_hint: e.target.value })
                                }
                                placeholder={ap.locationHintPlaceholder}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                              />
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="submit"
                                  disabled={isBusy}
                                  className="min-h-[34px] flex-1 cursor-pointer rounded-lg bg-slate-900 px-3 py-1 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-60"
                                >
                                  {isBusy ? t.admin.savingBtn : t.admin.saveBtn}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSosId(null);
                                    setSosDraft(null);
                                  }}
                                  className="min-h-[34px] cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                >
                                  {ap.cancelBtn}
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* TAB: bus_drivers */}
            {activeTab === 'bus_drivers' && (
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
                          const isEditing = editingDriverId === driver.id && driverDraft !== null;
                          const isConfirming = confirmDeleteDriverId === driver.id;
                          return (
                            <div key={driver.id} className="py-3 space-y-2">
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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

                                <div className="flex shrink-0 items-center gap-1.5">
                                  {isConfirming ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => void handleDeleteDriver(driver.id)}
                                        className="min-h-[34px] cursor-pointer rounded-lg bg-rose-600 px-3 py-1 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-60"
                                      >
                                        {isBusy ? ap.deletingBtn : ap.confirmDeleteBtn}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => setConfirmDeleteDriverId(null)}
                                        className="min-h-[34px] cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50"
                                      >
                                        {ap.cancelBtn}
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => void handleToggleDriverActive(driver)}
                                        className={`min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-60 ${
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
                                        onClick={() =>
                                          isEditing
                                            ? setEditingDriverId(null)
                                            : startEditDriver(driver)
                                        }
                                        className="flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-lg border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                                        aria-label={ap.editBtn}
                                      >
                                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => {
                                          setEditingDriverId(null);
                                          setConfirmDeleteDriverId(driver.id);
                                        }}
                                        aria-label={ap.deleteBtn}
                                        className="flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>

                              {isEditing && driverDraft && (
                                <form
                                  onSubmit={(e) => void handleSaveDriver(e, driver.id)}
                                  className="grid grid-cols-1 gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 sm:grid-cols-5"
                                >
                                  <input
                                    type="text"
                                    value={driverDraft.name}
                                    onChange={(e) =>
                                      setDriverDraft({ ...driverDraft, name: e.target.value })
                                    }
                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                                  />
                                  <select
                                    value={driverDraft.operator}
                                    onChange={(e) =>
                                      setDriverDraft({
                                        ...driverDraft,
                                        operator: e.target.value as BusOperator,
                                      })
                                    }
                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                                  >
                                    {BUS_OPERATORS.map((op) => (
                                      <option key={op} value={op}>
                                        {op}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="text"
                                    value={driverDraft.pin}
                                    onChange={(e) =>
                                      setDriverDraft({ ...driverDraft, pin: e.target.value })
                                    }
                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                                  />
                                  <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700">
                                    <input
                                      type="checkbox"
                                      checked={driverDraft.active}
                                      onChange={(e) =>
                                        setDriverDraft({ ...driverDraft, active: e.target.checked })
                                      }
                                      className="h-4 w-4 accent-emerald-600"
                                    />
                                    {ap.activeStatus}
                                  </label>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="submit"
                                      disabled={isBusy}
                                      className="min-h-[34px] flex-1 cursor-pointer rounded-lg bg-slate-900 px-3 py-1 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-60"
                                    >
                                      {isBusy ? t.admin.savingBtn : t.admin.saveBtn}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingDriverId(null);
                                        setDriverDraft(null);
                                      }}
                                      className="min-h-[34px] cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                    >
                                      {ap.cancelBtn}
                                    </button>
                                  </div>
                                </form>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

            {/* TAB: taxi_drivers */}
            {activeTab === 'taxi_drivers' && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
                <div className="flex items-center gap-2">
                  <Car className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {ap.taxisHeading} ({taxis.length})
                  </h2>
                </div>

                {taxisTableMissing ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-medium text-amber-950">
                    {ap.taxisTableMissing}
                  </div>
                ) : (
                  <>
                    {taxisError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
                      >
                        {taxisError}
                      </div>
                    )}

                    {taxisLoading ? (
                      <p className="py-4 text-center text-xs text-slate-500">{ap.loadingLabel}</p>
                    ) : taxis.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500">
                        {ap.noTaxis}
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {taxis.map((taxi) => {
                          const isBusy = busyTaxiCode === taxi.driver_code;
                          const isEditing =
                            editingTaxiCode === taxi.driver_code && taxiDraft !== null;
                          const isConfirming = confirmDeleteTaxiCode === taxi.driver_code;
                          return (
                            <div key={taxi.driver_code} className="py-3 space-y-2">
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-xs font-extrabold text-slate-900">
                                      {taxi.driver_code}
                                    </span>
                                    {taxi.association_name && (
                                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                                        {taxi.association_name}
                                      </span>
                                    )}
                                    <span
                                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                        taxi.is_active
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : 'bg-rose-50 text-rose-700'
                                      }`}
                                    >
                                      {taxi.is_active ? ap.activeStatus : ap.disabledStatus}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-500">
                                    {taxi.phone} · {taxi.lat.toFixed(5)}, {taxi.lng.toFixed(5)}
                                  </p>
                                </div>

                                <div className="flex shrink-0 items-center gap-1.5">
                                  {isConfirming ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => void handleDeleteTaxi(taxi.driver_code)}
                                        className="min-h-[34px] cursor-pointer rounded-lg bg-rose-600 px-3 py-1 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-60"
                                      >
                                        {isBusy ? ap.deletingBtn : ap.confirmDeleteBtn}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => setConfirmDeleteTaxiCode(null)}
                                        className="min-h-[34px] cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-50"
                                      >
                                        {ap.cancelBtn}
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => void handleToggleTaxiActive(taxi)}
                                        className={`min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-60 ${
                                          taxi.is_active
                                            ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                            : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                        }`}
                                      >
                                        {taxi.is_active ? ap.disabledStatus : ap.activeStatus}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          isEditing ? setEditingTaxiCode(null) : startEditTaxi(taxi)
                                        }
                                        className="flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-lg border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                                        aria-label={ap.editBtn}
                                      >
                                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => {
                                          setEditingTaxiCode(null);
                                          setConfirmDeleteTaxiCode(taxi.driver_code);
                                        }}
                                        aria-label={ap.deleteBtn}
                                        className="flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>

                              {isEditing && taxiDraft && (
                                <form
                                  onSubmit={(e) => void handleSaveTaxi(e, taxi.driver_code)}
                                  className="grid grid-cols-1 gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 sm:grid-cols-4"
                                >
                                  <input
                                    type="text"
                                    value={taxiDraft.association_name}
                                    onChange={(e) =>
                                      setTaxiDraft({
                                        ...taxiDraft,
                                        association_name: e.target.value,
                                      })
                                    }
                                    placeholder={ap.taxiAssociationPlaceholder}
                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                                  />
                                  <input
                                    type="text"
                                    value={taxiDraft.phone}
                                    onChange={(e) =>
                                      setTaxiDraft({ ...taxiDraft, phone: e.target.value })
                                    }
                                    placeholder={ap.taxiPhonePlaceholder}
                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                                  />
                                  <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700">
                                    <input
                                      type="checkbox"
                                      checked={taxiDraft.is_active}
                                      onChange={(e) =>
                                        setTaxiDraft({ ...taxiDraft, is_active: e.target.checked })
                                      }
                                      className="h-4 w-4 accent-emerald-600"
                                    />
                                    {ap.activeStatus}
                                  </label>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="submit"
                                      disabled={isBusy}
                                      className="min-h-[34px] flex-1 cursor-pointer rounded-lg bg-slate-900 px-3 py-1 text-xs font-extrabold text-white hover:bg-slate-800 disabled:opacity-60"
                                    >
                                      {isBusy ? t.admin.savingBtn : t.admin.saveBtn}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingTaxiCode(null);
                                        setTaxiDraft(null);
                                      }}
                                      className="min-h-[34px] cursor-pointer rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                    >
                                      {ap.cancelBtn}
                                    </button>
                                  </div>
                                </form>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
