export const SOS_DIAGNOSTICS_EVENT = 'parkingsabac:sos-diagnostics-changed';
export const ALLOW_SELF_NOTIFY_STORAGE_KEY = 'parkingsabac_sos_allow_self_notify';
const MAX_DIAGNOSTIC_LOGS = 40;

export type RealtimeChannelState =
  | 'idle'
  | 'connecting'
  | 'SUBSCRIBED'
  | 'CHANNEL_ERROR'
  | 'TIMED_OUT'
  | 'CLOSED'
  | 'offline';

export interface SosDiagnosticLogEntry {
  id: string;
  timestamp: number;
  level: 'info' | 'match' | 'warn';
  message: string;
}

export interface PushPipelineStatus {
  vapid: 'VAPID_OK' | 'VAPID_MISSING';
  sw: 'SW_IDLE' | 'SW_REGISTERING' | 'SW_READY' | 'SW_NOT_READY' | 'SW_UNSUPPORTED' | 'SW_ERR';
  push: 'SUB_IDLE' | 'SUBSCRIBED' | 'SUB_SKIPPED' | 'SUB_ERR' | 'PUSH_UNSUPPORTED';
  plate: 'PLATE_IDLE' | 'PLATE_OK' | 'PLATE_EMPTY';
  db: 'DB_IDLE' | 'DB_UPSERT_OK' | 'DB_UPSERT_ERR' | 'DB_SKIPPED';
  endpointHost: string | null;
  lastError: string | null;
  lastUpdatedAt: number | null;
}

export interface SosDiagnosticsSnapshot {
  realtimePgStatus: RealtimeChannelState;
  realtimeBroadcastStatus: RealtimeChannelState;
  lastPollAt: number | null;
  lastPollCount: number;
  savedPlatesCount: number;
  allowSelfNotify: boolean;
  swPushReceivedCount: number;
  lastSwPushAt: number | null;
  pushPipeline: PushPipelineStatus;
  logs: SosDiagnosticLogEntry[];
}

export function getAllowSelfSosNotify(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ALLOW_SELF_NOTIFY_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

const initialVapidConfigured = Boolean(
  ((import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? '').trim()
);

const state: SosDiagnosticsSnapshot = {
  realtimePgStatus: 'idle',
  realtimeBroadcastStatus: 'idle',
  lastPollAt: null,
  lastPollCount: 0,
  savedPlatesCount: 0,
  allowSelfNotify: getAllowSelfSosNotify(),
  swPushReceivedCount: 0,
  lastSwPushAt: null,
  pushPipeline: {
    vapid: initialVapidConfigured ? 'VAPID_OK' : 'VAPID_MISSING',
    sw: 'SW_IDLE',
    push: 'SUB_IDLE',
    plate: 'PLATE_IDLE',
    db: 'DB_IDLE',
    endpointHost: null,
    lastError: initialVapidConfigured ? null : 'VITE_VAPID_PUBLIC_KEY is empty in build env',
    lastUpdatedAt: null,
  },
  logs: [],
};

function emitDiagnosticsChange(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(SOS_DIAGNOSTICS_EVENT));
  } catch {
    // Ignore event dispatch errors
  }
}

export function setAllowSelfSosNotify(enabled: boolean): void {
  state.allowSelfNotify = enabled;
  if (typeof window !== 'undefined') {
    try {
      if (enabled) {
        window.localStorage.setItem(ALLOW_SELF_NOTIFY_STORAGE_KEY, '1');
      } else {
        window.localStorage.removeItem(ALLOW_SELF_NOTIFY_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota issues
    }
  }
  addSosDiagnosticLog(
    'info',
    `[self-notify] single-device self-notifications ${enabled ? 'ENABLED' : 'DISABLED'}`
  );
  emitDiagnosticsChange();
}

export function updatePushPipelineStatus(partial: Partial<PushPipelineStatus>): void {
  state.pushPipeline = {
    ...state.pushPipeline,
    ...partial,
    lastUpdatedAt: Date.now(),
  };
  emitDiagnosticsChange();
}

export function recordSwPushReceived(info: {
  timestamp?: number;
  rawFormat?: string;
  title?: string;
  plate?: string | null;
  shown?: boolean;
  error?: string | null;
}): void {
  state.swPushReceivedCount += 1;
  state.lastSwPushAt = info.timestamp ?? Date.now();
  const statusTag = info.shown ? 'SHOWN' : 'SHOW_ERR';
  addSosDiagnosticLog(
    info.shown ? 'match' : 'warn',
    `[sw-push #${state.swPushReceivedCount}] ${statusTag} fmt=${info.rawFormat ?? '?'}${info.plate ? ` plate=${info.plate}` : ''}${info.error ? ` err=${info.error}` : ''}`
  );
}

export function getSosDiagnosticsSnapshot(): SosDiagnosticsSnapshot {
  return {
    ...state,
    allowSelfNotify: getAllowSelfSosNotify(),
    pushPipeline: { ...state.pushPipeline },
    logs: [...state.logs],
  };
}

export function updateSosDiagnosticsStatus(
  partial: Partial<Omit<SosDiagnosticsSnapshot, 'logs'>>
): void {
  Object.assign(state, partial);
  emitDiagnosticsChange();
}

export function addSosDiagnosticLog(
  level: SosDiagnosticLogEntry['level'],
  message: string
): void {
  const entry: SosDiagnosticLogEntry = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
    timestamp: Date.now(),
    level,
    message,
  };
  state.logs = [entry, ...state.logs].slice(0, MAX_DIAGNOSTIC_LOGS);

  if (typeof console !== 'undefined' && level === 'warn') {
    const lower = message.toLowerCase();
    const isTransientRealtimeDrop =
      lower.includes('transport failure') ||
      lower.includes('connection lost') ||
      lower.includes('socket closed') ||
      lower.includes('timed_out');
    if (
      !isTransientRealtimeDrop &&
      (lower.includes('err') ||
        lower.includes('fail') ||
        lower.includes('exception') ||
        lower.includes('rejected'))
    ) {
      console.error('[Parkingsabac SOS]', message);
    }
  }

  emitDiagnosticsChange();
}

export function clearSosDiagnosticLogs(): void {
  state.logs = [];
  emitDiagnosticsChange();
}
