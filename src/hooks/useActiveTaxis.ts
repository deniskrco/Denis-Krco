import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { TaxiDriverLocation } from '../types/parking';
import { getFriendlyErrorMessage, isNetworkError } from '../utils/networkError';
import {
  extractSupabaseErrorInfo,
  fetchActiveTaxis,
  isTaxiFresh,
  mapTaxiRow,
  type SupabaseErrorInfo,
  TAXI_REFRESH_INTERVAL_MS,
} from '../utils/taxiRadar';

export function useActiveTaxis(nowMs: number) {
  const { t } = useLanguage();
  const tRef = useRef(t);
  tRef.current = t;

  const [rawTaxis, setRawTaxis] = useState<TaxiDriverLocation[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [errorInfo, setErrorInfo] = useState<SupabaseErrorInfo | null>(null);
  const [schemaMissing, setSchemaMissing] = useState(false);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setIsLoading(false);
      return;
    }

    try {
      const result = await fetchActiveTaxis();
      if (result.errorInfo) {
        setSchemaMissing(result.schemaMissing);
        setErrorInfo(result.errorInfo);
        setError(
          result.schemaMissing
            ? tRef.current.taxi.nearest.schemaMissingNotice
            : isNetworkError(result.errorInfo)
              ? tRef.current.hooks.networkError
              : tRef.current.taxi.loadFailed
        );
      } else {
        setRawTaxis(result.taxis);
        setSchemaMissing(false);
        setError(null);
        setErrorInfo(null);
      }
    } catch (err: unknown) {
      setErrorInfo(extractSupabaseErrorInfo(err));
      setError(
        getFriendlyErrorMessage(err, tRef.current.hooks.networkError, tRef.current.taxi.loadFailed)
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const applyLocalTaxiUpdate = useCallback((taxi: TaxiDriverLocation) => {
    setRawTaxis((prev) => {
      const filtered = prev.filter((item) => item.driver_code !== taxi.driver_code);
      if (!taxi.is_active) return filtered;
      return [taxi, ...filtered];
    });
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return;

    const channel = client
      .channel('taxi_drivers_live_radar')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'taxi_drivers' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldCode = (payload.old as { driver_code?: string } | null)?.driver_code;
            if (oldCode) {
              setRawTaxis((prev) =>
                prev.filter((item) => item.driver_code !== String(oldCode).trim().toUpperCase())
              );
            }
            return;
          }

          if (payload.new && typeof payload.new === 'object') {
            const row = payload.new as {
              driver_code?: string;
              association_name?: string | null;
              phone?: string;
              lat?: number;
              lng?: number;
              is_active?: boolean;
              updated_at?: string;
            };
            if (!row.driver_code) return;
            const mapped = mapTaxiRow({
              driver_code: row.driver_code,
              association_name: row.association_name ?? null,
              phone: row.phone ?? '',
              lat: Number(row.lat),
              lng: Number(row.lng),
              is_active: Boolean(row.is_active),
              updated_at: row.updated_at || new Date().toISOString(),
            });
            applyLocalTaxiUpdate(mapped);
          }
        }
      )
      .subscribe();

    const interval = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void refresh();
    }, TAXI_REFRESH_INTERVAL_MS);

    const handleVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void refresh();
    };
    document.addEventListener('visibilitychange', handleVisible);
    window.addEventListener('focus', handleVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisible);
      window.removeEventListener('focus', handleVisible);
      void client.removeChannel(channel).catch(() => {});
    };
  }, [applyLocalTaxiUpdate, refresh]);

  const taxis = useMemo(
    () => rawTaxis.filter((taxi) => isTaxiFresh(taxi, nowMs)),
    [rawTaxis, nowMs]
  );

  return {
    taxis,
    isLoading,
    error,
    errorInfo,
    schemaMissing,
    refresh,
    applyLocalTaxiUpdate,
  };
}
