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
  BUS_TRACKING_DISABLED_KEY,
  BUS_TRACKING_TOGGLE_EVENT,
  isBusTrackingDisabled,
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
}

interface ActiveShiftConfig {
  busId: string;
  operator: BusOperator;
  route: BusRoute;
  direction: BusDirection;
}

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

function createBusShiftId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `bus-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `bus-${Math.random().toString(36).slice(2, 10)}`;
}

function pruneStaleBuses(
  map: Map<string, LiveBusPacket>,
  nowMs: number
): Map<string, LiveBusPacket> {
  let changed = false;
  const next = new Map<string, LiveBusPacket>();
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
  const [busMap, setBusMap] = useState<Map<string, LiveBusPacket>>(() => new Map());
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
  const [isTrackingDisabled, setIsTrackingDisabled] = useState<boolean>(() =>
    isBusTrackingDisabled()
  );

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

  const upsertBusLocal = useCallback((packet: LiveBusPacket) => {
    setBusMap((prev) => {
      const existing = prev.get(packet.busId);
      if (existing && existing.updatedAt > packet.updatedAt) {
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

  const broadcastCurrentPosition = useCallback(
    (force = false) => {
      const shift = shiftRef.current;
      const pos = lastPositionRef.current;
      if (!shift || !pos) return;

      const now = Date.now();
      if (!force && now - lastSentMsRef.current < BUS_BROADCAST_INTERVAL_MS - 1000) {
        return;
      }

      lastSentMsRef.current = now;
      const packet: LiveBusPacket = {
        busId: shift.busId,
        operator: shift.operator,
        lineId: shift.route.id,
        lineCode: shift.route.lineCode,
        lineName: shift.route.name,
        direction: shift.direction,
        lat: pos.lat,
        lng: pos.lng,
        heading: pos.heading,
        updatedAt: now,
      };

      upsertBusLocal(packet);
      setLastBroadcastAt(now);
      setLastDriverCoords({ lat: pos.lat, lng: pos.lng });

      const ch = channelRef.current;
      if (ch) {
        void ch.send({
          type: 'broadcast',
          event: BUS_EVENT_LOCATION,
          payload: packet,
        });
      }
    },
    [upsertBusLocal]
  );

  // Subscribe to Supabase Realtime Broadcast channel `bus-live` (zero Postgres writes)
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
        const payload = msg?.payload;
        if (!isValidLiveBusPacket(payload)) return;
        if (Date.now() - payload.updatedAt > BUS_STALE_TIMEOUT_MS) return;
        upsertBusLocal(payload);
      })
      .on('broadcast', { event: BUS_EVENT_STOP }, (msg) => {
        const busId = (msg?.payload as { busId?: unknown } | undefined)?.busId;
        if (typeof busId === 'string' && busId.trim().length > 0) {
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

  // Periodically prune stale buses (> 3 min) and tick freshness clock only when buses exist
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
    setIsBroadcasting(false);
    setDriverBusId(null);
    setLastBroadcastAt(null);
    setLastDriverCoords(null);
    setGeoError(null);
  }, [releaseWakeLock, removeBusLocal]);

  const startBroadcast = useCallback(
    ({ operator, route, direction }: StartBusBroadcastArgs): boolean => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGeoError('unavailable');
        return false;
      }

      // Clean up any previous shift before starting a fresh one
      if (shiftRef.current) {
        stopBroadcast();
      }

      const busId = createBusShiftId();
      shiftRef.current = { busId, operator, route, direction };
      lastPositionRef.current = null;
      lastSentMsRef.current = 0;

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
              ? computeHeadingDegrees(prev, { lat: latitude, lng: longitude }) ?? prev.heading
              : 0;

        lastPositionRef.current = {
          lat: latitude,
          lng: longitude,
          heading: computedHeading,
        };
        setGeoError(null);
        // Send immediately on first GPS fix, otherwise respect the 5–10s throttle
        broadcastCurrentPosition(prev === null);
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

      // Keep broadcasting every 6s even while stationary at a stop so riders don't expire the marker
      intervalIdRef.current = window.setInterval(() => {
        broadcastCurrentPosition(true);
      }, BUS_BROADCAST_INTERVAL_MS);

      return true;
    },
    [acquireWakeLock, broadcastCurrentPosition, stopBroadcast]
  );

  const updateBroadcastDirection = useCallback(
    (direction: BusDirection) => {
      if (!shiftRef.current) return;
      shiftRef.current = { ...shiftRef.current, direction };
      broadcastCurrentPosition(true);
    },
    [broadcastCurrentPosition]
  );

  // Re-acquire Screen Wake Lock when returning to foreground during an active shift
  useEffect(() => {
    if (!isBroadcasting) return;
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
        broadcastCurrentPosition(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [acquireWakeLock, broadcastCurrentPosition, isBroadcasting]);

  // Cleanup GPS watch, timer, and Wake Lock on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (intervalIdRef.current !== null) {
        window.clearInterval(intervalIdRef.current);
      }
      const shift = shiftRef.current;
      if (shift && channelRef.current) {
        void channelRef.current.send({
          type: 'broadcast',
          event: BUS_EVENT_STOP,
          payload: { busId: shift.busId },
        });
      }
      void releaseWakeLock();
    };
  }, [releaseWakeLock]);

  const buses = useMemo(() => {
    const active: LiveBusPacket[] = [];
    busMap.forEach((packet) => {
      if (busNowMs - packet.updatedAt <= BUS_STALE_TIMEOUT_MS) {
        active.push(packet);
      }
    });
    return active.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [busMap, busNowMs]);

  // Sync admin quick-disable toggle across tabs & stop broadcasting immediately if disabled
  useEffect(() => {
    const syncDisabled = () => {
      const disabled = isBusTrackingDisabled();
      setIsTrackingDisabled(disabled);
      if (disabled && shiftRef.current) {
        stopBroadcast();
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === BUS_TRACKING_DISABLED_KEY || e.key === null) {
        syncDisabled();
      }
    };
    window.addEventListener(BUS_TRACKING_TOGGLE_EVENT, syncDisabled);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(BUS_TRACKING_TOGGLE_EVENT, syncDisabled);
      window.removeEventListener('storage', onStorage);
    };
  }, [stopBroadcast]);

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
