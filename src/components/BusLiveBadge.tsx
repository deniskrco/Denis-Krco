import React, { useEffect, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

export const BUS_LIVE_THRESHOLD_MS = 3 * 60 * 1000;

export function isBusTimestampLive(
  lastUpdatedAt: string | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!lastUpdatedAt) return false;
  const parsedMs = Date.parse(lastUpdatedAt);
  if (!Number.isFinite(parsedMs)) return false;
  const ageMs = nowMs - parsedMs;
  return ageMs <= BUS_LIVE_THRESHOLD_MS;
}

interface BusLiveBadgeProps {
  lastUpdatedAt: string | null | undefined;
  nowMs?: number;
  className?: string;
}

export const BusLiveBadge: React.FC<BusLiveBadgeProps> = ({
  lastUpdatedAt,
  nowMs,
  className = '',
}) => {
  const { t } = useLanguage();
  const [internalNowMs, setInternalNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (nowMs !== undefined || !lastUpdatedAt) return;
    const timer = window.setInterval(() => {
      setInternalNowMs(Date.now());
    }, 15000);
    return () => window.clearInterval(timer);
  }, [lastUpdatedAt, nowMs]);

  const effectiveNow = nowMs ?? internalNowMs;
  const parsedMs = lastUpdatedAt ? Date.parse(lastUpdatedAt) : NaN;
  const isValid = Number.isFinite(parsedMs);
  const ageMs = isValid ? Math.max(0, effectiveNow - parsedMs) : Infinity;
  const isLive = isValid && ageMs <= BUS_LIVE_THRESHOLD_MS;

  if (!isLive) {
    return (
      <span
        className={`inline-flex shrink-0 items-center rounded-full border border-slate-200/70 bg-slate-100/90 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 ${className}`}
      >
        {t.buses.statusSchedule}
      </span>
    );
  }

  const minsAgo = Math.floor(ageMs / 60000);
  const relativeLabel =
    minsAgo < 1 ? t.buses.statusJustNow : t.buses.freshMinsAgo(minsAgo);

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/95 px-2.5 py-0.5 text-[10px] text-emerald-800 ${className}`}
    >
      <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      <span className="font-extrabold tracking-wide">{t.buses.statusLive}</span>
      <span className="text-[9px] font-semibold text-emerald-700">
        {relativeLabel}
      </span>
    </span>
  );
};
