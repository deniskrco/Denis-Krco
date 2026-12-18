import {
  isSupabaseConfigured,
  supabase,
  supabaseConfigError,
  supabaseHost,
} from '../lib/supabase';
import type { TaxiDriverLocation } from '../types/parking';
import { extractErrorMessage } from './networkError';

export const TAXI_FRESHNESS_MS = 30 * 60 * 1000;
export const TAXI_REFRESH_INTERVAL_MS = 25 * 1000;
export const TAXI_DRIVER_PROFILE_KEY = 'parkingsabac_taxi_driver_profile';

export interface SavedTaxiDriverProfile {
  driverCode: string;
  association: string;
  phone: string;
}

interface SupabaseTaxiRow {
  driver_code: string;
  association_name?: string | null;
  phone: string;
  lat: number;
  lng: number;
  is_active: boolean;
  updated_at: string;
}

export function mapTaxiRow(row: SupabaseTaxiRow): TaxiDriverLocation {
  return {
    driver_code: String(row.driver_code ?? '').trim().toUpperCase(),
    association_name: row.association_name ? String(row.association_name).trim() || null : null,
    phone: String(row.phone ?? '').trim(),
    lat: Number(row.lat),
    lng: Number(row.lng),
    is_active: Boolean(row.is_active),
    updated_at: row.updated_at || new Date().toISOString(),
  };
}

export function isTaxiFresh(taxi: TaxiDriverLocation, nowMs: number): boolean {
  if (!taxi.is_active) return false;
  if (!Number.isFinite(taxi.lat) || !Number.isFinite(taxi.lng)) return false;
  const updatedMs = new Date(taxi.updated_at).getTime();
  if (!Number.isFinite(updatedMs)) return false;
  return nowMs - updatedMs <= TAXI_FRESHNESS_MS;
}

export function getTaxiAgeMinutes(updatedAt: string, nowMs: number): number {
  const updatedMs = new Date(updatedAt).getTime();
  if (!Number.isFinite(updatedMs)) return 999;
  return Math.max(0, Math.floor((nowMs - updatedMs) / 60000));
}

export function sanitizePhoneForTel(phone: string): string | null {
  const trimmed = phone.trim();
  if (!trimmed) return null;
  const hasLeadingPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length < 5) return null;
  return hasLeadingPlus ? `+${digitsOnly}` : digitsOnly;
}

export function buildTaxiGoogleMapsUrl(
  taxi: Pick<TaxiDriverLocation, 'lat' | 'lng'>,
  userLocation?: { lat: number; lng: number } | null
): string {
  const dest = `${taxi.lat},${taxi.lng}`;
  if (userLocation && Number.isFinite(userLocation.lat) && Number.isFinite(userLocation.lng)) {
    const origin = `${userLocation.lat},${userLocation.lng}`;
    return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(dest)}&travelmode=driving`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}&travelmode=driving`;
}

export function readSavedTaxiDriverProfile(): SavedTaxiDriverProfile {
  if (typeof window === 'undefined') {
    return { driverCode: '', association: '', phone: '' };
  }
  try {
    const raw = window.localStorage.getItem(TAXI_DRIVER_PROFILE_KEY);
    if (!raw) return { driverCode: '', association: '', phone: '' };
    const parsed = JSON.parse(raw) as Partial<SavedTaxiDriverProfile>;
    return {
      driverCode: typeof parsed.driverCode === 'string' ? parsed.driverCode : '',
      association: typeof parsed.association === 'string' ? parsed.association : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone : '',
    };
  } catch {
    return { driverCode: '', association: '', phone: '' };
  }
}

export function saveTaxiDriverProfile(profile: SavedTaxiDriverProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      TAXI_DRIVER_PROFILE_KEY,
      JSON.stringify({
        driverCode: profile.driverCode.trim().toUpperCase().slice(0, 32),
        association: profile.association.trim().slice(0, 60),
        phone: profile.phone.trim().slice(0, 32),
      })
    );
  } catch {
    // Ignore storage quota issues
  }
}

export interface SupabaseErrorInfo {
  code: string | null;
  message: string;
  details: string | null;
  hint: string | null;
  host: string;
}

