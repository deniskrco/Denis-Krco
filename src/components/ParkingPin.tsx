import React, { useMemo } from 'react';
import L from 'leaflet';
import { Marker, Popup } from 'react-leaflet';
import {
  Ban,
  CheckCircle2,
  Clock,
  Infinity as InfinityIcon,
  Navigation,
} from 'lucide-react';
import { getSpotExpiresAtIso } from '../hooks/useParkingSpots';
import type { ParkingSpot } from '../types/parking';
import {
  calculateDistanceMeters,
  formatDistance,
  formatMinutesAgo,
  getFreshnessRatio,
  getRemainingMinutes,
} from '../utils/session';

interface ParkingPinProps {
  spot: ParkingSpot;
  isSelected: boolean;
  userLocation: { lat: number; lng: number } | null;
  nowMs: number;
  zIndexOffset: number;
  isUpdating: boolean;
  actionError: string | null;
  registerMarkerRef: (spotId: string, marker: L.Marker | null) => void;
  onSelect: (spot: ParkingSpot) => void;
  onPopupClose: (spotId: string) => void;
  onConfirmFree: (spotId: string) => Promise<void>;
  onMarkTaken: (spotId: string) => Promise<void>;
}

const CHECK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;
const INFINITY_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z"/></svg>`;
const X_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
const NEW_PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><path d="M12 7v6"/><path d="M9 10h6"/></svg>`;

export const ParkingPin: React.FC<ParkingPinProps> = ({
  spot,
  isSelected,
  userLocation,
  nowMs,
  zIndexOffset,
  isUpdating,
  actionError,
  registerMarkerRef,
  onSelect,
  onPopupClose,
  onConfirmFree,
  onMarkTaken,
}) => {
  const expiresAtIso = getSpotExpiresAtIso(spot);
  const remaining = getRemainingMinutes(expiresAtIso, nowMs);
  const freshness = spot.status === 'free_now' ? getFreshnessRatio(expiresAtIso, nowMs) : 1;
  const updatedAgo = formatMinutesAgo(spot.updatedAt || spot.createdAt, nowMs);
  const distanceMeters = userLocation
    ? calculateDistanceMeters(userLocation, { lat: spot.lat, lng: spot.lng })
    : null;

  const isFreeNow = spot.status === 'free_now';
  const isAlwaysFree = spot.status === 'always_free';
  const isTaken = spot.status === 'taken';

  const labelText = isFreeNow ? `${remaining ?? 45}m` : isAlwaysFree ? 'FREE' : 'TAKEN';
  const opacity = isTaken ? 0.58 : isFreeNow ? Number(Math.max(0.55, freshness).toFixed(2)) : 1;

  const icon = useMemo(() => {
    const bgHex = isFreeNow ? '#16a34a' : isAlwaysFree ? '#2563eb' : '#475569';
    const borderHex = isTaken ? '#fecdd3' : '#ffffff';
    const textHex = isTaken ? '#ffe4e6' : '#ffffff';
    const iconSvg = isFreeNow ? CHECK_SVG : isAlwaysFree ? INFINITY_SVG : X_SVG;
    const scaleClass = isSelected ? 'scale-115' : 'hover:scale-105';
    const ringShadow = isSelected
      ? '0 0 0 4px rgba(15, 23, 42, 0.22), 0 6px 14px rgba(15, 23, 42, 0.28)'
      : '0 4px 10px rgba(15, 23, 42, 0.24)';

    const html = `
      <div class="curbfree-pin ${scaleClass}" style="opacity:${opacity};display:flex;flex-direction:column;align-items:center;transition:transform 150ms ease;cursor:pointer;user-select:none;">
        <div style="display:flex;align-items:center;gap:4px;background:${bgHex};color:${textHex};border:2px solid ${borderHex};border-radius:11px;padding:4px 8px;box-shadow:${ringShadow};white-space:nowrap;">
          ${iconSvg}
          <span style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;font-weight:700;line-height:1;letter-spacing:-0.02em;font-variant-numeric:tabular-nums;">
            ${labelText}
          </span>
        </div>
        <div style="width:8px;height:8px;background:${bgHex};transform:rotate(45deg);margin-top:-4px;"></div>
      </div>
    `;

    return L.divIcon({
      className: 'curbfree-div-icon',
      html,
      iconSize: [74, 34],
      iconAnchor: [37, 32],
      popupAnchor: [0, -30],
    });
  }, [isAlwaysFree, isFreeNow, isSelected, isTaken, labelText, opacity]);

  const statusHeading =
    spot.title ||
    (isFreeNow
      ? 'Free Parking Spot'
      : isAlwaysFree
        ? 'Always Free Zone'
        : 'Recently Taken');

  const directionsUrl = `https://www.openstreetmap.org/directions?to=${spot.lat}%2C${spot.lng}`;

  return (
    <Marker
      ref={(marker) => registerMarkerRef(spot.id, marker)}
      position={[spot.lat, spot.lng]}
      icon={icon}
      zIndexOffset={isSelected ? 1000 : zIndexOffset}
      title={
        isFreeNow
          ? `${statusHeading} (${remaining ?? 45}m left)`
          : isAlwaysFree
            ? `${statusHeading} (Always free)`
            : `${statusHeading} (Taken)`
      }
      eventHandlers={{
        click: () => onSelect(spot),
        popupopen: () => onSelect(spot),
        popupclose: () => onPopupClose(spot.id),
      }}
    >
      <Popup
        maxWidth={310}
        minWidth={264}
        autoPan={true}
        autoPanPaddingTopLeft={[16, 76]}
        autoPanPaddingBottomRight={[16, 92]}
        closeButton={true}
      >
        <div
          className="text-slate-900 select-text"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2 pr-5">
            {isFreeNow && (
              <Clock className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
            )}
            {isAlwaysFree && (
              <InfinityIcon className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
            )}
            {isTaken && (
              <Ban className="h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
            )}
            <h3 className="text-sm font-bold tracking-tight text-slate-900 truncate">
              {statusHeading}
            </h3>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
            <span>Updated {updatedAgo}</span>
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
              {spot.confirmations} {spot.confirmations === 1 ? 'confirmation' : 'confirmations'}
            </span>
            {distanceMeters !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatDistance(distanceMeters)}</span>
              </>
            )}
          </div>

          {spot.description ? (
            <p className="mt-2.5 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-800">
              {spot.description}
            </p>
          ) : (
            <p className="mt-2 text-[11px] text-slate-400">
              No additional driver notes provided.
            </p>
          )}

          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
            <span className="font-mono tabular-nums">
              {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}
            </span>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700"
            >
              <Navigation className="h-3 w-3" aria-hidden="true" />
              Directions
            </a>
          </div>

          {isSelected && actionError && (
            <div
              role="alert"
              className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] font-medium text-rose-800"
            >
              {actionError}
            </div>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isUpdating}
              onClick={(e) => {
                e.stopPropagation();
                void onConfirmFree(spot.id);
              }}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Confirm Free
            </button>

            <button
              type="button"
              disabled={isUpdating || isTaken}
              onClick={(e) => {
                e.stopPropagation();
                void onMarkTaken(spot.id);
              }}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 active:scale-[0.98] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {isTaken ? 'Taken' : 'Mark Taken'}
            </button>
          </div>
        </div>
      </Popup>
    </Marker>
  );
};

