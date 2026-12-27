import { isSupabaseConfigured, supabase, supabaseHost } from '../lib/supabase';
import type { SosAlert, SosAlertStatus } from '../types/parking';
import { checkActionCooldown, recordActionCooldown } from './antiAbuse';
import { extractErrorMessage } from './networkError';
import { normalizePlate } from './plateHash';
import { addSosDiagnosticLog } from './sosDiagnostics';
import { triggerSosPushEdgeFunction } from './webPush';

export const SENT_SOS_STORAGE_KEY = 'parkingsabac_sent_sos';
export const SOS_PLATE_COOLDOWNS_STORAGE_KEY = 'parkingsabac_sos_plate_cooldowns_v1';
export const SOS_PLATE_COOLDOWN_MINUTES = 30;
export const SOS_PLATE_COOLDOWN_MS = SOS_PLATE_COOLDOWN_MINUTES * 60 * 1000;
const LOCAL_SOS_ALERTS_KEY = 'parkingsabac_local_sos_alerts_v1';
export const SOS_LOCAL_CHANNEL_NAME = 'parkingsabac_sos_local_channel';
export const SOS_REALTIME_BROADCAST_CHANNEL = 'sos_alerts_live_broadcast';
export const SOS_LOCAL_EVENT = 'parkingsabac:sos-local-update';
export const SOS_DELETED_EVENT = 'parkingsabac:sos-local-deleted';

export interface SentSosRecord {
  id: string;
  message_text: string;
  location_hint: string | null;
  status: SosAlertStatus;
  created_at: string;
  expires_at: string;
}

interface SupabaseSosPublicRow {
  id: string | number;
  plate_hash: string;
  message_text: string;
  location_hint: string | null;
  status: string;
  created_at: string;
  expires_at: string;
}

interface LocalSosAlertRecord extends SosAlert {
  owner_proof_hash: string;
}

/**
 * Maps a public SOS row or Realtime payload into SosAlert, explicitly
 * ignoring any owner_proof_hash field if present on a Realtime event.
 */
export function mapSosRow(row: SupabaseSosPublicRow): SosAlert {
  const status: SosAlertStatus =
    row.status === 'acknowledged' || row.status === 'resolved' ? row.status : 'active';
  return {
    id: String(row.id),
    plate_hash: String(row.plate_hash),
    message_text: row.message_text,
    location_hint: row.location_hint ?? null,
    status,
    created_at: row.created_at || new Date().toISOString(),
    expires_at: row.expires_at || new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
  };
}

export function isMissingSosTableError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === '42P01' || err.code === 'PGRST205' || err.code === 'PGRST202' || err.code === '42883' || err.code === '42501') {
    return true;
  }
  const msg = (err.message || '').toLowerCase();
  return (
    msg.includes('sos_alerts') ||
    msg.includes('active_sos_alerts_public') ||
    msg.includes('respond_to_sos_alert') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('permission denied')
  );
}

function generateLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `local-sos-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function broadcastLocalSos(alert: SosAlert): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent<SosAlert>(SOS_LOCAL_EVENT, { detail: alert }));
  } catch {
    // Ignore event dispatch errors
  }
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(SOS_LOCAL_CHANNEL_NAME);
      bc.postMessage(alert);
      bc.close();
    } catch {
      // Ignore BroadcastChannel errors
    }
  }
}

export async function broadcastRemoteSosEvent(
  event: 'sos_created' | 'sos_updated',
  payload: SosAlert | { id: string; status: SosAlertStatus }
): Promise<void> {
  const client = supabase;
  if (!isSupabaseConfigured || !client) return;

  try {
    const targetTopic = `realtime:${SOS_REALTIME_BROADCAST_CHANNEL}`;
    const existing = client.getChannels().find((ch) => ch.topic === targetTopic);
    if (existing && existing.state === 'joined') {
      const sendRes = await existing.send({
        type: 'broadcast',
        event,
        payload,
      });
      if (sendRes === 'ok') return;
    }

    const tempChannel = existing ?? client.channel(SOS_REALTIME_BROADCAST_CHANNEL);
    try {
      await tempChannel.httpSend(event, payload);
    } finally {
      if (!existing) {
        await client.removeChannel(tempChannel).catch(() => {});
      }
    }
  } catch {
    // Non-critical broadcast enhancement; polling & postgres_changes remain active
  }
}

export function broadcastSosDeleted(alertId: string): void {
  removeSentSosRecord(alertId);
  const remainingLocal = readLocalSosAlerts().filter((a) => a.id !== alertId);
  writeLocalSosAlerts(remainingLocal);
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent<string>(SOS_DELETED_EVENT, { detail: alertId }));
  } catch {
    // Ignore event dispatch errors
  }
}

function readLocalSosAlerts(): LocalSosAlertRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_SOS_ALERTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalSosAlertRecord[];
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter((a) => new Date(a.expires_at).getTime() > now);
  } catch {
    return [];
  }
}

function writeLocalSosAlerts(alerts: LocalSosAlertRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    const active = alerts.filter((a) => new Date(a.expires_at).getTime() > now).slice(0, 50);
    window.localStorage.setItem(LOCAL_SOS_ALERTS_KEY, JSON.stringify(active));
  } catch {
    // Ignore quota issues
  }
}

function toPublicSosAlert(record: LocalSosAlertRecord): SosAlert {
  return {
    id: record.id,
    plate_hash: record.plate_hash,
    message_text: record.message_text,
    location_hint: record.location_hint,
    status: record.status,
    created_at: record.created_at,
    expires_at: record.expires_at,
  };
}

export function getSentSosRecords(): SentSosRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SENT_SOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return (parsed as SentSosRecord[])
      .filter((r) => r && typeof r.id === 'string' && new Date(r.expires_at).getTime() > now)
      .slice(0, 10);
  } catch {
    return [];
  }
}

export function saveSentSosRecord(alert: SosAlert): SentSosRecord[] {
  const existing = getSentSosRecords().filter((r) => r.id !== alert.id);
  const record: SentSosRecord = {
    id: alert.id,
    message_text: alert.message_text,
    location_hint: alert.location_hint,
    status: alert.status,
    created_at: alert.created_at,
    expires_at: alert.expires_at,
  };
  const next = [record, ...existing].slice(0, 10);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SENT_SOS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota issues
    }
  }
  return next;
}

export function updateLocalSentSosStatus(alertId: string, status: SosAlertStatus): SentSosRecord[] {
  const existing = getSentSosRecords();
  const next = existing.map((r) => (r.id === alertId ? { ...r, status } : r));
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SENT_SOS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota issues
    }
  }
  return next;
}

export function removeSentSosRecord(alertId: string): SentSosRecord[] {
  const next = getSentSosRecords().filter((r) => r.id !== alertId);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SENT_SOS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota issues
    }
  }
  return next;
}

export class SosCooldownError extends Error {
  readonly remainingMinutes: number;

  constructor(remainingMinutes: number, message?: string) {
    const safeMinutes = Math.max(1, Math.ceil(remainingMinutes));
    super(message || formatSosPlateCooldownMessage(safeMinutes, 'sr'));
    this.name = 'SosCooldownError';
    this.remainingMinutes = safeMinutes;
  }
}

export function formatSosPlateCooldownMessage(
  remainingMinutes: number,
  lang: 'sr' | 'en' = 'sr'
): string {
  const safeMinutes = Math.max(1, Math.ceil(remainingMinutes));
  if (lang === 'en') {
    return `An SOS alert has already been sent for this plate. Please try again in ${safeMinutes} min.`;
  }
  return `Za ovu tablicu je već poslato SOS obaveštenje. Pokušajte ponovo za ${safeMinutes} min.`;
}

function readPlateCooldownMap(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SOS_PLATE_COOLDOWNS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const normalizedKey = normalizePlate(key);
      if (normalizedKey && typeof value === 'number' && Number.isFinite(value)) {
        result[normalizedKey] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writePlateCooldownMap(map: Record<string, number>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOS_PLATE_COOLDOWNS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

export function getSosPlateCooldownRemainingMinutes(
  plate: string,
  nowMs: number = Date.now()
): number {
  const normalized = normalizePlate(plate);
  if (!normalized) return 0;
  const map = readPlateCooldownMap();
  const lastAt = map[normalized];
  if (typeof lastAt !== 'number' || !Number.isFinite(lastAt)) return 0;
  const elapsed = nowMs - lastAt;
  if (elapsed < 0) return SOS_PLATE_COOLDOWN_MINUTES;
  if (elapsed >= SOS_PLATE_COOLDOWN_MS) return 0;
  return Math.max(1, Math.ceil((SOS_PLATE_COOLDOWN_MS - elapsed) / 60_000));
}

export function recordSosPlateCooldown(
  plate: string,
  timestampMs: number = Date.now()
): void {
  const normalized = normalizePlate(plate);
  if (!normalized) return;
  const nowMs = Date.now();
  const existing = readPlateCooldownMap();
  const pruned: Record<string, number> = {};
  for (const [key, ts] of Object.entries(existing)) {
    if (typeof ts === 'number' && Number.isFinite(ts) && nowMs - ts < SOS_PLATE_COOLDOWN_MS) {
      pruned[key] = ts;
    }
  }
  pruned[normalized] = timestampMs;
  writePlateCooldownMap(pruned);
}

function computeRemainingCooldownMinutesFromIso(
  createdAtIso: string,
  nowMs: number = Date.now()
): number {
  const createdMs = new Date(createdAtIso).getTime();
  if (!Number.isFinite(createdMs)) return SOS_PLATE_COOLDOWN_MINUTES;
  const elapsed = nowMs - createdMs;
  if (elapsed >= SOS_PLATE_COOLDOWN_MS) return 0;
  return Math.max(1, Math.ceil((SOS_PLATE_COOLDOWN_MS - Math.max(0, elapsed)) / 60_000));
}

function parseDbCooldownError(err: { code?: string; message?: string } | null | undefined): number | null {
  if (!err || !err.message) return null;
  const match = err.message.match(/SOS_PLATE_COOLDOWN:(\d+)/i);
  if (match) {
    return Math.max(1, Math.min(SOS_PLATE_COOLDOWN_MINUTES, Number(match[1])));
  }
  const lower = err.message.toLowerCase();
  if (err.code === 'P0001' && lower.includes('već poslato sos')) {
    const minsMatch = lower.match(/(\d+)\s*min/);
    return minsMatch ? Math.max(1, Number(minsMatch[1])) : SOS_PLATE_COOLDOWN_MINUTES;
  }
  return null;
}

function isMissingOptionalSenderColumn(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === '42703' || err.code === 'PGRST204') return true;
  const msg = (err.message || '').toLowerCase();
  return (
    (msg.includes('column') || msg.includes('schema cache')) &&
    (msg.includes('sender_lat') || msg.includes('sender_lng') || msg.includes('accuracy'))
  );
}

export async function createSosAlert(params: {
  plateHash: string;
  ownerProofHash: string;
  messageText: string;
  normalizedPlate?: string;
  locationHint?: string;
  senderLat?: number;
  senderLng?: number;
  accuracy?: number;
}): Promise<SosAlert> {
  const plate_hash = params.plateHash.trim().toLowerCase();
  const owner_proof_hash = params.ownerProofHash.trim().toLowerCase();
  const normalizedPlate = normalizePlate(params.normalizedPlate ?? '');
  if (!/^[a-f0-9]{64}$/.test(plate_hash) || !/^[a-f0-9]{64}$/.test(owner_proof_hash)) {
    throw new Error('Invalid plate or owner proof hash.');
  }

  // Layer 1: Client-side 30-minute cooldown per normalized license plate
  if (normalizedPlate) {
    const clientRemainingMins = getSosPlateCooldownRemainingMinutes(normalizedPlate);
    if (clientRemainingMins > 0) {
      throw new SosCooldownError(clientRemainingMins);
    }
  }

  checkActionCooldown('sos_alert');

  const message_text = params.messageText.trim().slice(0, 160);
  const cleanHint = params.locationHint?.trim().slice(0, 120) || null;
  const now = new Date();
  const created_at = now.toISOString();
  const expires_at = new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString();

  const client = supabase;
  if (isSupabaseConfigured && client) {
    try {
      // Layer 2: Server-side check against existing sos_alerts (last 30 minutes)
      const cooldownCutoffIso = new Date(Date.now() - SOS_PLATE_COOLDOWN_MS).toISOString();
      const { data: recentRows, error: recentError } = await client
        .from('sos_alerts')
        .select('id, created_at')
        .eq('plate_hash', plate_hash)
        .gte('created_at', cooldownCutoffIso)
        .order('created_at', { ascending: false })
        .limit(1);

      if (!recentError && Array.isArray(recentRows) && recentRows.length > 0) {
        const lastCreatedAt = String((recentRows[0] as { created_at?: string }).created_at ?? '');
        const remainingMins = computeRemainingCooldownMinutesFromIso(lastCreatedAt);
        if (remainingMins > 0) {
          if (normalizedPlate) {
            const createdMs = new Date(lastCreatedAt).getTime();
            recordSosPlateCooldown(
              normalizedPlate,
              Number.isFinite(createdMs) ? createdMs : Date.now()
            );
          }
          throw new SosCooldownError(remainingMins);
        }
      }

      const baseInsertPayload: Record<string, unknown> = {
        plate_hash,
        owner_proof_hash,
        message_text,
        location_hint: cleanHint,
        status: 'active',
        created_at,
        expires_at,
      };

      const insertWithCoords: Record<string, unknown> = { ...baseInsertPayload };
      const hasSenderCoords =
        typeof params.senderLat === 'number' &&
        Number.isFinite(params.senderLat) &&
        typeof params.senderLng === 'number' &&
        Number.isFinite(params.senderLng);

      if (hasSenderCoords) {
        insertWithCoords.sender_lat = params.senderLat;
        insertWithCoords.sender_lng = params.senderLng;
        if (typeof params.accuracy === 'number' && Number.isFinite(params.accuracy)) {
          insertWithCoords.accuracy = params.accuracy;
        }
      }

      let { data, error, status, statusText } = await client
        .from('sos_alerts')
        .insert(insertWithCoords)
        .select('id, plate_hash, message_text, location_hint, status, created_at, expires_at')
        .single();

      if (error && hasSenderCoords && isMissingOptionalSenderColumn(error)) {
        const retry = await client
          .from('sos_alerts')
          .insert(baseInsertPayload)
          .select('id, plate_hash, message_text, location_hint, status, created_at, expires_at')
          .single();
        data = retry.data;
        error = retry.error;
        status = retry.status;
        statusText = retry.statusText;
      }

      const shortHash = plate_hash.slice(0, 8);
      if (!error && data) {
        recordActionCooldown('sos_alert');
        if (normalizedPlate) {
          recordSosPlateCooldown(normalizedPlate, now.getTime());
        }
        const mapped = mapSosRow(data as SupabaseSosPublicRow);
        saveSentSosRecord(mapped);
        addSosDiagnosticLog(
          'info',
          `[send] #${shortHash} host=${supabaseHost || 'unknown'} HTTP ${status ?? 201} ${statusText || 'OK'} id=${mapped.id}`
        );
        void broadcastRemoteSosEvent('sos_created', mapped);
        void triggerSosPushEdgeFunction({
          plate_hash,
          alert_id: mapped.id,
          message: message_text,
        });
        return mapped;
      }

      if (error) {
        const triggerCooldownMins = parseDbCooldownError(error);
        if (triggerCooldownMins !== null) {
          if (normalizedPlate) {
            recordSosPlateCooldown(
              normalizedPlate,
              Date.now() - (SOS_PLATE_COOLDOWN_MS - triggerCooldownMins * 60_000)
            );
          }
          throw new SosCooldownError(triggerCooldownMins);
        }

        addSosDiagnosticLog(
          'warn',
          `[send] #${shortHash} host=${supabaseHost || 'unknown'} HTTP ${status ?? '?'} code=${error.code || 'none'} msg=${error.message}${error.details ? ` details=${error.details}` : ''}`
        );
      }

      if (error && !isMissingSosTableError(error)) {
        throw new Error(extractErrorMessage(error) || 'Failed to send SOS alert.');
      }
    } catch (err: unknown) {
      if (err instanceof Error) throw err;
      throw new Error(extractErrorMessage(err) || 'Failed to send SOS alert.');
    }
  }

  // Graceful local fallback when sos_alerts migration is not yet applied
  const existingLocal = readLocalSosAlerts();
  const recentLocal = existingLocal.find(
    (item) =>
      item.plate_hash === plate_hash &&
      now.getTime() - new Date(item.created_at).getTime() < SOS_PLATE_COOLDOWN_MS
  );
  if (recentLocal) {
    const remainingMins = computeRemainingCooldownMinutesFromIso(recentLocal.created_at, now.getTime());
    if (remainingMins > 0) {
      if (normalizedPlate) {
        recordSosPlateCooldown(normalizedPlate, new Date(recentLocal.created_at).getTime());
      }
      throw new SosCooldownError(remainingMins);
    }
  }

  const localAlert: LocalSosAlertRecord = {
    id: generateLocalId(),
    plate_hash,
    owner_proof_hash,
    message_text,
    location_hint: cleanHint,
    status: 'active',
    created_at,
    expires_at,
  };
  writeLocalSosAlerts([localAlert, ...existingLocal]);
  recordActionCooldown('sos_alert');
  if (normalizedPlate) {
    recordSosPlateCooldown(normalizedPlate, now.getTime());
  }
  const publicAlert = toPublicSosAlert(localAlert);
  saveSentSosRecord(publicAlert);
  broadcastLocalSos(publicAlert);
  return publicAlert;
}

