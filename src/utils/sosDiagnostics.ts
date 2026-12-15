export const SOS_DIAGNOSTICS_EVENT = 'parkingsabac:sos-diagnostics-changed';
const MAX_DIAGNOSTIC_LOGS = 25;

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
  logs: SosDiagnosticLogEntry[];
}

const state: SosDiagnosticsSnapshot = {
  realtimePgStatus: 'idle',
  realtimeBroadcastStatus: 'idle',
  lastPollAt: null,
  lastPollCount: 0,
  savedPlatesCount: 0,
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

export function getSosDiagnosticsSnapshot(): SosDiagnosticsSnapshot {
  return {
    ...state,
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
