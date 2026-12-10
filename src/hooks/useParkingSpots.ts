import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase, supabaseConfigError } from '../lib/supabase';
import type { CreateSpotPayload, ParkingSpot, SpotStatus } from '../types/parking';
import { calculateDistanceMeters } from '../utils/session';

const TAKEN_FADE_MS = 5 * 60 * 1000;
const FREE_SPOT_TTL_MS = 45 * 60 * 1000;
const DUPLICATE_RADIUS_METERS = 15;
const CONFIRM_COOLDOWN_MS = 2 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_ACTIONS_PER_WINDOW = 10;
const POLL_INTERVAL_MS = 30000;

const RATE_LIMIT_KEY = 'curbfree_recent_actions';
const COOLDOWN_KEY = 'curbfree_spot_cooldowns';

const SPOT_SELECT_COLUMNS =
  'id, lat, lng, title, description, is_free, status, confirmations, created_at, updated_at';

interface SupabaseSpotRow {
  id: string | number;
  lat: number;
  lng: number;
  title: string | null;
  description: string | null;
  is_free: boolean | null;
  status: string | null;
  confirmations: number | null;
  created_at: string;
  updated_at: string | null;
}

function normalizeStatus(row: SupabaseSpotRow): SpotStatus {
  if (row.status === 'always_free') return 'always_free';
  if (row.status === 'taken' || row.is_free === false) return 'taken';
  return 'free_now';
}

function mapRowToParkingSpot(row: SupabaseSpotRow): ParkingSpot {
  const status = normalizeStatus(row);
  const createdAt = row.created_at || new Date().toISOString();
  const updatedAt = row.updated_at || createdAt;
  return {
    id: String(row.id),
    lat: Number(row.lat),
    lng: Number(row.lng),
    title: row.title ?? '',
    description: row.description ?? '',
    isFree: row.is_free ?? status !== 'taken',
    status,
    confirmations: Math.max(1, Number(row.confirmations ?? 1)),
    createdAt,
    updatedAt,
  };
}

export function getSpotExpiresAtIso(spot: ParkingSpot): string | null {
  if (spot.status !== 'free_now') return null;
  const baseMs = new Date(spot.updatedAt || spot.createdAt).getTime();
  if (!Number.isFinite(baseMs)) return null;
  return new Date(baseMs + FREE_SPOT_TTL_MS).toISOString();
}

function isSpotCurrentlyVisible(spot: ParkingSpot, nowMs: number): boolean {
  if (spot.status === 'always_free') return true;
  const updatedMs = new Date(spot.updatedAt || spot.createdAt).getTime();
  if (!Number.isFinite(updatedMs)) return true;

  if (spot.status === 'free_now') {
    return updatedMs + FREE_SPOT_TTL_MS > nowMs;
  }
  if (spot.status === 'taken') {
    return nowMs - updatedMs < TAKEN_FADE_MS;
  }
  return false;
}

function enforceLocalRateLimit(): void {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    const raw = window.localStorage.getItem(RATE_LIMIT_KEY);
    const timestamps: number[] = raw ? (JSON.parse(raw) as number[]) : [];
    const recent = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (recent.length >= MAX_ACTIONS_PER_WINDOW) {
      throw new Error('Slow down a bit — too many updates in the last 10 minutes.');
    }
    recent.push(now);
    window.localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(recent));
  } catch (err) {
    if (err instanceof Error && err.message.includes('Slow down')) {
      throw err;
    }
  }
}

