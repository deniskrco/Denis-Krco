import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import type { TranslationDictionary } from '../i18n/translations';
import { isSupabaseConfigured, supabase, supabaseConfigError } from '../lib/supabase';
import {
  isAlertStatus,
  type CreateSpotPayload,
  type ParkingSpot,
  type SpotStatus,
} from '../types/parking';
import {
  assertWithinSabacBounds,
  checkActionCooldown,
  recordActionCooldown,
} from '../utils/antiAbuse';
import {
  getSpotNotificationsEnabledPreference,
  showBrowserNotification,
} from '../utils/browserNotifications';
import { getFriendlyErrorMessage, toFriendlyError } from '../utils/networkError';
import { calculateDistanceMeters, lockVenuePin } from '../utils/session';
import {
  TRAFFIC_REPORT_TTL_MS,
  TRAFFIC_STATUS_BY_LEVEL,
  TRAFFIC_UPDATE_RADIUS_METERS,
  TRAFFIC_ZONE_BY_LEVEL,
  buildTrafficTitle,
  isTrafficReport,
  type TrafficLevel,
} from '../utils/trafficLines';

const TAKEN_FADE_MS = 5 * 60 * 1000;
const FREE_SPOT_TTL_MS = 45 * 60 * 1000;
const POLICE_TTL_MS = 60 * 60 * 1000;
const ROADWORKS_TTL_MS = 24 * 60 * 60 * 1000;
const DUPLICATE_RADIUS_METERS = 15;
const CONFIRM_COOLDOWN_MS = 5 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_ACTIONS_PER_WINDOW = 10;
const POLL_INTERVAL_MS = 30000;

const RATE_LIMIT_KEY = 'curbfree_recent_actions';
const COOLDOWN_KEY = 'curbfree_spot_cooldowns';
const VENUE_META_KEY = 'curbfree_venue_meta_v1';

interface VenueLocalMeta {
  venue_name?: string | null;
  capacity?: number;
  available_spots?: number;
  access_note?: string | null;
  venue_pin?: string | null;
  daily_offer?: string | null;
  is_private_host?: boolean;
}

interface SupabaseSpotRow {
  id: string | number;
  lat: number;
  lng: number;
  title: string | null;
  description: string | null;
  is_free: boolean | null;
  status: string | null;
  zone?: string | null;
  venue_name?: string | null;
  capacity?: number | null;
  available_spots?: number | null;
  access_note?: string | null;
  venue_pin?: string | null;
  daily_offer?: string | null;
  is_private_host?: boolean | null;
  confirmations: number | null;
  confirmations_count?: number | null;
  created_at: string;
  updated_at: string | null;
}

const VALID_STATUSES: ReadonlySet<string> = new Set<SpotStatus>([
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
]);

function readVenueMetaMap(): Record<string, VenueLocalMeta> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(VENUE_META_KEY);
    return raw ? (JSON.parse(raw) as Record<string, VenueLocalMeta>) : {};
  } catch {
    return {};
  }
}

function writeVenueMeta(spotId: string, meta: VenueLocalMeta): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readVenueMetaMap();
    map[spotId] = { ...(map[spotId] ?? {}), ...meta };
    window.localStorage.setItem(VENUE_META_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues
  }
}

function removeVenueMeta(spotId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readVenueMetaMap();
    delete map[spotId];
    window.localStorage.setItem(VENUE_META_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

function isMissingColumnError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.code === '42703' || err.code === 'PGRST204') return true;
  const msg = (err.message || '').toLowerCase();
  return msg.includes('column') || msg.includes('schema cache');
}

function normalizeStatus(row: SupabaseSpotRow): SpotStatus {
  if (row.status && VALID_STATUSES.has(row.status)) {
    return row.status as SpotStatus;
  }
  if (row.is_free === false) return 'taken';
  return 'free_now';
}

function clampVenueCounts(
  rawCapacity: number | null | undefined,
  rawAvailable: number | null | undefined,
  isFreeFallback?: boolean | null
): { capacity: number; available_spots: number } {
  const cap =
    rawCapacity !== null && rawCapacity !== undefined && Number.isFinite(Number(rawCapacity))
      ? Math.max(1, Math.min(500, Math.round(Number(rawCapacity))))
      : 10;
  const defaultAvail = isFreeFallback === false ? 0 : cap;
  const availSource =
    rawAvailable !== null && rawAvailable !== undefined && Number.isFinite(Number(rawAvailable))
      ? Math.round(Number(rawAvailable))
      : defaultAvail;
  const available_spots = Math.max(0, Math.min(cap, availSource));
  return { capacity: cap, available_spots };
}

