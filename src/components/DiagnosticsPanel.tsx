import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2, MapPin, RefreshCw, ShieldAlert } from 'lucide-react';
import { getCurrentPositionWithFallback, type GpsAccuracyMode } from '../utils/geoProximity';
import { getLastRuntimeError, type RuntimeErrorRecord } from '../utils/runtimeErrors';

interface DiagnosticSnapshot {
  isSecureContext: boolean;
  isStandalonePwa: boolean;
  uaSummary: string;
  hasGeolocation: boolean;
  hasNotification: boolean;
  geoPermission: string;
  notifPermissionApi: string;
  notifPermissionProp: string;
  lastError: RuntimeErrorRecord | null;
}

type GpsTestState =
  | { status: 'idle' }
  | { status: 'testing' }
  | { status: 'ok'; lat: number; lng: number; accuracy: number; mode: GpsAccuracyMode }
  | { status: 'error'; code: number; codeLabel: string; message: string };

type NotifTestState =
  | { status: 'idle' }
  | { status: 'testing' }
  | { status: 'done'; value: string };

function getGeoErrorLabel(code: number): string {
  if (code === 1) return 'PERMISSION_DENIED';
  if (code === 2) return 'POSITION_UNAVAILABLE';
  if (code === 3) return 'TIMEOUT';
  return 'UNKNOWN';
}

function summarizeUserAgent(): string {
  if (typeof navigator === 'undefined') return 'Nepoznato';
  const lower = (navigator.userAgent || '').toLowerCase();

  let os = 'Desktop / Ostalo';
  if (/iphone|ipad|ipod/.test(lower)) os = 'iOS';
  else if (/android/.test(lower)) os = 'Android';
  else if (/windows/.test(lower)) os = 'Windows';
  else if (/mac os x|macintosh/.test(lower)) os = 'macOS';
  else if (/linux/.test(lower)) os = 'Linux';

  let browser = 'Ostalo';
  if (/edg\//.test(lower)) browser = 'Edge';
  else if (/opr\/|opera/.test(lower)) browser = 'Opera';
  else if (/crios|chrome/.test(lower)) browser = 'Chrome';
  else if (/fxios|firefox/.test(lower)) browser = 'Firefox';
  else if (/safari/.test(lower)) browser = 'Safari';

  return `${os} · ${browser}`;
}

function checkIsStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const matchStandalone = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
    const iosStandalone = Boolean((navigator as unknown as { standalone?: boolean }).standalone);
    return matchStandalone || iosStandalone;
  } catch {
    return false;
  }
}

async function queryPermissionState(name: PermissionName): Promise<string> {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
    return 'nije podržano';
  }
  try {
    const status = await navigator.permissions.query({ name });
    return status.state || 'nije podržano';
  } catch {
    return 'nije podržano';
  }
}

async function collectSnapshot(): Promise<DiagnosticSnapshot> {
  const isSecureContext = typeof window !== 'undefined' ? Boolean(window.isSecureContext) : false;
  const hasGeolocation = typeof navigator !== 'undefined' && 'geolocation' in navigator;
  const hasNotification =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    typeof window.Notification !== 'undefined';

  const [geoPermission, notifPermissionApi] = await Promise.all([
    queryPermissionState('geolocation'),
    queryPermissionState('notifications' as PermissionName),
  ]);

  let notifPermissionProp = 'nije podržano';
  if (hasNotification) {
    try {
      notifPermissionProp = window.Notification.permission;
    } catch {
      notifPermissionProp = 'nije podržano';
    }
  }

  return {
    isSecureContext,
    isStandalonePwa: checkIsStandalonePwa(),
    uaSummary: summarizeUserAgent(),
    hasGeolocation,
    hasNotification,
    geoPermission,
    notifPermissionApi,
    notifPermissionProp,
    lastError: getLastRuntimeError(),
  };
}

interface DiagnosticsPanelProps {
  tone?: 'dark' | 'light';
}