export async function fetchActiveSosAlerts(): Promise<SosAlert[]> {
  const nowIso = new Date().toISOString();
  const localActive = readLocalSosAlerts()
    .filter((a) => a.status !== 'resolved')
    .map(toPublicSosAlert);

  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return localActive;
  }

  try {
    const { data, error } = await client
      .from('active_sos_alerts_public')
      .select('id, plate_hash, message_text, location_hint, status, created_at, expires_at')
      .gt('expires_at', nowIso)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      if (isMissingSosTableError(error)) {
        return localActive;
      }
      throw new Error(extractErrorMessage(error) || 'Failed to load SOS alerts.');
    }

    const remote = ((data ?? []) as SupabaseSosPublicRow[]).map(mapSosRow);
    const byId = new Map<string, SosAlert>();
    for (const item of localActive) byId.set(item.id, item);
    for (const item of remote) byId.set(item.id, item);
    return [...byId.values()].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  } catch (err: unknown) {
    if (err instanceof Error) throw err;
    throw new Error(extractErrorMessage(err) || 'Failed to load SOS alerts.');
  }
}

export async function fetchPublicSosAlertById(alertId: string): Promise<SosAlert | null> {
  const localMatch = readLocalSosAlerts().find((a) => a.id === alertId);
  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return localMatch ? toPublicSosAlert(localMatch) : null;
  }

  try {
    const { data, error } = await client
      .from('active_sos_alerts_public')
      .select('id, plate_hash, message_text, location_hint, status, created_at, expires_at')
      .eq('id', alertId)
      .maybeSingle();

    if (error) {
      if (isMissingSosTableError(error)) {
        return localMatch ? toPublicSosAlert(localMatch) : null;
      }
      return localMatch ? toPublicSosAlert(localMatch) : null;
    }

    return data ? mapSosRow(data as SupabaseSosPublicRow) : null;
  } catch {
    return localMatch ? toPublicSosAlert(localMatch) : null;
  }
}