function mapRowToParkingSpot(
  row: SupabaseSpotRow,
  localOverride?: VenueLocalMeta
): ParkingSpot {
  const id = String(row.id);
  const status = normalizeStatus(row);
  const createdAt = row.created_at || new Date().toISOString();
  const updatedAt = row.updated_at || createdAt;
  const confirmationsCount = Math.max(
    1,
    Number(row.confirmations_count ?? row.confirmations ?? 1)
  );

  const meta = localOverride ?? readVenueMetaMap()[id];

  if (status === 'venue_parking') {
    const { capacity, available_spots } = clampVenueCounts(
      row.capacity ?? meta?.capacity,
      row.available_spots ?? meta?.available_spots,
      row.is_free
    );
    const venueName =
      (row.venue_name ?? meta?.venue_name ?? row.title ?? '').trim() || null;
    const accessNote = (row.access_note ?? meta?.access_note ?? row.description ?? '').trim() || null;
    const rawPin = (row.venue_pin ?? meta?.venue_pin ?? '').trim();
    const venuePin = rawPin || null;
    const rawOffer =
      row.daily_offer !== undefined ? row.daily_offer : meta?.daily_offer;
    const dailyOffer = rawOffer ? rawOffer.trim() || null : null;

    return {
      id,
      lat: Number(row.lat),
      lng: Number(row.lng),
      title: row.title ?? venueName ?? '',
      description: row.description ?? accessNote ?? '',
      isFree: available_spots > 0,
      status,
      zone: row.zone ?? null,
      venue_name: venueName,
      capacity,
      available_spots,
      access_note: accessNote,
      venue_pin: venuePin,
      daily_offer: dailyOffer,
      is_private_host: false,
      confirmations: confirmationsCount,
      confirmations_count: confirmationsCount,
      createdAt,
      updatedAt,
      updated_at: updatedAt,
    };
  }

  if (status === 'private_parking') {
    const accessNote =
      (row.access_note ?? meta?.access_note ?? row.description ?? '').trim() || null;
    const rawPin = (row.venue_pin ?? meta?.venue_pin ?? '').trim();
    const venuePin = rawPin || null;

    return {
      id,
      lat: Number(row.lat),
      lng: Number(row.lng),
      title: row.title ?? '',
      description: row.description ?? accessNote ?? '',
      isFree: row.is_free ?? true,
      status,
      zone: row.zone ?? null,
      venue_name: null,
      access_note: accessNote,
      venue_pin: venuePin,
      daily_offer: null,
      is_private_host: row.is_private_host ?? meta?.is_private_host ?? true,
      confirmations: confirmationsCount,
      confirmations_count: confirmationsCount,
      createdAt,
      updatedAt,
      updated_at: updatedAt,
    };
  }

  return {
    id,
    lat: Number(row.lat),
    lng: Number(row.lng),
    title: row.title ?? '',
    description: row.description ?? '',
    isFree: row.is_free ?? (!isAlertStatus(status) && status !== 'taken'),
    status,
    zone: row.zone ?? null,
    venue_name: row.venue_name ?? null,
    capacity: row.capacity ?? undefined,
    available_spots: row.available_spots ?? undefined,
    access_note: row.access_note ?? null,
    venue_pin: row.venue_pin ?? null,
    daily_offer: row.daily_offer ?? null,
    is_private_host: row.is_private_host ?? false,
    confirmations: confirmationsCount,
    confirmations_count: confirmationsCount,
    createdAt,
    updatedAt,
    updated_at: updatedAt,
  };
}

export function getSpotTtlMs(status: SpotStatus): number | null {
  if (status === 'free_now') return FREE_SPOT_TTL_MS;
  if (status === 'police') return POLICE_TTL_MS;
  if (status === 'roadworks') return ROADWORKS_TTL_MS;
  return null;
}

export function getSpotExpiresAtIso(spot: ParkingSpot): string | null {
  const ttlMs = getSpotTtlMs(spot.status);
  if (ttlMs === null) return null;
  const baseMs = new Date(spot.updated_at || spot.updatedAt || spot.createdAt).getTime();
  if (!Number.isFinite(baseMs)) return null;
  return new Date(baseMs + ttlMs).toISOString();
}

function isSpotCurrentlyVisible(spot: ParkingSpot, nowMs: number): boolean {
  // Traffic reports always auto-expire after 40 minutes (30–45 min target)
  if (isTrafficReport(spot)) {
    const updatedMs = new Date(spot.updated_at || spot.updatedAt || spot.createdAt).getTime();
    if (!Number.isFinite(updatedMs)) return true;
    return updatedMs + TRAFFIC_REPORT_TTL_MS > nowMs;
  }

  if (
    spot.status === 'always_free' ||
    spot.status === 'disabled_spot' ||
    spot.status === 'venue_parking' ||
    spot.status === 'private_parking' ||
    spot.status === 'do_not_park' ||
    spot.status === 'no_parking'
  ) {
    return true;
  }
  const updatedMs = new Date(spot.updated_at || spot.updatedAt || spot.createdAt).getTime();
  if (!Number.isFinite(updatedMs)) return true;

  const ttlMs = getSpotTtlMs(spot.status);
  if (ttlMs !== null) {
    return updatedMs + ttlMs > nowMs;
  }
  if (spot.status === 'taken') {
    return nowMs - updatedMs < TAKEN_FADE_MS;
  }
  return false;
}

function enforceLocalRateLimit(rateLimitErrorMsg: string): void {
  if (typeof window === 'undefined') return;
  let rateLimited = false;
  try {
    const now = Date.now();
    const raw = window.localStorage.getItem(RATE_LIMIT_KEY);
    const timestamps: number[] = raw ? (JSON.parse(raw) as number[]) : [];
    const recent = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (recent.length >= MAX_ACTIONS_PER_WINDOW) {
      rateLimited = true;
    } else {
      recent.push(now);
      window.localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(recent));
    }
  } catch {
    // Ignore storage errors
  }
  if (rateLimited) {
    throw new Error(rateLimitErrorMsg);
  }
}

