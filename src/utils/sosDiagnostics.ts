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

export interface SosDiagnosticsSnapshot {
  realtimePgStatus: RealtimeChannelState;
  realtimeBroadcastStatus: RealtimeChannelState;
  lastPollAt: number | null;
  lastPollCount: number;
  savedPlatesCount: number;
  allowSelfNotify: boolean;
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

const state: SosDiagnosticsSnapshot = {
  realtimePgStatus: 'idle',
  realtimeBroadcastStatus: 'idle',
  lastPollAt: null,
  lastPollCount: 0,
  savedPlatesCount: 0,
  allowSelfNotify: getAllowSelfSosNotify(),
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

export function getSosDiagnosticsSnapshot(): SosDiagnosticsSnapshot {
  return {
    ...state,
    allowSelfNotify: getAllowSelfSosNotify(),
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

  if (typeof console !== 'undefined') {
    if (level === 'warn') {
      console.warn('[Parkingsabac SOS]', message);
    } else {
      console.info('[Parkingsabac SOS]', message);
    }
  }

  emitDiagnosticsChange();
}

export function clearSosDiagnosticLogs(): void {
  state.logs = [];
  emitDiagnosticsChange();
}