export async function fetchSosAlertsByIds(ids: string[]): Promise<SosAlert[]> {
  if (ids.length === 0) return [];
  const localMatches = readLocalSosAlerts()
    .filter((a) => ids.includes(a.id))
    .map(toPublicSosAlert);

  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return localMatches;
  }

  try {
    const { data, error } = await client
      .from('sos_alerts')
      .select('id, plate_hash, message_text, location_hint, status, created_at, expires_at')
      .in('id', ids);

    if (error) {
      return localMatches;
    }

    const remote = ((data ?? []) as SupabaseSosPublicRow[]).map(mapSosRow);
    const byId = new Map<string, SosAlert>();
    for (const item of localMatches) byId.set(item.id, item);
    for (const item of remote) byId.set(item.id, item);
    return [...byId.values()];
  } catch {
    return localMatches;
  }
}

export async function respondToSosAlert(params: {
  alertId: string;
  ownerProofHash: string;
  newStatus: Extract<SosAlertStatus, 'acknowledged' | 'resolved'>;
}): Promise<boolean> {
  const proof = params.ownerProofHash.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(proof)) {
    return false;
  }

  const client = supabase;
  if (isSupabaseConfigured && client) {
    try {
      const { data, error } = await client.rpc('respond_to_sos_alert', {
        p_alert_id: params.alertId,
        p_owner_proof_hash: proof,
        p_new_status: params.newStatus,
      });

      if (!error) {
        const ok = data === true;
        if (ok) {
          updateLocalSentSosStatus(params.alertId, params.newStatus);
          void broadcastRemoteSosEvent('sos_updated', {
            id: params.alertId,
            status: params.newStatus,
          });
        }
        return ok;
      }

      if (!isMissingSosTableError(error)) {
        throw new Error(extractErrorMessage(error) || 'Failed to update SOS status.');
      }
    } catch (err: unknown) {
      if (err instanceof Error) throw err;
      throw new Error(extractErrorMessage(err) || 'Failed to update SOS status.');
    }
  }

  // Fallback for local-only mode before migration is applied
  const localAll = readLocalSosAlerts();
  const existing = localAll.find((a) => a.id === params.alertId);
  if (!existing || existing.owner_proof_hash !== proof) {
    return false;
  }

  const updatedLocal: LocalSosAlertRecord = { ...existing, status: params.newStatus };
  writeLocalSosAlerts(localAll.map((a) => (a.id === params.alertId ? updatedLocal : a)));
  updateLocalSentSosStatus(params.alertId, params.newStatus);
  broadcastLocalSos(toPublicSosAlert(updatedLocal));
  return true;
}
