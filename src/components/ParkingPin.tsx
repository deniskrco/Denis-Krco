import React from 'react';
import { AdvancedMarker } from '@vis.gl/react-google-maps';
import { Check, Infinity as InfinityIcon, X } from 'lucide-react';
import type { ParkingSpot } from '../types/parking';
import { getFreshnessRatio, getRemainingMinutes } from '../utils/session';

interface ParkingPinProps {
  spot: ParkingSpot;
  isSelected: boolean;
  nowMs: number;
  zIndex: number;
  onSelect: (spot: ParkingSpot) => void;
}

export const ParkingPin: React.FC<ParkingPinProps> = ({
  spot,
  isSelected,
  nowMs,
  zIndex,
  onSelect,
}) => {
  const remaining = getRemainingMinutes(spot.expiresAt, nowMs);
  const freshness = spot.status === 'free_now' ? getFreshnessRatio(spot.expiresAt, nowMs) : 1;

  const isFreeNow = spot.status === 'free_now';
  const isAlwaysFree = spot.status === 'always_free';
  const isTaken = spot.status === 'taken';

  const bgClass = isFreeNow
    ? 'bg-emerald-600 border-white text-white shadow-emerald-950/30'
    : isAlwaysFree
      ? 'bg-blue-600 border-white text-white shadow-blue-950/30'
      : 'bg-slate-600 border-rose-200 text-rose-100 shadow-slate-900/20';

  const pointerColor = isFreeNow
    ? 'bg-emerald-600'
    : isAlwaysFree
      ? 'bg-blue-600'
      : 'bg-slate-600';

  return (
    <AdvancedMarker
      position={{ lat: spot.lat, lng: spot.lng }}
      zIndex={isSelected ? 1000 : zIndex}
      onClick={() => onSelect(spot)}
      title={
        isFreeNow
          ? `Free now (${remaining ?? 45}m left)`
          : isAlwaysFree
            ? 'Always free parking zone'
            : 'Recently taken'
      }
    >
      <div
        className={`group relative flex flex-col items-center transition-transform duration-150 cursor-pointer select-none ${
          isSelected ? 'scale-125' : 'hover:scale-110'
        }`}
        style={{
          opacity: isTaken ? 0.58 : isFreeNow ? Math.max(0.55, freshness) : 1,
        }}
      >
        <div
          className={`flex items-center gap-1 rounded-xl border-2 px-2 py-1 shadow-md transition-shadow ${bgClass} ${
            isSelected ? 'ring-4 ring-slate-900/20' : ''
          }`}
        >
          {isFreeNow && <Check className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />}
          {isAlwaysFree && <InfinityIcon className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />}
          {isTaken && <X className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />}

          <span className="font-mono text-[11px] font-bold tracking-tight tabular-nums leading-none">
            {isFreeNow ? `${remaining ?? 45}m` : isAlwaysFree ? 'FREE' : 'TAKEN'}
          </span>
        </div>
        <div className={`-mt-1 h-2 w-2 rotate-45 ${pointerColor}`} />
      </div>
    </AdvancedMarker>
  );
};

interface UserLocationBeaconProps {
  position: { lat: number; lng: number };
}

export const UserLocationBeacon: React.FC<UserLocationBeaconProps> = ({ position }) => {
  return (
    <AdvancedMarker position={position} zIndex={500} title="Your current location">
      <div className="relative flex h-6 w-6 items-center justify-center">
        <span className="absolute h-6 w-6 rounded-full bg-blue-500/25 animate-ping" />
        <span className="relative h-3.5 w-3.5 rounded-full border-2 border-white bg-blue-600 shadow-md" />
      </div>
    </AdvancedMarker>
  );
};
