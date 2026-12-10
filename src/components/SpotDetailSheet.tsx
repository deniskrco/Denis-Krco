import React from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Infinity as InfinityIcon,
  Navigation,
  X,
} from 'lucide-react';
import type { ParkingSpot } from '../types/parking';
import {
  calculateDistanceMeters,
  formatDistance,
  formatMinutesAgo,
  getRemainingMinutes,
} from '../utils/session';

interface SpotDetailSheetProps {
  spot: ParkingSpot;
  userLocation: { lat: number; lng: number } | null;
  nowMs: number;
  isUpdating: boolean;
  actionError: string | null;
  onClose: () => void;
  onConfirmFree: (spotId: string) => Promise<void>;
  onMarkTaken: (spotId: string) => Promise<void>;
}

export const SpotDetailSheet: React.FC<SpotDetailSheetProps> = ({
  spot,
  userLocation,
  nowMs,
  isUpdating,
  actionError,
  onClose,
  onConfirmFree,
  onMarkTaken,
}) => {
  const remaining = getRemainingMinutes(spot.expiresAt, nowMs);
  const updatedAgo = formatMinutesAgo(spot.lastConfirmedAt, nowMs);
  const distanceMeters = userLocation
    ? calculateDistanceMeters(userLocation, { lat: spot.lat, lng: spot.lng })
    : null;

  const isFreeNow = spot.status === 'free_now';
  const isAlwaysFree = spot.status === 'always_free';
  const isTaken = spot.status === 'taken';

  const statusHeading = isFreeNow
    ? 'Free Parking Spot'
    : isAlwaysFree
      ? 'Always Free Zone'
      : 'Recently Taken';

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}`;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 sm:inset-auto sm:right-6 sm:bottom-6 sm:w-[400px]">
      <div className="rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {isFreeNow && (
                <Clock className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
              )}
              {isAlwaysFree && (
                <InfinityIcon className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
              )}
              {isTaken && (
                <Ban className="h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
              )}
              <h2 className="text-lg font-bold tracking-tight text-slate-900 truncate">
                {statusHeading}
              </h2>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span>Confirmed {updatedAgo}</span>
              {isFreeNow && remaining !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {remaining}m left
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {spot.confirmCount} {spot.confirmCount === 1 ? 'confirmation' : 'confirmations'}
              </span>
              {distanceMeters !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatDistance(distanceMeters)} away</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close spot details"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {spot.note ? (
          <p className="mt-3 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800">
            {spot.note}
          </p>
        ) : (
          <p className="mt-3 text-xs text-slate-400">
            No additional driver notes provided.
          </p>
        )}

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
          <span className="font-mono tabular-nums">
            {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}
          </span>
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700"
          >
            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
            Directions
          </a>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            {actionError}
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => void onConfirmFree(spot.id)}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Confirm Still Free
          </button>

          <button
            type="button"
            disabled={isUpdating || isTaken}
            onClick={() => void onMarkTaken(spot.id)}
            className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 transition-all hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 active:scale-[0.98] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />
            {isTaken ? 'Marked Taken' : 'Mark as Taken'}
          </button>
        </div>
      </div>
    </div>
  );
};
