export interface RuntimeErrorRecord {
  kind: 'onerror' | 'unhandledrejection';
  message: string;
  at: string;
}

let lastRuntimeError: RuntimeErrorRecord | null = null;
let installed = false;

function formatReason(reason: unknown): string {
  if (reason instanceof Error) {
    return reason.message || reason.name || 'Unknown Error';
  }
  if (typeof reason === 'string') {
    return reason || 'Empty error';
  }
  try {
    return JSON.stringify(reason);
  } catch {
    return String(reason);
  }
}

export function installRuntimeErrorCapture(): void {
  if (typeof window === 'undefined' || installed) return;
  installed = true;

  window.addEventListener('error', (event) => {
    const msg = event.message || formatReason(event.error);
    lastRuntimeError = {
      kind: 'onerror',
      message: msg,
      at: new Date().toLocaleTimeString(),
    };
  });

  window.addEventListener('unhandledrejection', (event) => {
    lastRuntimeError = {
      kind: 'unhandledrejection',
      message: formatReason(event.reason),
      at: new Date().toLocaleTimeString(),
    };
  });
}

export function getLastRuntimeError(): RuntimeErrorRecord | null {
  return lastRuntimeError;
}
