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
  if (kind === 'taxi') return '#ca8a04';
  if (kind === 'bus') return '#0284c7';
  return '#16a34a';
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
      ? 'bg-yellow-400 text-slate-950 border-slate-900'
      : kind === 'bus'
        ? 'bg-sky-600 text-white border-sky-700'
        : 'bg-green-600 text-white border-green-700';

  return (
    <div
      role="region"
      aria-label={rp.ariaLabel}
      className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-slate-300 bg-white/95 px-3 py-2.5 text-slate-900 shadow-lg"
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
        <p className="truncate text-xs font-bold text-slate-900">{label}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-slate-600">
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Route className="h-3 w-3 shrink-0" aria-hidden="true" />
            {usedUserLocation ? rp.fromUser : rp.fromCenter}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono font-bold tabular-nums text-slate-900">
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
        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
};
