import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  BUS_BROADCAST_INTERVAL_MS,
  BUS_EVENT_LOCATION,
  BUS_EVENT_STOP,
  BUS_REALTIME_CHANNEL,
  BUS_STALE_TIMEOUT_MS,
  computeHeadingDegrees,
  isValidLiveBusPacket,
  type BusDirection,
  type BusOperator,
  type BusRoute,
  type LiveBusPacket,
} from '../data/busRoutes';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  BUS_TRACKING_TOGGLE_EVENT,
  fetchBusTrackingDisabled,
  isWithinSabacBounds,
} from '../utils/antiAbuse';

export type BusConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

export type BusGeoErrorCode =
  | 'unavailable'
  | 'denied'
  | 'timeout'
  | 'out_of_bounds'
  | 'unknown'
  | null;

export interface StartBusBroadcastArgs {
  operator: BusOperator;
  route: BusRoute;
  direction: BusDirection;
  pin?: string;
}

interface ActiveShiftConfig {
  busId: string;
  operator: BusOperator;
  route: BusRoute;
  direction: BusDirection;
  pin: string;
}

interface BusLocationRow {
  bus_id: string;
  operator: string;
  line_id: string;
  line_code: string;
  line_name: string;
  direction: string;
  lat: number;
  lng: number;
  heading: number | null;
  is_active: boolean;
  updated_at: string;
}

type FullLiveBusPacket = LiveBusPacket & {
  busId: string;
  operator: string;
  lineId: string;
  routeId: string;
  lineCode: string;
  lineName: string;
  direction: BusDirection | 'outbound';
  heading: number;
  updatedAt: number;
  timestamp: number;
};

type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
};

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
};

const BUS_DB_TABLE = 'bus_locations';
const BUS_DB_RPC = 'upsert_bus_location';
const BUS_DB_POLL_INTERVAL_MS = 10_000;
const BUS_DB_WRITE_INTERVAL_MS = 8_000;