export function extractSupabaseErrorInfo(err: unknown): SupabaseErrorInfo {
  const host = supabaseHost || 'unknown';
  if (err && typeof err === 'object') {
    const rec = err as {
      code?: unknown;
      message?: unknown;
      details?: unknown;
      hint?: unknown;
    };
    const code =
      typeof rec.code === 'string' || typeof rec.code === 'number'
        ? String(rec.code).trim() || null
        : null;
    const message =
      typeof rec.message === 'string' && rec.message.trim()
        ? rec.message.trim()
        : extractErrorMessage(err).trim();
    const details =
      typeof rec.details === 'string' && rec.details.trim() ? rec.details.trim() : null;
    const hint = typeof rec.hint === 'string' && rec.hint.trim() ? rec.hint.trim() : null;
    return {
      code,
      message,
      details,
      hint,
      host,
    };
  }
  return {
    code: null,
    message: extractErrorMessage(err).trim(),
    details: null,
    hint: null,
    host,
  };
}

export function isMissingTaxiSchemaError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    err.code === 'PGRST202' ||
    err.code === '42883'
  ) {
    return true;
  }
  const msg = (err.message || '').toLowerCase();
  return (
    msg.includes('could not find the function') ||
    msg.includes('could not find the table') ||
    (msg.includes('relation') &&
      (msg.includes('taxi_drivers') || msg.includes('taxi_locations')) &&
      msg.includes('does not exist')) ||
    (msg.includes('function') && msg.includes('upsert_taxi_location') && msg.includes('does not exist'))
  );
}

export async function fetchActiveTaxis(): Promise<{
  taxis: TaxiDriverLocation[];
  schemaMissing: boolean;
  errorInfo?: SupabaseErrorInfo;
}> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return { taxis: [], schemaMissing: false };
  }

  const cutoffIso = new Date(Date.now() - TAXI_FRESHNESS_MS).toISOString();
  try {
    const { data, error } = await client
      .from('taxi_drivers')
      .select('driver_code, association_name, phone, lat, lng, is_active, updated_at')
      .eq('is_active', true)
      .gt('updated_at', cutoffIso)
      .order('updated_at', { ascending: false })
      .limit(100);

    if (error) {
      return {
        taxis: [],
        schemaMissing: isMissingTaxiSchemaError(error),
        errorInfo: extractSupabaseErrorInfo(error),
      };
    }

    const mapped = ((data ?? []) as SupabaseTaxiRow[])
      .map(mapTaxiRow)
      .filter((t) => Number.isFinite(t.lat) && Number.isFinite(t.lng) && t.driver_code.length > 0);
    return { taxis: mapped, schemaMissing: false };
  } catch (err: unknown) {
    return {
      taxis: [],
      schemaMissing: false,
      errorInfo: extractSupabaseErrorInfo(err),
    };
  }
}

export interface UpsertTaxiParams {
  driverPin: string;
  driverCode: string;
  association?: string | null;
  phone: string;
  lat: number | null;
  lng: number | null;
  isActive: boolean;
}

export async function upsertTaxiLocation(params: UpsertTaxiParams): Promise<{
  ok: boolean;
  invalidPin?: boolean;
  schemaMissing?: boolean;
  errorInfo?: SupabaseErrorInfo;
}> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return {
      ok: false,
      errorInfo: {
        code: 'CONFIG_MISSING',
        message: supabaseConfigError || 'Supabase is not configured.',
        details: null,
        hint: null,
        host: supabaseHost || 'unknown',
      },
    };
  }

  const cleanPin = params.driverPin.trim();
  const cleanCode = params.driverCode.trim().toUpperCase().slice(0, 32);
  const cleanAssoc = params.association?.trim().slice(0, 60) || null;
  const cleanPhone = params.phone.trim().slice(0, 32);

  try {
    const { data, error } = await client.rpc('upsert_taxi_location', {
      p_association_name: cleanAssoc,
      p_driver_code: cleanCode,
      p_is_active: params.isActive,
      p_lat: params.isActive ? params.lat : null,
      p_lng: params.isActive ? params.lng : null,
      p_phone: cleanPhone,
      p_pin: cleanPin,
    });

    if (error) {
      return {
        ok: false,
        schemaMissing: isMissingTaxiSchemaError(error),
        errorInfo: extractSupabaseErrorInfo(error),
      };
    }

    if (data === false) {
      return { ok: false, invalidPin: true };
    }

    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      errorInfo: extractSupabaseErrorInfo(err),
    };
  }
}