export const DiagnosticsPanel: React.FC<DiagnosticsPanelProps> = ({ tone = 'dark' }) => {
  const isDark = tone === 'dark';
  const [snapshot, setSnapshot] = useState<DiagnosticSnapshot | null>(null);
  const [gpsState, setGpsState] = useState<GpsTestState>({ status: 'idle' });
  const [notifState, setNotifState] = useState<NotifTestState>({ status: 'idle' });

  const refresh = useCallback(async () => {
    setSnapshot(await collectSnapshot());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleTestGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsState({
        status: 'error',
        code: 0,
        codeLabel: 'UNSUPPORTED',
        message: 'navigator.geolocation nije podržan u ovom pregledaču.',
      });
      return;
    }

    setGpsState({ status: 'testing' });
    getCurrentPositionWithFallback(
      (pos, mode) => {
        setGpsState({
          status: 'ok',
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          mode,
        });
        void refresh();
      },
      (err) => {
        setGpsState({
          status: 'error',
          code: err.code,
          codeLabel: getGeoErrorLabel(err.code),
          message: err.message || '(prazna poruka)',
        });
        void refresh();
      }
    );
  };

  const handleTestNotifications = async () => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      typeof window.Notification === 'undefined'
    ) {
      setNotifState({ status: 'done', value: 'nije podržano' });
      return;
    }

    setNotifState({ status: 'testing' });
    try {
      const value = await new Promise<string>((resolve) => {
        let settled = false;
        const done = (v: string) => {
          if (settled) return;
          settled = true;
          resolve(v);
        };
        const maybePromise = window.Notification.requestPermission((legacyPerm) => {
          done(String(legacyPerm));
        });
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then((v) => done(String(v))).catch(() => {
            try {
              done(window.Notification.permission);
            } catch {
              done('error');
            }
          });
        }
      });
      setNotifState({ status: 'done', value });
    } catch {
      try {
        setNotifState({ status: 'done', value: window.Notification.permission });
      } catch {
        setNotifState({ status: 'done', value: 'nije podržano' });
      }
    } finally {
      void refresh();
    }
  };

  const rowClass = isDark
    ? 'flex items-center justify-between gap-2 border-b border-white/10 py-1.5 text-[11px] last:border-b-0'
    : 'flex items-center justify-between gap-2 border-b border-slate-200 py-1.5 text-[11px] last:border-b-0';
  const labelClass = isDark ? 'text-slate-300' : 'text-slate-600';
  const valClass = isDark
    ? 'font-mono text-[11px] font-bold text-white text-right break-all'
    : 'font-mono text-[11px] font-bold text-slate-900 text-right break-all';

  return (
    <section
      aria-label="Dijagnostika"
      className={
        isDark
          ? 'rounded-xl border border-amber-400/30 bg-slate-900/90 p-3.5 text-white space-y-3'
          : 'rounded-xl border border-amber-300 bg-amber-50/50 p-3.5 text-slate-900 space-y-3'
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldAlert
            className={`h-4 w-4 shrink-0 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}
            aria-hidden="true"
          />
          <h3 className="truncate text-xs font-extrabold tracking-tight">Dijagnostika</h3>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className={
            isDark
              ? 'inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/20'
              : 'inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100'
          }
        >
          <RefreshCw className="h-3 w-3 shrink-0" aria-hidden="true" />
          Osveži
        </button>
      </div>

      <div
        className={
          isDark
            ? 'rounded-lg border border-white/10 bg-black/25 px-3 py-1'
            : 'rounded-lg border border-slate-200 bg-white px-3 py-1'
        }
      >
        {snapshot ? (
          <>
            <div className={rowClass}>
              <span className={labelClass}>HTTPS (isSecureContext)</span>
              <span className={valClass}>{snapshot.isSecureContext ? 'da' : 'ne'}</span>
            </div>
            <div className={rowClass}>
              <span className={labelClass}>Režim rada</span>
              <span className={valClass}>
                {snapshot.isStandalonePwa ? 'Instalirana PWA (standalone)' : 'Običan tab'}
              </span>
            </div>
            <div className={rowClass}>
              <span className={labelClass}>Uređaj / pregledač</span>
              <span className={valClass}>{snapshot.uaSummary}</span>
            </div>
            <div className={rowClass}>
              <span className={labelClass}>Permissions API: geolocation</span>
              <span className={valClass}>{snapshot.geoPermission}</span>
            </div>
            <div className={rowClass}>
              <span className={labelClass}>Permissions API: notifications</span>
              <span className={valClass}>{snapshot.notifPermissionApi}</span>
            </div>
            <div className={rowClass}>
              <span className={labelClass}>Notification.permission</span>
              <span className={valClass}>{snapshot.notifPermissionProp}</span>
            </div>
            <div className={rowClass}>
              <span className={labelClass}>Poslednja JS greška</span>
              <span className={valClass}>
                {snapshot.lastError
                  ? `[${snapshot.lastError.kind} · ${snapshot.lastError.at}] ${snapshot.lastError.message}`
                  : 'nema'}
              </span>
            </div>
          </>
        ) : (
          <p className={`py-2 text-[11px] ${labelClass}`}>Provera stanja...</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={handleTestGps}
          disabled={gpsState.status === 'testing'}
          className="flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
        >
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {gpsState.status === 'testing' ? 'Provera GPS...' : 'Testiraj GPS'}
        </button>

        <button
          type="button"
          onClick={() => void handleTestNotifications()}
          disabled={notifState.status === 'testing'}
          className="flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {notifState.status === 'testing' ? 'Provera...' : 'Testiraj obaveštenja'}
        </button>
      </div>

      {gpsState.status === 'ok' && (
        <div
          className={
            isDark
              ? 'flex items-start gap-2 rounded-lg border border-emerald-400/35 bg-emerald-950/60 px-3 py-2 font-mono text-[11px] text-emerald-100'
              : 'flex items-start gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 font-mono text-[11px] text-emerald-950'
          }
        >
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
          <div className="min-w-0 break-all leading-snug">
            <div>lat: {gpsState.lat.toFixed(6)}</div>
            <div>lng: {gpsState.lng.toFixed(6)}</div>
            <div>accuracy: {gpsState.accuracy} m</div>
            <div>
              tačnost:{' '}
              {gpsState.mode === 'high' ? 'visoka tačnost (GPS)' : 'brza lokacija (mreža/Wi-Fi)'}
            </div>
          </div>
        </div>
      )}

      {gpsState.status === 'error' && (
        <div
          className={
            isDark
              ? 'rounded-lg border border-rose-400/40 bg-rose-950/60 px-3 py-2 font-mono text-[11px] text-rose-100 break-words leading-snug'
              : 'rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 font-mono text-[11px] text-rose-900 break-words leading-snug'
          }
        >
          <div>
            error.code: {gpsState.code} ({gpsState.codeLabel})
          </div>
          <div>error.message: {gpsState.message}</div>
        </div>
      )}

      {notifState.status === 'done' && (
        <div
          className={
            isDark
              ? 'rounded-lg border border-indigo-400/40 bg-indigo-950/60 px-3 py-2 font-mono text-[11px] text-indigo-100'
              : 'rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-2 font-mono text-[11px] text-indigo-950'
          }
        >
          Notification.requestPermission() → {notifState.value}
        </div>
      )}
    </section>
  );
};
