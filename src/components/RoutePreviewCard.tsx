import React from 'react';
import { Bus, Car, CarTaxiFront, Route, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { formatDistance } from '../utils/session';

export type RouteTargetKind = 'parking' | 'taxi' | 'bus';

export const ROUTE_PREVIEW_BOUNDS = {
  minLat: 44.55,
  maxLat: 44.95,
  minLng: 19.45,
  maxLng: 19.95,
} as const;

export function isWithinRoutePreviewBounds(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= ROUTE_PREVIEW_BOUNDS.minLat &&
    lat <= ROUTE_PREVIEW_BOUNDS.maxLat &&
    lng >= ROUTE_PREVIEW_BOUNDS.minLng &&
    lng <= ROUTE_PREVIEW_BOUNDS.maxLng
  );
}

export function estimateApproxMinutes(distanceMeters: number): number {
  return Math.max(1, Math.round(distanceMeters / 450));
}

export function getRouteKindColor(kind: RouteTargetKind): string {
  if (kind === 'taxi') return '#d97706';
  if (kind === 'bus') return '#0284c7';
  return '#059669';
}

interface RoutePreviewCardProps {
  kind: RouteTargetKind;
  label: string;
  usedUserLocation: boolean;
  distanceMeters: number;
  onClose: () => void;
}

export const RoutePreviewCard: React.FC<RoutePreviewCardProps> = ({
  kind,
  label,
  usedUserLocation,
  distanceMeters,
  onClose,
}) => {
  const { t } = useLanguage();
  const rp = t.map.routePreview;
  const approxMins = estimateApproxMinutes(distanceMeters);

  const badgeClass =
    kind === 'taxi'
      ? 'bg-amber-100 text-amber-800 border-amber-300/80'
      : kind === 'bus'
        ? 'bg-sky-100 text-sky-800 border-sky-300/80'
        : 'bg-emerald-100 text-emerald-800 border-emerald-300/80';

  return (
    <div
      role="region"
      aria-label={rp.ariaLabel}
      className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white/94 px-3 py-2.5 shadow-lg backdrop-blur-md"
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${badgeClass}`}
        aria-hidden="true"
      >
        {kind === 'taxi' ? (
          <CarTaxiFront className="h-4 w-4" />
        ) : kind === 'bus' ? (
          <Bus className="h-4 w-4" />
        ) : (
          <Car className="h-4 w-4" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-extrabold text-slate-900">{label}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-slate-600">
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Route className="h-3 w-3 shrink-0" aria-hidden="true" />
            {usedUserLocation ? rp.fromUser : rp.fromCenter}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono font-extrabold tabular-nums text-slate-900">
            {formatDistance(distanceMeters)}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-semibold text-slate-700">{rp.approxTime(approxMins)}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label={rp.closeAria}
        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200/80 bg-slate-50/90 text-slate-600 transition-all duration-200 hover:bg-slate-100 hover:text-slate-900 active:scale-[0.95]"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
};
