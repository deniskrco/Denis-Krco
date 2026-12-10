import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getOptionalIdToken } from '../lib/firebase';
import type { CreateSpotPayload, ParkingSpot, WsMessage } from '../types/parking';
import { getOrCreateSessionId } from '../utils/session';

const TAKEN_FADE_MS = 5 * 60 * 1000;

function isSpotCurrentlyVisible(spot: ParkingSpot, nowMs: number): boolean {
  if (spot.status === 'always_free') return true;
  if (spot.status === 'free_now') {
    if (!spot.expiresAt) return true;
    return new Date(spot.expiresAt).getTime() > nowMs;
  }
  if (spot.status === 'taken') {
    if (!spot.takenAt) return false;
    return nowMs - new Date(spot.takenAt).getTime() < TAKEN_FADE_MS;
  }
  return false;
}

export function useParkingSpots() {
  const [rawSpots, setRawSpots] = useState<ParkingSpot[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);

  const sessionIdRef = useRef<string>(getOrCreateSessionId());
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttemptRef = useRef(0);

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
    try {
      const res = await fetch('/api/spots');
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to load parking spots.');
      }
      const data = (await res.json()) as { spots: ParkingSpot[] };
      setRawSpots(data.spots ?? []);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reach parking server.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSpots();
  }, [fetchSpots]);

  // Real-time WebSocket connection with auto-reconnect
  useEffect(() => {
    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) return;
        reconnectAttemptRef.current = 0;
        setIsRealtimeConnected(true);
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        try {
          const msg = JSON.parse(event.data) as WsMessage;
          if (msg.type === 'spots:init') {
            setRawSpots(msg.spots);
            setIsLoading(false);
          } else if (msg.type === 'spot:created' || msg.type === 'spot:updated') {
            upsertSpot(msg.spot);
          } else if (msg.type === 'spot:expired') {
            setRawSpots((prev) => prev.filter((s) => s.id !== msg.id));
          }
        } catch {
          // Ignore malformed WS frames
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setIsRealtimeConnected(false);
        const attempt = Math.min(reconnectAttemptRef.current + 1, 5);
        reconnectAttemptRef.current = attempt;
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 15000);
        reconnectTimer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [upsertSpot]);

  // Expiration & relative timestamp ticker every 15s
  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const buildHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Session-Id': sessionIdRef.current,
    };
    const token = await getOptionalIdToken().catch(() => null);
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }, []);

  const createSpot = useCallback(
    async (payload: CreateSpotPayload): Promise<ParkingSpot> => {
      const headers = await buildHeaders();
      const res = await fetch('/api/spots', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not create parking spot.');
      }
      upsertSpot(data.spot);
      setNowMs(Date.now());
      return data.spot as ParkingSpot;
    },
    [buildHeaders, upsertSpot]
  );

  const confirmSpot = useCallback(
    async (spotId: string): Promise<ParkingSpot> => {
      const headers = await buildHeaders();
      const res = await fetch(`/api/spots/${spotId}/confirm`, {
        method: 'POST',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not confirm spot.');
      }
      upsertSpot(data.spot);
      setNowMs(Date.now());
      return data.spot as ParkingSpot;
    },
    [buildHeaders, upsertSpot]
  );

  const markTaken = useCallback(
    async (spotId: string): Promise<ParkingSpot> => {
      const headers = await buildHeaders();
      const res = await fetch(`/api/spots/${spotId}/taken`, {
        method: 'POST',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not mark spot as taken.');
      }
      upsertSpot(data.spot);
      setNowMs(Date.now());
      return data.spot as ParkingSpot;
    },
    [buildHeaders, upsertSpot]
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