interface UserLocationBeaconProps {
  position: { lat: number; lng: number };
}

export const UserLocationBeacon: React.FC<UserLocationBeaconProps> = ({ position }) => {
  const icon = useMemo(
    () =>
      L.divIcon({
        className: 'curbfree-div-icon',
        html: `
          <div style="position:relative;display:flex;width:24px;height:24px;align-items:center;justify-content:center;">
            <span class="animate-ping" style="position:absolute;width:24px;height:24px;border-radius:9999px;background:rgba(59,130,246,0.28);"></span>
            <span style="position:relative;width:14px;height:14px;border-radius:9999px;border:2px solid #ffffff;background:#2563eb;box-shadow:0 2px 6px rgba(15,23,42,0.3);"></span>
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      }),
    []
  );

  return (
    <Marker
      position={[position.lat, position.lng]}
      icon={icon}
      interactive={false}
      zIndexOffset={500}
      title="Your current location"
    />
  );
};

interface DraftSpotPinProps {
  position: { lat: number; lng: number };
}

export const DraftSpotPin: React.FC<DraftSpotPinProps> = ({ position }) => {
  const icon = useMemo(
    () =>
      L.divIcon({
        className: 'curbfree-div-icon',
        html: `
          <div class="animate-bounce" style="display:flex;flex-direction:column;align-items:center;">
            <div style="display:flex;align-items:center;gap:4px;border-radius:11px;border:2px solid #ffffff;background:#0f172a;padding:4px 9px;color:#ffffff;box-shadow:0 6px 16px rgba(15,23,42,0.35);white-space:nowrap;">
              ${NEW_PIN_SVG}
              <span style="font-size:11px;font-weight:700;line-height:1;">NEW SPOT</span>
            </div>
            <div style="width:8px;height:8px;background:#0f172a;transform:rotate(45deg);margin-top:-4px;"></div>
          </div>
        `,
        iconSize: [104, 38],
        iconAnchor: [52, 36],
      }),
    []
  );

  return (
    <Marker
      position={[position.lat, position.lng]}
      icon={icon}
      interactive={false}
      zIndexOffset={1200}
    />
  );
};
