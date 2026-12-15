import { isSupabaseConfigured, supabase, supabaseConfigError } from '../lib/supabase';

export const ADMIN_PIN_STORAGE_KEY = 'parkingsabac_admin_pin';
export const ADMIN_CHANGED_EVENT = 'parkingsabac:admin-changed';
export const ADMIN_VERIFY_DUMMY_UUID = '00000000-0000-0000-0000-000000000000';

export type AdminDeletableTable = 'parking_spots' | 'sos_alerts';

function notifyAdminChanged(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(ADMIN_CHANGED_EVENT));
  } catch {
    // Ignore event dispatch errors
  }
}

export function getStoredAdminPin(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ADMIN_PIN_STORAGE_KEY);
    if (!raw) return null;
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  } catch {
    return null;
  }
}

export function setStoredAdminPin(pin: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = pin.trim();
  if (!trimmed) return;
  try {
    window.localStorage.setItem(ADMIN_PIN_STORAGE_KEY, trimmed);
    notifyAdminChanged();
  } catch {
    // Ignore storage quota issues
  }
}

export function clearStoredAdminPin(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
    notifyAdminChanged();
  } catch {
    // Ignore storage issues
  }
}

import { extractErrorMessage } from './networkError';

export async function verifyAdminPinViaRpc(enteredPin: string): Promise<boolean> {
  const cleanPin = enteredPin.trim();
  if (!cleanPin) return false;

  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    throw new Error(supabaseConfigError || 'Supabase is not configured.');
  }

  try {
    const { data, error } = await client.rpc('admin_delete_record', {
      p_table_name: 'parking_spots',
      p_record_id: ADMIN_VERIFY_DUMMY_UUID,
      p_admin_pin: cleanPin,
    });

    if (error) {
      throw new Error(extractErrorMessage(error) || 'Admin PIN verification failed.');
    }

    return data === true;
  } catch (err: unknown) {
    if (err instanceof Error) throw err;
    throw new Error(extractErrorMessage(err) || 'Admin PIN verification failed.');
  }
}

export async function adminDeleteRecord(params: {
  tableName: AdminDeletableTable;
  recordId: string;
  adminPin?: string | null;
}): Promise<boolean> {
  const cleanPin = (params.adminPin ?? getStoredAdminPin() ?? '').trim();
  if (!cleanPin) {
    return false;
  }

  const cleanId = params.recordId.trim();
  if (!cleanId) {
    return false;
  }

  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    throw new Error(supabaseConfigError || 'Supabase is not configured.');
  }

  try {
    const { data, error } = await client.rpc('admin_delete_record', {
      p_table_name: params.tableName,
      p_record_id: cleanId,
      p_admin_pin: cleanPin,
    });

    if (error) {
      throw new Error(extractErrorMessage(error) || 'Admin delete failed.');
    }

    return data === true;
  } catch (err: unknown) {
    if (err instanceof Error) throw err;
    throw new Error(extractErrorMessage(err) || 'Admin delete failed.');
  }
}