function createBusShiftId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `bus-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `bus-${Math.random().toString(36).slice(2, 10)}`;
}

function getPacketUpdatedAtMs(packet: LiveBusPacket): number {
  const full = packet as Partial<FullLiveBusPacket>;
  if (typeof full.updatedAt === 'number' && Number.isFinite(full.updatedAt)) {
    return full.updatedAt;
  }
  if (typeof full.timestamp === 'number' && Number.isFinite(full.timestamp)) {
    return full.timestamp;
  }
  return 0;
}

function normalizeBroadcastPacket(raw: unknown): FullLiveBusPacket | null {
  if (!isValidLiveBusPacket(raw)) return null;
  const p = raw as unknown as Record<string, unknown>;
  const busId = typeof p.busId === 'string' && p.busId.trim().length > 0 ? p.busId.trim() : null;
  if (!busId) return null;

  const updatedAtRaw =
    typeof p.updatedAt === 'number' && Number.isFinite(p.updatedAt)
      ? p.updatedAt
      : typeof p.timestamp === 'number' && Number.isFinite(p.timestamp)
        ? p.timestamp
        : Date.now();

  const lineId =
    typeof p.lineId === 'string' && p.lineId.trim().length > 0
      ? p.lineId.trim()
      : typeof p.routeId === 'string' && p.routeId.trim().length > 0
        ? p.routeId.trim()
        : '';
  const lineCode = typeof p.lineCode === 'string' ? p.lineCode.trim() : '';
  const lineName = typeof p.lineName === 'string' ? p.lineName.trim() : lineCode;
  const operator = typeof p.operator === 'string' ? p.operator : 'Duga';
  const directionRaw = typeof p.direction === 'string' ? p.direction : 'departure';
  const direction: BusDirection | 'outbound' =
    directionRaw === 'return' ? 'return' : directionRaw === 'outbound' ? 'outbound' : 'departure';
  const heading =
    typeof p.heading === 'number' && Number.isFinite(p.heading) ? Math.round(p.heading) : 0;

  return {
    busId,
    operator,
    lineId,
    routeId: lineId,
    lineCode,
    lineName,
    direction,
    lat: p.lat as number,
    lng: p.lng as number,
    heading,
    updatedAt: updatedAtRaw,
    timestamp: updatedAtRaw,
  };
}

function rowToLiveBusPacket(row: BusLocationRow): FullLiveBusPacket | null {
  if (!row || !row.bus_id || !row.is_active) return null;
  if (!Number.isFinite(row.lat) || !Number.isFinite(row.lng)) return null;
  if (!isWithinSabacBounds(row.lat, row.lng)) return null;

  const updatedMs = Date.parse(row.updated_at);
  if (!Number.isFinite(updatedMs)) return null;

  const direction: BusDirection | 'outbound' =
    row.direction === 'return' ? 'return' : row.direction === 'outbound' ? 'outbound' : 'departure';

  return {
    busId: row.bus_id,
    operator: row.operator || 'Duga',
    lineId: row.line_id,
    routeId: row.line_id,
    lineCode: row.line_code,
    lineName: row.line_name || row.line_code,
    direction,
    lat: row.lat,
    lng: row.lng,
    heading: typeof row.heading === 'number' && Number.isFinite(row.heading) ? Math.round(row.heading) : 0,
    updatedAt: updatedMs,
    timestamp: updatedMs,
  };
}

function isMissingRelationOrRpc(error: { code?: string; message?: string } | null | undefined, name: string): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === '42883' ||
    code === 'PGRST202' ||
    msg.includes(name.toLowerCase())
  );
}

function pruneStaleBuses(
  map: Map<string, FullLiveBusPacket>,
  nowMs: number
): Map<string, FullLiveBusPacket> {
  let changed = false;
  const next = new Map<string, FullLiveBusPacket>();
  map.forEach((packet, id) => {
    if (nowMs - packet.updatedAt <= BUS_STALE_TIMEOUT_MS) {
      next.set(id, packet);
    } else {
      changed = true;
    }
  });
  return changed ? next : map;
}

export function useLiveBuses() {
  const [busMap, setBusMap] = useState<Map<string, FullLiveBusPacket>>(() => new Map());
  const [connectionStatus, setConnectionStatus] = useState<BusConnectionStatus>(
    isSupabaseConfigured ? 'connecting' : 'idle'
  );
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [driverBusId, setDriverBusId] = useState<string | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [lastBroadcastAt, setLastBroadcastAt] = useState<number | null>(null);
  const [lastDriverCoords, setLastDriverCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [geoError, setGeoError] = useState<BusGeoErrorCode>(null);
  const [busNowMs, setBusNowMs] = useState<number>(() => Date.now());
  const [isTrackingDisabled, setIsTrackingDisabled] = useState<boolean>(false);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const shiftRef = useRef<ActiveShiftConfig | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const intervalIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const lastPositionRef = useRef<{
    lat: number;
    lng: number;
    heading: number;
  } | null>(null);
  const lastSentMsRef = useRef<number>(0);
  const lastDbWriteMsRef = useRef<number>(0);
  const dbBusIdsRef = useRef<Set<string>>(new Set());
  const dbTableMissingRef = useRef<boolean>(false);
  const dbRpcMissingRef = useRef<boolean>(false);

  const upsertBusLocal = useCallback((packet: FullLiveBusPacket) => {
    setBusMap((prev) => {
      const existing = prev.get(packet.busId);
      if (existing && getPacketUpdatedAtMs(existing) > packet.updatedAt) {
        return prev;
      }
      const next = new Map(prev);
      next.set(packet.busId, packet);
      return next;
    });
  }, []);

  const removeBusLocal = useCallback((busId: string) => {
    setBusMap((prev) => {
      if (!prev.has(busId)) return prev;
      const next = new Map(prev);
      next.delete(busId);
      return next;
    });
  }, []);

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {
        // Ignore release errors if already released by OS
      }
    }
    setWakeLockActive(false);
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as NavigatorWithWakeLock;
    if (!nav.wakeLock) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    if (wakeLockRef.current && !wakeLockRef.current.released) return;

    try {
      const sentinel = await nav.wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
      sentinel.addEventListener?.('release', () => {
        if (wakeLockRef.current === sentinel) {
          wakeLockRef.current = null;
          setWakeLockActive(false);
        }
      });
    } catch {
      setWakeLockActive(false);
    }
  }, []);

  const persistBusLocationToDb = useCallback(
    async (
      shift: ActiveShiftConfig,
      pos: { lat: number; lng: number; heading: number } | null,
      isActive: boolean
    ) => {
      const client = supabase;
      if (!isSupabaseConfigured || !client || dbRpcMissingRef.current) return;
      if (!shift.pin) return;

      try {
        const { data, error } = await client.rpc(BUS_DB_RPC, {
          p_driver_pin: shift.pin,
          p_bus_id: shift.busId,
          p_operator: shift.operator,
          p_line_id: shift.route.id,
          p_line_code: shift.route.lineCode,
          p_line_name: shift.route.name,
          p_direction: shift.direction,
          p_lat: pos?.lat ?? null,
          p_lng: pos?.lng ?? null,
          p_heading: pos?.heading ?? 0,
          p_is_active: isActive,
        });

        if (error) {
          if (isMissingRelationOrRpc(error, BUS_DB_RPC)) {
            dbRpcMissingRef.current = true;
          }
          console.error('[bus_locations] upsert_bus_location failed:', error.message);
          return;
        }

        if (data === true) {
          if (isActive) {
            dbBusIdsRef.current.add(shift.busId);
          } else {
            dbBusIdsRef.current.delete(shift.busId);
          }
        }
      } catch (err) {
        console.error('[bus_locations] Unexpected error persisting bus location:', err);
      }
    },
    []
  );

  const fetchLiveBusesFromDb = useCallback(async () => {
    const client = supabase;
    if (!isSupabaseConfigured || !client || dbTableMissingRef.current) return;

    const cutoffIso = new Date(Date.now() - BUS_STALE_TIMEOUT_MS).toISOString();

    try {
      const { data, error } = await client
        .from(BUS_DB_TABLE)
        .select(
          'bus_id, operator, line_id, line_code, line_name, direction, lat, lng, heading, is_active, updated_at'
        )
        .eq('is_active', true)
        .gt('updated_at', cutoffIso);

      if (error) {
        if (isMissingRelationOrRpc(error, BUS_DB_TABLE)) {
          dbTableMissingRef.current = true;
          return;
        }
        console.error('[bus_locations] Failed to fetch active buses:', error.message);
        return;
      }

      const now = Date.now();
      const rows = Array.isArray(data) ? (data as BusLocationRow[]) : [];
      const activeDbPackets = new Map<string, FullLiveBusPacket>();

      for (const row of rows) {
        const packet = rowToLiveBusPacket(row);
        if (packet && now - packet.updatedAt <= BUS_STALE_TIMEOUT_MS) {
          activeDbPackets.set(packet.busId, packet);
        }
      }

      const prevDbIds = dbBusIdsRef.current;
      const ownBusId = shiftRef.current?.busId ?? null;

      setBusMap((prev) => {
        let changed = false;
        const next = new Map(prev);

        // Remove previously DB-backed buses that are no longer active
        prevDbIds.forEach((id) => {
          if (!activeDbPackets.has(id) && id !== ownBusId && next.has(id)) {
            next.delete(id);
            changed = true;
          }
        });

        // Upsert current active DB rows when newer or missing
        activeDbPackets.forEach((packet, id) => {
          const existing = next.get(id);
          if (!existing || packet.updatedAt >= existing.updatedAt) {
            if (
              !existing ||
              existing.lat !== packet.lat ||
              existing.lng !== packet.lng ||
              existing.updatedAt !== packet.updatedAt ||
              existing.direction !== packet.direction
            ) {
              next.set(id, packet);
              changed = true;
            }
          }
        });

        return changed ? next : prev;
      });

      dbBusIdsRef.current = new Set(activeDbPackets.keys());
      setBusNowMs(now);
    } catch (err) {
      console.error('[bus_locations] Unexpected error fetching active buses:', err);
    }
  }, []);

  const broadcastCurrentPosition = useCallback(
    (force = false, forceDb = false) => {
      const shift = shiftRef.current;
      const pos = lastPositionRef.current;
      if (!shift || !pos) return;

      const now = Date.now();
      if (!force && now - lastSentMsRef.current < BUS_BROADCAST_INTERVAL_MS - 1000) {
        return;
      }

      lastSentMsRef.current = now;
      const packet: FullLiveBusPacket = {
        busId: shift.busId,
        operator: shift.operator,
        lineId: shift.route.id,
        routeId: shift.route.id,
        lineCode: shift.route.lineCode,
        lineName: shift.route.name,
        direction: shift.direction,
        lat: pos.lat,
        lng: pos.lng,
        heading: pos.heading,
        updatedAt: now,
        timestamp: now,
      };

      upsertBusLocal(packet);
      setLastBroadcastAt(now);
      setLastDriverCoords({ lat: pos.lat, lng: pos.lng });

      // 1. Fast ephemeral broadcast for low-latency updates
      const ch = channelRef.current;
      if (ch) {
        void ch.send({
          type: 'broadcast',
          event: BUS_EVENT_LOCATION,
          payload: packet,
        });
      }

      // 2. Persist latest position to Supabase `public.bus_locations` for cross-window/device visibility
      if (forceDb || now - lastDbWriteMsRef.current >= BUS_DB_WRITE_INTERVAL_MS) {
        lastDbWriteMsRef.current = now;
        void persistBusLocationToDb(shift, pos, true);
      }
    },
    [persistBusLocationToDb, upsertBusLocal]
  );

  // Initial fetch + 10-second auto-refresh from Supabase `public.bus_locations` and global `app_meta` toggle
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    let cancelled = false;
    const syncGlobalDisabledFlag = async () => {
      const disabled = await fetchBusTrackingDisabled();
      if (cancelled) return;
      setIsTrackingDisabled(disabled);
    };

    void fetchLiveBusesFromDb();
    void syncGlobalDisabledFlag();

    const pollTimer = window.setInterval(() => {
      void fetchLiveBusesFromDb();
      void syncGlobalDisabledFlag();
    }, BUS_DB_POLL_INTERVAL_MS);

    const handleVisibilityRefresh = () => {
      if (document.visibilityState === 'visible') {
        void fetchLiveBusesFromDb();
        void syncGlobalDisabledFlag();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityRefresh);

    return () => {
      cancelled = true;
      window.clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', handleVisibilityRefresh);
    };
  }, [fetchLiveBusesFromDb]);

  // Subscribe to Supabase Realtime Broadcast channel `bus-live`
  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      setConnectionStatus('idle');
      return;
    }

    setConnectionStatus('connecting');
    const channel = client.channel(BUS_REALTIME_CHANNEL, {
      config: {
        broadcast: {
          self: false,
          ack: false,
        },
      },
    });

    channel
      .on('broadcast', { event: BUS_EVENT_LOCATION }, (msg) => {
        const packet = normalizeBroadcastPacket(msg?.payload);
        if (!packet) return;
        if (Date.now() - packet.updatedAt > BUS_STALE_TIMEOUT_MS) return;
        upsertBusLocal(packet);
      })
      .on('broadcast', { event: BUS_EVENT_STOP }, (msg) => {
        const busId = (msg?.payload as { busId?: unknown } | undefined)?.busId;
        if (typeof busId === 'string' && busId.trim().length > 0) {
          dbBusIdsRef.current.delete(busId);
          removeBusLocal(busId);
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setConnectionStatus('connected');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionStatus('error');
        } else if (status === 'CLOSED') {
          setConnectionStatus('idle');
        }
      });

    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      void client.removeChannel(channel);
    };
  }, [removeBusLocal, upsertBusLocal]);

  // Subscribe to Supabase Realtime postgres_changes on `public.bus_locations` (isolated from broadcast channel)
  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return;

    const dbChannel = client
      .channel('bus-locations-db')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: BUS_DB_TABLE },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { bus_id?: unknown } | null)?.bus_id;
            if (typeof oldId === 'string' && oldId) {
              dbBusIdsRef.current.delete(oldId);
              removeBusLocal(oldId);
            }
            return;
          }

          const row = payload.new as BusLocationRow | null;
          if (!row || !row.bus_id) return;

          if (!row.is_active) {
            dbBusIdsRef.current.delete(row.bus_id);
            removeBusLocal(row.bus_id);
            return;
          }

          const packet = rowToLiveBusPacket(row);
          if (packet && Date.now() - packet.updatedAt <= BUS_STALE_TIMEOUT_MS) {
            dbBusIdsRef.current.add(packet.busId);
            upsertBusLocal(packet);
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(dbChannel);
    };
  }, [removeBusLocal, upsertBusLocal]);

  // Periodically prune stale buses (> 3 min) and tick freshness clock when buses exist
  useEffect(() => {
    if (busMap.size === 0) return;

    const timer = window.setInterval(() => {
      const now = Date.now();
      setBusNowMs(now);
      setBusMap((prev) => pruneStaleBuses(prev, now));
    }, 5000);

    return () => window.clearInterval(timer);
  }, [busMap.size]);

  const stopBroadcast = useCallback(() => {
    const shift = shiftRef.current;
    shiftRef.current = null;

    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    if (intervalIdRef.current !== null) {
      window.clearInterval(intervalIdRef.current);
      intervalIdRef.current = null;
    }

    void releaseWakeLock();

    if (shift) {
      removeBusLocal(shift.busId);
      dbBusIdsRef.current.delete(shift.busId);
      void persistBusLocationToDb(shift, null, false);

      const ch = channelRef.current;
      if (ch) {
        void ch.send({
          type: 'broadcast',
          event: BUS_EVENT_STOP,
          payload: { busId: shift.busId },
        });
      }
    }

    lastPositionRef.current = null;
    lastSentMsRef.current = 0;
    lastDbWriteMsRef.current = 0;
    setIsBroadcasting(false);
    setDriverBusId(null);
    setLastBroadcastAt(null);
    setLastDriverCoords(null);
    setGeoError(null);
  }, [persistBusLocationToDb, releaseWakeLock, removeBusLocal]);

  const startBroadcast = useCallback(
    ({ operator, route, direction, pin = '' }: StartBusBroadcastArgs): boolean => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGeoError('unavailable');
        return false;
      }

      if (shiftRef.current) {
        stopBroadcast();
      }

      const busId = createBusShiftId();
      shiftRef.current = { busId, operator, route, direction, pin: pin.trim() };
      lastPositionRef.current = null;
      lastSentMsRef.current = 0;
      lastDbWriteMsRef.current = 0;

      setGeoError(null);
      setDriverBusId(busId);
      setIsBroadcasting(true);
      void acquireWakeLock();

      const handleGeoSuccess = (position: GeolocationPosition) => {
        const { latitude, longitude, heading } = position.coords;
        if (!isWithinSabacBounds(latitude, longitude)) {
          setGeoError('out_of_bounds');
          return;
        }
        const prev = lastPositionRef.current;
        const computedHeading =
          typeof heading === 'number' && Number.isFinite(heading) && heading >= 0
            ? Math.round(heading)
            : prev
              ? Math.round(computeHeadingDegrees(prev.lat, prev.lng, latitude, longitude))
              : 0;

        lastPositionRef.current = {
          lat: latitude,
          lng: longitude,
          heading: computedHeading,
        };
        setGeoError(null);
        // Send immediately on first GPS fix to both Broadcast and Supabase DB
        broadcastCurrentPosition(prev === null, prev === null);
      };

      const handleGeoError = (err: GeolocationPositionError) => {
        if (err.code === 1) {
          setGeoError('denied');
        } else if (err.code === 3) {
          setGeoError('timeout');
        } else {
          setGeoError('unknown');
        }
      };

      watchIdRef.current = navigator.geolocation.watchPosition(handleGeoSuccess, handleGeoError, {
        enableHighAccuracy: true,
        maximumAge: 4000,
        timeout: 15000,
      });

      // Keep broadcasting even while stationary at a stop so riders don't expire the marker
      intervalIdRef.current = window.setInterval(() => {
        broadcastCurrentPosition(true, false);
      }, BUS_BROADCAST_INTERVAL_MS);

      return true;
    },
    [acquireWakeLock, broadcastCurrentPosition, stopBroadcast]
  );

  const updateBroadcastDirection = useCallback(
    (direction: BusDirection) => {
      if (!shiftRef.current) return;
      shiftRef.current = { ...shiftRef.current, direction };
      broadcastCurrentPosition(true, true);
    },
    [broadcastCurrentPosition]
  );

  // Re-acquire Screen Wake Lock when returning to foreground during an active shift
  useEffect(() => {
    if (!isBroadcasting) return;
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
        broadcastCurrentPosition(false, false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [acquireWakeLock, broadcastCurrentPosition, isBroadcasting]);

  // Cleanup GPS watch, timer, DB active flag, and Wake Lock on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (intervalIdRef.current !== null) {
        window.clearInterval(intervalIdRef.current);
      }
      const shift = shiftRef.current;
      if (shift) {
        void persistBusLocationToDb(shift, null, false);
        if (channelRef.current) {
          void channelRef.current.send({
            type: 'broadcast',
            event: BUS_EVENT_STOP,
            payload: { busId: shift.busId },
          });
        }
      }
      void releaseWakeLock();
    };
  }, [persistBusLocationToDb, releaseWakeLock]);

  const buses = useMemo(() => {
    const active: FullLiveBusPacket[] = [];
    busMap.forEach((packet) => {
      if (busNowMs - packet.updatedAt <= BUS_STALE_TIMEOUT_MS) {
        active.push(packet);
      }
    });
    return active.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [busMap, busNowMs]);

  // Stop active shift immediately if global switch turns disabled; react to same-tab admin toggle event
  useEffect(() => {
    if (isTrackingDisabled && shiftRef.current) {
      stopBroadcast();
    }
  }, [isTrackingDisabled, stopBroadcast]);

  useEffect(() => {
    const onToggle = (e: Event) => {
      const detail = (e as CustomEvent<{ disabled?: boolean }>).detail;
      if (typeof detail?.disabled === 'boolean') {
        setIsTrackingDisabled(detail.disabled);
        return;
      }
      void fetchBusTrackingDisabled().then((disabled) => {
        setIsTrackingDisabled(disabled);
      });
    };
    window.addEventListener(BUS_TRACKING_TOGGLE_EVENT, onToggle);
    return () => {
      window.removeEventListener(BUS_TRACKING_TOGGLE_EVENT, onToggle);
    };
  }, []);

  return {
    buses,
    busNowMs,
    connectionStatus,
    isBroadcasting,
    driverBusId,
    wakeLockActive,
    lastBroadcastAt,
    lastDriverCoords,
    geoError,
    isTrackingDisabled,
    startBroadcast,
    stopBroadcast,
    updateBroadcastDirection,
    isRealtimeReady: isSupabaseConfigured,
  };
}