export function getSpotCooldownRemainingMs(spotId: string, nowMs = Date.now()): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(COOLDOWN_KEY);
    const map: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const lastTs = map[spotId];
    if (!lastTs) return 0;
    const elapsed = nowMs - lastTs;
    return elapsed < CONFIRM_COOLDOWN_MS ? CONFIRM_COOLDOWN_MS - elapsed : 0;
  } catch {
    return 0;
  }
}

function checkSpotCooldown(
  spotId: string,
  formatCooldownError: (mins: number) => string
): void {
  const remainingMs = getSpotCooldownRemainingMs(spotId);
  if (remainingMs > 0) {
    const minsLeft = Math.max(1, Math.ceil(remainingMs / 60000));
    throw new Error(formatCooldownError(minsLeft));
  }
}

function recordSpotCooldown(spotId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    const raw = window.localStorage.getItem(COOLDOWN_KEY);
    const map: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const cleaned: Record<string, number> = {};
    for (const [id, ts] of Object.entries(map)) {
      if (now - ts < CONFIRM_COOLDOWN_MS) {
        cleaned[id] = ts;
      }
    }
    cleaned[spotId] = now;
    window.localStorage.setItem(COOLDOWN_KEY, JSON.stringify(cleaned));
  } catch {
    // Ignore storage quota issues
  }
}

function getDefaultTitleForStatus(
  status: CreateSpotPayload['status'],
  dict: TranslationDictionary
): string {
  if (status === 'free_now') return dict.pin.defaultHeading.freeNow;
  if (status === 'always_free') return dict.pin.defaultHeading.alwaysFree;
  if (status === 'disabled_spot') return dict.pin.defaultHeading.disabledSpot;
  if (status === 'venue_parking') return dict.pin.defaultHeading.venue;
  if (status === 'private_parking') return dict.pin.defaultHeading.private;
  return dict.statusLabels[status];
}