function checkSpotCooldown(spotId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    const raw = window.localStorage.getItem(COOLDOWN_KEY);
    const map: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const lastTs = map[spotId];
    if (lastTs && now - lastTs < CONFIRM_COOLDOWN_MS) {
      throw new Error('You already confirmed this spot recently. Try again in a couple of minutes.');
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('already confirmed')) {
      throw err;
    }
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

export function useParkingSpots() {
  const [rawSpots, setRawSpots] = useState<ParkingSpot[]>([]);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(supabaseConfigError);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);

  const rawSpotsRef = useRef<ParkingSpot[]>([]);
  rawSpotsRef.current = rawSpots;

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
        .select(SPOT_SELECT_COLUMNS)
        .order('updated_at', { ascending: false })
        .limit(500);

      if (queryError) {
        throw new Error(queryError.message || 'Failed to load parking spots from Supabase.');
      }

      const mapped = ((data ?? []) as SupabaseSpotRow[]).map(mapRowToParkingSpot);
      setRawSpots(mapped);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reach Supabase.');
    } finally {
      setIsLoading(false);
    }
  }, []);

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
              setRawSpots((prev) => prev.filter((s) => s.id !== deletedKey));
            }
            return;
          }
          if (payload.new && typeof payload.new === 'object') {
            upsertSpot(mapRowToParkingSpot(payload.new as SupabaseSpotRow));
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
      void client.removeChannel(channel);
    };
  }, [fetchSpots, upsertSpot]);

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
      if (!isSupabaseConfigured || !client) {
        throw new Error(supabaseConfigError || 'Supabase is not configured.');
      }

      const currentNow = Date.now();
      const duplicate = rawSpotsRef.current.find(
        (spot) =>
          spot.status !== 'taken' &&
          isSpotCurrentlyVisible(spot, currentNow) &&
          calculateDistanceMeters(
            { lat: payload.lat, lng: payload.lng },
            { lat: spot.lat, lng: spot.lng }
          ) < DUPLICATE_RADIUS_METERS
      );

      if (duplicate) {
        throw new Error(
          'An active parking pin already exists within 15m. Tap it to confirm instead.'
        );
      }

      enforceLocalRateLimit();

      const nowIso = new Date(currentNow).toISOString();
      const title =
        (payload.title ?? '').trim().slice(0, 80) ||
        (payload.status === 'always_free' ? 'Always Free Zone' : 'Free Street Spot');
      const description = (payload.description ?? '').trim().slice(0, 240);

      const { data, error: insertError } = await client
        .from('parking_spots')
        .insert({
          lat: payload.lat,
          lng: payload.lng,
          title,
          description,
          is_free: true,
          status: payload.status,
          confirmations: 1,
          created_at: nowIso,
          updated_at: nowIso,
        })
        .select(SPOT_SELECT_COLUMNS)
        .single();

      if (insertError || !data) {
        throw new Error(insertError?.message || 'Could not save parking spot.');
      }

      const spot = mapRowToParkingSpot(data as SupabaseSpotRow);
      upsertSpot(spot);
      setNowMs(Date.now());
      return spot;
    },
    [upsertSpot]
  );

  const confirmSpot = useCallback(
    async (spotId: string): Promise<ParkingSpot> => {
      const client = supabase;
      if (!isSupabaseConfigured || !client) {
        throw new Error(supabaseConfigError || 'Supabase is not configured.');
      }

      checkSpotCooldown(spotId);
      enforceLocalRateLimit();

      const { data: existing, error: fetchError } = await client
        .from('parking_spots')
        .select('id, status, confirmations')
        .eq('id', spotId)
        .single();

      if (fetchError || !existing) {
        throw new Error(fetchError?.message || 'Parking spot not found.');
      }

      const nextStatus: SpotStatus =
        existing.status === 'always_free' ? 'always_free' : 'free_now';
      const nowIso = new Date().toISOString();

      const { data: updated, error: updateError } = await client
        .from('parking_spots')
        .update({
          is_free: true,
          status: nextStatus,
          confirmations: Math.max(1, Number(existing.confirmations ?? 1)) + 1,
          updated_at: nowIso,
        })
        .eq('id', spotId)
        .select(SPOT_SELECT_COLUMNS)
        .single();

      if (updateError || !updated) {
        throw new Error(updateError?.message || 'Could not confirm spot.');
      }

      recordSpotCooldown(spotId);
      const spot = mapRowToParkingSpot(updated as SupabaseSpotRow);
      upsertSpot(spot);
      setNowMs(Date.now());
      return spot;
    },
    [upsertSpot]
  );

  const markTaken = useCallback(
    async (spotId: string): Promise<ParkingSpot> => {
      const client = supabase;
      if (!isSupabaseConfigured || !client) {
        throw new Error(supabaseConfigError || 'Supabase is not configured.');
      }

      enforceLocalRateLimit();

      const nowIso = new Date().toISOString();
      const { data: updated, error: updateError } = await client
        .from('parking_spots')
        .update({
          is_free: false,
          status: 'taken',
          updated_at: nowIso,
        })
        .eq('id', spotId)
        .select(SPOT_SELECT_COLUMNS)
        .single();

      if (updateError || !updated) {
        throw new Error(updateError?.message || 'Could not mark spot as taken.');
      }

      const spot = mapRowToParkingSpot(updated as SupabaseSpotRow);
      upsertSpot(spot);
      setNowMs(Date.now());
      return spot;
    },
    [upsertSpot]
  );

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
    confirmSpot,
    markTaken,
  };
}