export function useParkingSpots() {
  const { t } = useLanguage();
  const tRef = useRef(t);
  tRef.current = t;

  const [rawSpots, setRawSpots] = useState<ParkingSpot[]>([]);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(supabaseConfigError);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);

  const rawSpotsRef = useRef<ParkingSpot[]>([]);
  rawSpotsRef.current = rawSpots;
  const knownSpotIdsRef = useRef<Set<string>>(new Set());
  const hasLoadedOnceRef = useRef(false);
  const ownCreatedSpotIdsRef = useRef<Set<string>>(new Set());
  const notifiedSpotIdsRef = useRef<Set<string>>(new Set());

  const maybeNotifyNewSpot = useCallback((spot: ParkingSpot) => {
    if (spot.status === 'taken') return;
    if (isTrafficReport(spot)) return;
    if (ownCreatedSpotIdsRef.current.has(spot.id)) return;
    if (notifiedSpotIdsRef.current.has(spot.id)) return;
    if (!getSpotNotificationsEnabledPreference()) return;

    notifiedSpotIdsRef.current.add(spot.id);
    const dict = tRef.current;
    const statusLabel = dict.statusLabels[spot.status];
    const body =
      spot.venue_name ||
      spot.title ||
      spot.description ||
      dict.notifications.spotBodyFallback;

    void showBrowserNotification({
      title: dict.notifications.spotTitle(statusLabel),
      body,
      tag: `spot-${spot.id}`,
      url: '/',
    });
  }, []);

  const upsertSpot = useCallback((incoming: ParkingSpot) => {
    setRawSpots((prev) => {
      const idx = prev.findIndex((s) => s.id === incoming.id);
      if (idx === -1) {
        return [incoming, ...prev];
      }
      const next = [...prev];
      next[idx] = incoming;
      return next;
    });
  }, []);

  const fetchSpots = useCallback(async () => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      setError(supabaseConfigError);
      setIsLoading(false);
      return;
    }

    try {
      const { data, error: queryError } = await client
        .from('parking_spots')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(500);

      if (queryError) {
        throw toFriendlyError(
          queryError,
          tRef.current.hooks.networkError,
          tRef.current.hooks.loadFailed
        );
      }

      const mapped = ((data ?? []) as SupabaseSpotRow[]).map((row) => mapRowToParkingSpot(row));
      if (!hasLoadedOnceRef.current) {
        hasLoadedOnceRef.current = true;
        for (const s of mapped) {
          knownSpotIdsRef.current.add(s.id);
        }
      } else {
        const recentCutoff = Date.now() - 3 * 60 * 1000;
        for (const s of mapped) {
          if (!knownSpotIdsRef.current.has(s.id)) {
            knownSpotIdsRef.current.add(s.id);
            const createdMs = new Date(s.createdAt).getTime();
            if (Number.isFinite(createdMs) && createdMs >= recentCutoff) {
              maybeNotifyNewSpot(s);
            }
          }
        }
      }
      setRawSpots(mapped);
      setError(null);
    } catch (err: unknown) {
      setError(
        getFriendlyErrorMessage(
          err,
          tRef.current.hooks.networkError,
          tRef.current.hooks.loadFailed
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [maybeNotifyNewSpot]);

  useEffect(() => {
    void fetchSpots();
  }, [fetchSpots]);

  // Direct Supabase Realtime (postgres_changes) + 30s polling sync
  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return;

    const channel = client
      .channel('parking_spots_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'parking_spots' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id?: string | number } | null)?.id;
            if (deletedId !== undefined && deletedId !== null) {
              const deletedKey = String(deletedId);
              knownSpotIdsRef.current.delete(deletedKey);
              setRawSpots((prev) => prev.filter((s) => s.id !== deletedKey));
            }
            return;
          }
          if (payload.new && typeof payload.new === 'object') {
            const mapped = mapRowToParkingSpot(payload.new as SupabaseSpotRow);
            const isNewInsert =
              payload.eventType === 'INSERT' && !knownSpotIdsRef.current.has(mapped.id);
            knownSpotIdsRef.current.add(mapped.id);
            upsertSpot(mapped);
            if (isNewInsert) {
              maybeNotifyNewSpot(mapped);
            }
          }
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === 'SUBSCRIBED');
      });

    const pollInterval = setInterval(() => {
      void fetchSpots();
    }, POLL_INTERVAL_MS);

    return () => {
      clearInterval(pollInterval);
      setIsRealtimeConnected(false);
      void client.removeChannel(channel).catch(() => {});
    };
  }, [fetchSpots, maybeNotifyNewSpot, upsertSpot]);

  // Expiration & relative timestamp ticker every 15s
  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const createSpot = useCallback(
    async (payload: CreateSpotPayload): Promise<ParkingSpot> => {
      const client = supabase;
      const dict = tRef.current;
      if (!isSupabaseConfigured || !client) {
        throw new Error(supabaseConfigError || dict.hooks.supabaseMissing);
      }

      const currentNow = Date.now();
      const payloadIsAlert = isAlertStatus(payload.status);
      const duplicate =
        payload.status === 'taken'
          ? undefined
          : rawSpotsRef.current.find(
              (spot) =>
                spot.status !== 'taken' &&
                isAlertStatus(spot.status) === payloadIsAlert &&
                (payloadIsAlert ? spot.status === payload.status : true) &&
                isSpotCurrentlyVisible(spot, currentNow) &&
                calculateDistanceMeters(
                  { lat: payload.lat, lng: payload.lng },
                  { lat: spot.lat, lng: spot.lng }
                ) < DUPLICATE_RADIUS_METERS
            );

      if (duplicate) {
        throw new Error(dict.hooks.duplicateError);
      }

      assertWithinSabacBounds(payload.lat, payload.lng, dict.antiAbuse.outOfBoundsError);
      checkActionCooldown('parking_report', dict.antiAbuse.cooldownError);
      enforceLocalRateLimit(dict.hooks.rateLimitError);

      const nowIso = new Date(currentNow).toISOString();
      const isVenue = payload.status === 'venue_parking';
      const isPrivate = payload.status === 'private_parking';
      const venueName = (payload.venue_name ?? payload.title ?? '').trim().slice(0, 80);
      const accessNote = (payload.access_note ?? payload.description ?? '').trim().slice(0, 240);
      const venuePin = (payload.venue_pin ?? '').trim().slice(0, 4) || null;
      const dailyOffer = (payload.daily_offer ?? '').trim().slice(0, 140) || null;
      const { capacity, available_spots } = isVenue
        ? clampVenueCounts(payload.capacity, payload.available_spots)
        : { capacity: undefined, available_spots: undefined };

      const title = isVenue
        ? venueName || getDefaultTitleForStatus('venue_parking', dict)
        : isPrivate
          ? (payload.title ?? '').trim().slice(0, 80)
          : (payload.title ?? '').trim().slice(0, 80) ||
            getDefaultTitleForStatus(payload.status, dict);
      const description =
        isVenue || isPrivate
          ? accessNote
          : (payload.description ?? '').trim().slice(0, 240);

      const coreInsertPayload = {
        lat: payload.lat,
        lng: payload.lng,
        title,
        description,
        is_free: isVenue
          ? (available_spots ?? 0) > 0
          : !payloadIsAlert && payload.status !== 'taken',
        status: payload.status,
        confirmations: 1,
        created_at: nowIso,
        updated_at: nowIso,
      };

      const fullInsertPayload = isVenue
        ? {
            ...coreInsertPayload,
            venue_name: venueName || title,
            capacity,
            available_spots,
            access_note: accessNote || null,
            venue_pin: venuePin,
            daily_offer: dailyOffer,
            confirmations_count: 1,
          }
        : isPrivate
          ? {
              ...coreInsertPayload,
              access_note: accessNote || null,
              venue_pin: venuePin,
              is_private_host: true,
              confirmations_count: 1,
            }
          : {
              ...coreInsertPayload,
              confirmations_count: 1,
            };

      try {
        let { data, error: insertError } = await client
          .from('parking_spots')
          .insert(fullInsertPayload)
          .select('*')
          .single();

        // Fallback cleanly if optional new columns do not yet exist in remote Supabase schema
        if (insertError && isMissingColumnError(insertError)) {
          const fallbackResult = await client
            .from('parking_spots')
            .insert(coreInsertPayload)
            .select('*')
            .single();
          data = fallbackResult.data;
          insertError = fallbackResult.error;
        }

        if (insertError || !data) {
          throw toFriendlyError(insertError, dict.hooks.networkError, dict.hooks.saveFailed);
        }

        const localMeta: VenueLocalMeta | undefined = isVenue
          ? {
              venue_name: venueName || title,
              capacity,
              available_spots,
              access_note: accessNote || null,
              venue_pin: venuePin,
              daily_offer: dailyOffer,
            }
          : isPrivate
            ? {
                access_note: accessNote || null,
                venue_pin: venuePin,
                is_private_host: true,
              }
            : undefined;

        if (localMeta) {
          writeVenueMeta(String((data as SupabaseSpotRow).id), localMeta);
        }

        const spot = mapRowToParkingSpot(data as SupabaseSpotRow, localMeta);
        recordActionCooldown('parking_report');
        ownCreatedSpotIdsRef.current.add(spot.id);
        knownSpotIdsRef.current.add(spot.id);
        upsertSpot(spot);
        setNowMs(Date.now());
        return spot;
      } catch (err: unknown) {
        throw toFriendlyError(err, dict.hooks.networkError, dict.hooks.saveFailed);
      }
    },
    [upsertSpot]
  );

  /**
   * Reports road traffic condition (free | slow | jam) using the existing parking_spots table.
   * Updates a nearby active traffic report (<120m) instead of inserting duplicate rows.
   */
  const reportTrafficSpot = useCallback(
    async (payload: {
      lat: number;
      lng: number;
      level: TrafficLevel;
      note?: string;
    }): Promise<ParkingSpot> => {
      const client = supabase;
      const dict = tRef.current;
      if (!isSupabaseConfigured || !client) {
        throw new Error(supabaseConfigError || dict.hooks.supabaseMissing);
      }

      assertWithinSabacBounds(payload.lat, payload.lng, dict.antiAbuse.outOfBoundsError);
      checkActionCooldown('parking_report', dict.antiAbuse.cooldownError);
      enforceLocalRateLimit(dict.hooks.rateLimitError);

      const currentNow = Date.now();
      const nowIso = new Date(currentNow).toISOString();
      const status = TRAFFIC_STATUS_BY_LEVEL[payload.level];
      const zone = TRAFFIC_ZONE_BY_LEVEL[payload.level];
      const cleanNote = (payload.note ?? '').trim().slice(0, 240);
      const title = buildTrafficTitle(payload.level, cleanNote);
      const isFree = payload.level === 'free';

      const nearby = rawSpotsRef.current.find(
        (spot) =>
          isTrafficReport(spot) &&
          isSpotCurrentlyVisible(spot, currentNow) &&
          calculateDistanceMeters(
            { lat: payload.lat, lng: payload.lng },
            { lat: spot.lat, lng: spot.lng }
          ) <= TRAFFIC_UPDATE_RADIUS_METERS
      );

      try {
        if (nearby) {
          const nextCount = Math.max(1, Number(nearby.confirmations_count ?? nearby.confirmations ?? 1)) + 1;
          let { data: updated, error: updateError } = await client
            .from('parking_spots')
            .update({
              lat: payload.lat,
              lng: payload.lng,
              status,
              is_free: isFree,
              zone,
              title,
              description: cleanNote || nearby.description || '',
              confirmations: nextCount,
              confirmations_count: nextCount,
              updated_at: nowIso,
            })
            .eq('id', nearby.id)
            .select('*')
            .single();

          if (updateError && isMissingColumnError(updateError)) {
            const fallbackResult = await client
              .from('parking_spots')
              .update({
                lat: payload.lat,
                lng: payload.lng,
                status,
                is_free: isFree,
                title,
                description: cleanNote || nearby.description || '',
                confirmations: nextCount,
                updated_at: nowIso,
              })
              .eq('id', nearby.id)
              .select('*')
              .single();
            updated = fallbackResult.data;
            updateError = fallbackResult.error;
          }

          if (updateError || !updated) {
            throw toFriendlyError(updateError, dict.hooks.networkError, dict.hooks.saveFailed);
          }

          const mapped = mapRowToParkingSpot(updated as SupabaseSpotRow);
          mapped.zone = mapped.zone || zone;
          recordActionCooldown('parking_report');
          ownCreatedSpotIdsRef.current.add(mapped.id);
          upsertSpot(mapped);
          setNowMs(Date.now());
          return mapped;
        }

        const corePayload = {
          lat: payload.lat,
          lng: payload.lng,
          title,
          description: cleanNote,
          is_free: isFree,
          status,
          confirmations: 1,
          created_at: nowIso,
          updated_at: nowIso,
        };

        let { data: inserted, error: insertError } = await client
          .from('parking_spots')
          .insert({
            ...corePayload,
            zone,
            confirmations_count: 1,
          })
          .select('*')
          .single();

        if (insertError && isMissingColumnError(insertError)) {
          const fallbackResult = await client
            .from('parking_spots')
            .insert(corePayload)
            .select('*')
            .single();
          inserted = fallbackResult.data;
          insertError = fallbackResult.error;
        }

        if (insertError || !inserted) {
          throw toFriendlyError(insertError, dict.hooks.networkError, dict.hooks.saveFailed);
        }

        const mapped = mapRowToParkingSpot(inserted as SupabaseSpotRow);
        mapped.zone = mapped.zone || zone;
        recordActionCooldown('parking_report');
        ownCreatedSpotIdsRef.current.add(mapped.id);
        knownSpotIdsRef.current.add(mapped.id);
        upsertSpot(mapped);
        setNowMs(Date.now());
        return mapped;
      } catch (err: unknown) {
        throw toFriendlyError(err, dict.hooks.networkError, dict.hooks.saveFailed);
      }
    },
    [upsertSpot]
  );

  const confirmSpot = useCallback(
    async (spotId: string): Promise<ParkingSpot> => {
      const client = supabase;
      const dict = tRef.current;
      if (!isSupabaseConfigured || !client) {
        throw new Error(supabaseConfigError || dict.hooks.supabaseMissing);
      }

      checkSpotCooldown(spotId, dict.hooks.cooldownError);
      checkActionCooldown('parking_report', dict.antiAbuse.cooldownError);
      enforceLocalRateLimit(dict.hooks.rateLimitError);

      try {
        const { data: existing, error: fetchError } = await client
          .from('parking_spots')
          .select('*')
          .eq('id', spotId)
          .single();

        if (fetchError || !existing) {
          throw toFriendlyError(fetchError, dict.hooks.networkError, dict.hooks.pinNotFound);
        }

        const existingRow = existing as SupabaseSpotRow;
        const existingStatus =
          existingRow.status && VALID_STATUSES.has(existingRow.status)
            ? (existingRow.status as SpotStatus)
            : 'free_now';
        const nextStatus: SpotStatus = existingStatus === 'taken' ? 'free_now' : existingStatus;
        const nowIso = new Date().toISOString();

        const currentLocal = rawSpotsRef.current.find((s) => s.id === spotId);
        const nextCount =
          Math.max(
            1,
            Number(
              existingRow.confirmations_count ??
                existingRow.confirmations ??
                currentLocal?.confirmations_count ??
                currentLocal?.confirmations ??
                1
            )
          ) + 1;

        const nextIsFree =
          nextStatus === 'venue_parking'
            ? (existingRow.available_spots ?? currentLocal?.available_spots ?? 1) > 0
            : nextStatus === 'private_parking'
              ? (existingRow.is_free ?? currentLocal?.isFree ?? true)
              : !isAlertStatus(nextStatus);

        let { data: updated, error: updateError } = await client
          .from('parking_spots')
          .update({
            is_free: nextIsFree,
            status: nextStatus,
            confirmations: nextCount,
            confirmations_count: nextCount,
            updated_at: nowIso,
          })
          .eq('id', spotId)
          .select('*')
          .single();

        if (updateError && isMissingColumnError(updateError)) {
          const fallbackResult = await client
            .from('parking_spots')
            .update({
              is_free: nextIsFree,
              status: nextStatus,
              confirmations: nextCount,
              updated_at: nowIso,
            })
            .eq('id', spotId)
            .select('*')
            .single();
          updated = fallbackResult.data;
          updateError = fallbackResult.error;
        }

        if (updateError || !updated) {
          throw toFriendlyError(updateError, dict.hooks.networkError, dict.hooks.confirmFailed);
        }

        recordSpotCooldown(spotId);
        recordActionCooldown('parking_report');
        const spot = mapRowToParkingSpot(updated as SupabaseSpotRow);
        spot.confirmations = nextCount;
        spot.confirmations_count = nextCount;
        upsertSpot(spot);
        setNowMs(Date.now());
        return spot;
      } catch (err: unknown) {
        throw toFriendlyError(err, dict.hooks.networkError, dict.hooks.confirmFailed);
      }
    },
    [upsertSpot]
  );

  const markTaken = useCallback(
    async (spotId: string): Promise<ParkingSpot> => {
      const client = supabase;
      const dict = tRef.current;
      if (!isSupabaseConfigured || !client) {
        throw new Error(supabaseConfigError || dict.hooks.supabaseMissing);
      }

      checkSpotCooldown(spotId, dict.hooks.cooldownError);
      checkActionCooldown('parking_report', dict.antiAbuse.cooldownError);
      enforceLocalRateLimit(dict.hooks.rateLimitError);

      const localSpot = rawSpotsRef.current.find((s) => s.id === spotId);
      const nowIso = new Date().toISOString();

      if (localSpot?.status === 'venue_parking') {
        const capacity = Math.max(1, Number(localSpot.capacity ?? 10));
        const currentAvail = Math.max(
          0,
          Math.min(capacity, Number(localSpot.available_spots ?? (localSpot.isFree ? capacity : 0)))
        );
        const nextAvailable = Math.max(0, currentAvail - 1);

        const venueMeta: VenueLocalMeta = {
          available_spots: nextAvailable,
        };

        try {
          let { data: updated, error: updateError } = await client
            .from('parking_spots')
            .update({
              available_spots: nextAvailable,
              is_free: nextAvailable > 0,
              updated_at: nowIso,
            })
            .eq('id', spotId)
            .select('*')
            .single();

          if (updateError && isMissingColumnError(updateError)) {
            const fallbackResult = await client
              .from('parking_spots')
              .update({
                is_free: nextAvailable > 0,
                updated_at: nowIso,
              })
              .eq('id', spotId)
              .select('*')
              .single();
            updated = fallbackResult.data;
            updateError = fallbackResult.error;
          }

          if (updateError || !updated) {
            throw toFriendlyError(
              updateError,
              dict.hooks.networkError,
              dict.hooks.venueTakenFailed
            );
          }

          recordSpotCooldown(spotId);
          writeVenueMeta(spotId, venueMeta);
          const spot = mapRowToParkingSpot(updated as SupabaseSpotRow, {
            ...(readVenueMetaMap()[spotId] ?? {}),
            available_spots: nextAvailable,
          });
          upsertSpot(spot);
          setNowMs(Date.now());
          return spot;
        } catch (err: unknown) {
          throw toFriendlyError(err, dict.hooks.networkError, dict.hooks.venueTakenFailed);
        }
      }

      try {
        const { data: updated, error: updateError } = await client
          .from('parking_spots')
          .update({
            is_free: false,
            status: 'taken',
            updated_at: nowIso,
          })
          .eq('id', spotId)
          .select('*')
          .single();

        if (updateError || !updated) {
          throw toFriendlyError(updateError, dict.hooks.networkError, dict.hooks.updateFailed);
        }

        recordSpotCooldown(spotId);
        recordActionCooldown('parking_report');
        const spot = mapRowToParkingSpot(updated as SupabaseSpotRow);
        upsertSpot(spot);
        setNowMs(Date.now());
        return spot;
      } catch (err: unknown) {
        throw toFriendlyError(err, dict.hooks.networkError, dict.hooks.updateFailed);
      }
    },
    [upsertSpot]
  );

  const updateVenueAvailability = useCallback(
    async (spotId: string, nextAvailable: number): Promise<ParkingSpot> => {
      const client = supabase;
      const dict = tRef.current;
      if (!isSupabaseConfigured || !client) {
        throw new Error(supabaseConfigError || dict.hooks.supabaseMissing);
      }

      const localSpot = rawSpotsRef.current.find((s) => s.id === spotId);
      const capacity = Math.max(1, Number(localSpot?.capacity ?? 10));
      const clampedAvailable = Math.max(0, Math.min(capacity, Math.round(nextAvailable)));
      const nowIso = new Date().toISOString();

      const venueMeta: VenueLocalMeta = {
        venue_name: localSpot?.venue_name ?? (localSpot?.title || null),
        capacity,
        available_spots: clampedAvailable,
        access_note: localSpot?.access_note ?? (localSpot?.description || null),
        venue_pin: localSpot?.venue_pin ?? null,
        daily_offer: localSpot?.daily_offer ?? null,
      };

      try {
        let { data: updated, error: updateError } = await client
          .from('parking_spots')
          .update({
            available_spots: clampedAvailable,
            capacity,
            is_free: clampedAvailable > 0,
            updated_at: nowIso,
          })
          .eq('id', spotId)
          .select('*')
          .single();

        // Graceful fallback if available_spots/capacity columns aren't added yet in Supabase
        if (updateError && isMissingColumnError(updateError)) {
          const fallbackResult = await client
            .from('parking_spots')
            .update({
              is_free: clampedAvailable > 0,
              updated_at: nowIso,
            })
            .eq('id', spotId)
            .select('*')
            .single();
          updated = fallbackResult.data;
          updateError = fallbackResult.error;
        }

        if (updateError || !updated) {
          throw toFriendlyError(updateError, dict.hooks.networkError, dict.hooks.venueCountFailed);
        }

        writeVenueMeta(spotId, venueMeta);
        const spot = mapRowToParkingSpot(updated as SupabaseSpotRow, venueMeta);
        upsertSpot(spot);
        setNowMs(Date.now());
        return spot;
      } catch (err: unknown) {
        throw toFriendlyError(err, dict.hooks.networkError, dict.hooks.venueCountFailed);
      }
    },
    [upsertSpot]
  );

  const updateVenueOffer = useCallback(
    async (spotId: string, nextOffer: string | null): Promise<ParkingSpot> => {
      const client = supabase;
      const dict = tRef.current;
      if (!isSupabaseConfigured || !client) {
        throw new Error(supabaseConfigError || dict.hooks.supabaseMissing);
      }

      const localSpot = rawSpotsRef.current.find((s) => s.id === spotId);
      const cleanOffer = (nextOffer ?? '').trim().slice(0, 140) || null;
      const nowIso = new Date().toISOString();

      const venueMeta: VenueLocalMeta = {
        venue_name: localSpot?.venue_name ?? (localSpot?.title || null),
        capacity: localSpot?.capacity ?? 10,
        available_spots: localSpot?.available_spots ?? 0,
        access_note: localSpot?.access_note ?? (localSpot?.description || null),
        venue_pin: localSpot?.venue_pin ?? null,
        daily_offer: cleanOffer,
      };

      try {
        let { data: updated, error: updateError } = await client
          .from('parking_spots')
          .update({
            daily_offer: cleanOffer,
            updated_at: nowIso,
          })
          .eq('id', spotId)
          .select('*')
          .single();

        if (updateError && isMissingColumnError(updateError)) {
          const fallbackResult = await client
            .from('parking_spots')
            .update({
              updated_at: nowIso,
            })
            .eq('id', spotId)
            .select('*')
            .single();
          updated = fallbackResult.data;
          updateError = fallbackResult.error;
        }

        if (updateError || !updated) {
          throw toFriendlyError(updateError, dict.hooks.networkError, dict.hooks.offerFailed);
        }

        writeVenueMeta(spotId, venueMeta);
        const spot = mapRowToParkingSpot(updated as SupabaseSpotRow, venueMeta);
        upsertSpot(spot);
        setNowMs(Date.now());
        return spot;
      } catch (err: unknown) {
        throw toFriendlyError(err, dict.hooks.networkError, dict.hooks.offerFailed);
      }
    },
    [upsertSpot]
  );

  const togglePrivateAvailability = useCallback(
    async (spotId: string, nextFree: boolean): Promise<ParkingSpot> => {
      const client = supabase;
      const dict = tRef.current;
      if (!isSupabaseConfigured || !client) {
        throw new Error(supabaseConfigError || dict.hooks.supabaseMissing);
      }

      const nowIso = new Date().toISOString();
      try {
        const { data: updated, error: updateError } = await client
          .from('parking_spots')
          .update({
            is_free: nextFree,
            status: 'private_parking',
            updated_at: nowIso,
          })
          .eq('id', spotId)
          .select('*')
          .single();

        if (updateError || !updated) {
          throw toFriendlyError(
            updateError,
            dict.hooks.networkError,
            dict.hooks.privateToggleFailed
          );
        }

        const spot = mapRowToParkingSpot(updated as SupabaseSpotRow);
        upsertSpot(spot);
        setNowMs(Date.now());
        return spot;
      } catch (err: unknown) {
        throw toFriendlyError(err, dict.hooks.networkError, dict.hooks.privateToggleFailed);
      }
    },
    [upsertSpot]
  );

  const deleteSpot = useCallback(async (spotId: string): Promise<void> => {
    const client = supabase;
    const dict = tRef.current;
    if (!isSupabaseConfigured || !client) {
      throw new Error(supabaseConfigError || dict.hooks.supabaseMissing);
    }

    try {
      const { error: deleteError } = await client
        .from('parking_spots')
        .delete()
        .eq('id', spotId);

      if (deleteError) {
        throw toFriendlyError(deleteError, dict.hooks.networkError, dict.hooks.deleteFailed);
      }

      lockVenuePin(spotId);
      removeVenueMeta(spotId);
      setRawSpots((prev) => prev.filter((s) => s.id !== spotId));
      setNowMs(Date.now());
    } catch (err: unknown) {
      throw toFriendlyError(err, dict.hooks.networkError, dict.hooks.deleteFailed);
    }
  }, []);

  const adminUpdateSpot = useCallback(
    async (
      spotId: string,
      updates: Partial<{
        title: string;
        description: string | null;
        status: SpotStatus;
        is_free: boolean;
        venue_name: string | null;
        capacity: number;
        available_spots: number;
        access_note: string | null;
        daily_offer: string | null;
      }>
    ): Promise<ParkingSpot> => {
      const client = supabase;
      const dict = tRef.current;
      if (!isSupabaseConfigured || !client) {
        throw new Error(supabaseConfigError || dict.hooks.supabaseMissing);
      }

      const payload: Record<string, unknown> = {
        ...updates,
        updated_at: new Date().toISOString(),
      };

      const runUpdate = async (body: Record<string, unknown>) =>
        client.from('parking_spots').update(body).eq('id', spotId).select('*').single();

      try {
        let { data: updated, error: updateError } = await runUpdate(payload);

        if (updateError && isMissingColumnError(updateError)) {
          const corePayload: Record<string, unknown> = {
            updated_at: payload.updated_at,
          };
          if (updates.title !== undefined) corePayload.title = updates.title;
          if (updates.description !== undefined) corePayload.description = updates.description;
          if (updates.status !== undefined) corePayload.status = updates.status;
          if (updates.is_free !== undefined) corePayload.is_free = updates.is_free;
          const retry = await runUpdate(corePayload);
          updated = retry.data;
          updateError = retry.error;
        }

        if (updateError || !updated) {
          throw toFriendlyError(
            updateError,
            dict.hooks.networkError,
            dict.map.errors.adminUpdateFailed
          );
        }

        writeVenueMeta(spotId, {
          ...(updates.venue_name !== undefined ? { venue_name: updates.venue_name } : {}),
          ...(updates.capacity !== undefined ? { capacity: updates.capacity } : {}),
          ...(updates.available_spots !== undefined
            ? { available_spots: updates.available_spots }
            : {}),
          ...(updates.access_note !== undefined ? { access_note: updates.access_note } : {}),
          ...(updates.daily_offer !== undefined ? { daily_offer: updates.daily_offer } : {}),
        });

        const spot = mapRowToParkingSpot(updated as SupabaseSpotRow);
        upsertSpot(spot);
        setNowMs(Date.now());
        return spot;
      } catch (err: unknown) {
        throw toFriendlyError(err, dict.hooks.networkError, dict.map.errors.adminUpdateFailed);
      }
    },
    [upsertSpot]
  );

  const adminDeleteSpot = useCallback(async (spotId: string): Promise<boolean> => {
    const client = supabase;
    const dict = tRef.current;
    if (!isSupabaseConfigured || !client) {
      throw new Error(supabaseConfigError || dict.hooks.supabaseMissing);
    }

    try {
      const { error: deleteError } = await client
        .from('parking_spots')
        .delete()
        .eq('id', spotId);

      if (deleteError) {
        throw toFriendlyError(deleteError, dict.hooks.networkError, dict.map.errors.adminDeleteFailed);
      }

      lockVenuePin(spotId);
      removeVenueMeta(spotId);
      setRawSpots((prev) => prev.filter((s) => s.id !== spotId));
      setNowMs(Date.now());
      return true;
    } catch (err: unknown) {
      throw toFriendlyError(err, dict.hooks.networkError, dict.map.errors.adminDeleteFailed);
    }
  }, []);

  const spots = useMemo(
    () => rawSpots.filter((s) => isSpotCurrentlyVisible(s, nowMs)),
    [rawSpots, nowMs]
  );

  return {
    spots,
    nowMs,
    isLoading,
    error,
    isRealtimeConnected,
    refresh: fetchSpots,
    createSpot,
    reportTrafficSpot,
    confirmSpot,
    markTaken,
    updateVenueAvailability,
    updateVenueOffer,
    togglePrivateAvailability,
    deleteSpot,
    adminUpdateSpot,
    adminDeleteSpot,
  };
}
