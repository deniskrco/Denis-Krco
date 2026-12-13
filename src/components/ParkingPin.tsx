import React, { useMemo, useState } from 'react';
import L from 'leaflet';
import { Marker, Popup } from 'react-leaflet';
import {
  Ban,
  CheckCircle2,
  Clock,
  Construction,
  Infinity as InfinityIcon,
  MessageSquareText,
  Navigation,
  OctagonAlert,
  ShieldAlert,
} from 'lucide-react';
import { getSpotExpiresAtIso, getSpotTtlMs } from '../hooks/useParkingSpots';
import { isAlertStatus, SPOT_STATUS_LABELS, type ParkingSpot } from '../types/parking';
import { buildParkingSmsHref, SABAC_ZONES, type ParkingZoneId } from '../utils/sabacZones';
import {
  calculateDistanceMeters,
  formatDistance,
  formatMinutesAgo,
  formatRemainingDuration,
  getFreshnessRatio,
  getRemainingMinutes,
} from '../utils/session';

const PLATE_STORAGE_KEY = 'sabac_user_plate';

function readStoredPlate(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(PLATE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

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
const OCTAGON_ALERT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16h.01"/><path d="M12 8v4"/><path d="M15.312 2a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2z"/></svg>`;
const BAN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>`;
const CONSTRUCTION_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="8" rx="1"/><path d="M17 14v7"/><path d="M7 14v7"/><path d="M17 3v3"/><path d="M7 3v3"/><path d="M10 14 2.3 6.3"/><path d="m14 6 7.7 7.7"/><path d="m8 6 8 8"/></svg>`;
const SHIELD_ALERT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>`;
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
  const [plateNumber, setPlateNumber] = useState<string>(() => readStoredPlate());

  const ttlMs = getSpotTtlMs(spot.status);
  const expiresAtIso = getSpotExpiresAtIso(spot);
  const remaining = getRemainingMinutes(expiresAtIso, nowMs);
  const freshness =
    ttlMs !== null ? getFreshnessRatio(expiresAtIso, nowMs, ttlMs) : 1;
  const updatedAgo = formatMinutesAgo(spot.updatedAt || spot.createdAt, nowMs);
  const distanceMeters = userLocation
    ? calculateDistanceMeters(userLocation, { lat: spot.lat, lng: spot.lng })
    : null;

  const isFreeNow = spot.status === 'free_now';
  const isAlwaysFree = spot.status === 'always_free';
  const isTaken = spot.status === 'taken';
  const isDoNotPark = spot.status === 'do_not_park';
  const isNoParking = spot.status === 'no_parking';
  const isRoadworks = spot.status === 'roadworks';
  const isPolice = spot.status === 'police';
  const isAlert = isAlertStatus(spot.status);
  const isParkingSpot = isFreeNow || isAlwaysFree;

  const zoneId: ParkingZoneId = spot.zone || 'free';
  const zoneConfig = SABAC_ZONES[zoneId];
  const smsHref = buildParkingSmsHref(zoneId, plateNumber);

  const handlePlateChange = (value: string) => {
    const formatted = value.toUpperCase();
    setPlateNumber(formatted);
    try {
      window.localStorage.setItem(PLATE_STORAGE_KEY, formatted);
    } catch {
      // Ignore storage quota errors
    }
  };

  const labelText = isFreeNow
    ? `${remaining ?? 45}m`
    : isAlwaysFree
      ? 'FREE'
      : isDoNotPark
        ? 'STOP'
        : isNoParking
          ? 'ZABRANA'
          : isRoadworks
            ? `RADOVI · ${formatRemainingDuration(remaining ?? 1440)}`
            : isPolice
              ? `POL · ${remaining ?? 60}m`
              : 'TAKEN';

  const opacity = isTaken
    ? 0.58
    : ttlMs !== null
      ? Number(Math.max(0.55, freshness).toFixed(2))
      : 1;

  const icon = useMemo(() => {
    let bgHex = '#475569';
    let borderHex = '#ffffff';
    let textHex = '#ffffff';
    let iconSvg = X_SVG;

    if (isFreeNow) {
      bgHex = '#16a34a';
      iconSvg = CHECK_SVG;
    } else if (isAlwaysFree) {
      bgHex = '#2563eb';
      iconSvg = INFINITY_SVG;
    } else if (isDoNotPark) {
      bgHex = '#dc2626';
      iconSvg = OCTAGON_ALERT_SVG;
    } else if (isNoParking) {
      bgHex = '#f97316';
      iconSvg = BAN_SVG;
    } else if (isRoadworks) {
      bgHex = '#f59e0b';
      textHex = '#0f172a';
      iconSvg = CONSTRUCTION_SVG;
    } else if (isPolice) {
      bgHex = '#4f46e5';
      iconSvg = SHIELD_ALERT_SVG;
    } else if (isTaken) {
      bgHex = '#475569';
      borderHex = '#fecdd3';
      textHex = '#ffe4e6';
      iconSvg = X_SVG;
    }

    const scaleClass = isSelected ? 'scale-115' : 'hover:scale-105';
    const ringShadow = isSelected
      ? '0 0 0 4px rgba(15, 23, 42, 0.22), 0 6px 14px rgba(15, 23, 42, 0.28)'
      : '0 4px 10px rgba(15, 23, 42, 0.24)';

    const html = `
      <div style="position:relative;transform:translate(-50%,-100%);width:max-content;">
        <div class="curbfree-pin ${scaleClass}" style="opacity:${opacity};display:flex;flex-direction:column;align-items:center;transition:transform 150ms ease;cursor:pointer;user-select:none;">
          <div style="display:flex;align-items:center;gap:4px;background:${bgHex};color:${textHex};border:2px solid ${borderHex};border-radius:11px;padding:4px 8px;box-shadow:${ringShadow};white-space:nowrap;">
            ${iconSvg}
            <span style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;font-weight:700;line-height:1;letter-spacing:-0.02em;font-variant-numeric:tabular-nums;">
              ${labelText}
            </span>
          </div>
          <div style="width:8px;height:8px;background:${bgHex};transform:rotate(45deg);margin-top:-4px;"></div>
        </div>
      </div>
    `;

    return L.divIcon({
      className: 'curbfree-div-icon',
      html,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
      popupAnchor: [0, -34],
    });
  }, [
    isAlwaysFree,
    isDoNotPark,
    isFreeNow,
    isNoParking,
    isPolice,
    isRoadworks,
    isSelected,
    isTaken,
    labelText,
    opacity,
  ]);

  const defaultHeading = isFreeNow
    ? 'Free Parking Spot'
    : isAlwaysFree
      ? 'Always Free Zone'
      : SPOT_STATUS_LABELS[spot.status];

  const statusHeading = spot.title || defaultHeading;
  const showStatusSubline = isAlert && spot.title && spot.title !== SPOT_STATUS_LABELS[spot.status];

  const directionsUrl = `https://www.openstreetmap.org/directions?to=${spot.lat}%2C${spot.lng}`;

  const confirmBtnClass = isDoNotPark
    ? 'bg-red-600 hover:bg-red-700 text-white'
    : isNoParking
      ? 'bg-orange-500 hover:bg-orange-600 text-white'
      : isRoadworks
        ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
        : isPolice
          ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
          : 'bg-emerald-600 hover:bg-emerald-700 text-white';

  const remainingTextClass = isRoadworks
    ? 'text-amber-700'
    : isPolice
      ? 'text-indigo-700'
      : 'text-emerald-700';

  return (
    <Marker
      ref={(marker) => registerMarkerRef(spot.id, marker)}
      position={[spot.lat, spot.lng]}
      icon={icon}
      zIndexOffset={isSelected ? 1000 : zIndexOffset}
      title={
        remaining !== null
          ? `${statusHeading} (${formatRemainingDuration(remaining)} left)`
          : statusHeading
      }
      eventHandlers={{
        click: () => onSelect(spot),
        popupopen: () => {
          setPlateNumber(readStoredPlate());
          onSelect(spot);
        },
        popupclose: () => onPopupClose(spot.id),
      }}
    >
      <Popup
        maxWidth={320}
        minWidth={272}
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
            {isDoNotPark && (
              <OctagonAlert className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
            )}
            {isNoParking && (
              <Ban className="h-4 w-4 text-orange-500 shrink-0" aria-hidden="true" />
            )}
            {isRoadworks && (
              <Construction className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
            )}
            {isPolice && (
              <ShieldAlert className="h-4 w-4 text-indigo-600 shrink-0" aria-hidden="true" />
            )}
            {isTaken && (
              <Ban className="h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
            )}
            <h3 className="text-sm font-bold tracking-tight text-slate-900 truncate">
              {statusHeading}
            </h3>
          </div>

          {showStatusSubline && (
            <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
              {SPOT_STATUS_LABELS[spot.status]}
            </p>
          )}

          {isParkingSpot && (
            <div className="mt-1.5 flex items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${zoneConfig.badgeClass}`}
              >
                {zoneConfig.label}
              </span>
              <span className="text-[11px] text-slate-500">{zoneConfig.maxDurationNote}</span>
            </div>
          )}

          <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
            <span>Updated {updatedAgo}</span>
            {remaining !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className={`font-mono font-semibold tabular-nums ${remainingTextClass}`}>
                  {formatRemainingDuration(remaining)} left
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

          {isParkingSpot && zoneConfig.smsNumber && smsHref && (
            <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 space-y-2">
              <div className="flex items-center gap-2">
                <label htmlFor={`plate-${spot.id}`} className="sr-only">
                  Registarska oznaka
                </label>
                <input
                  id={`plate-${spot.id}`}
                  type="text"
                  maxLength={16}
                  value={plateNumber}
                  onChange={(e) => handlePlateChange(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  placeholder="Tablice (npr. ŠA123AB)"
                  className="w-full min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold uppercase text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <a
                href={smsHref}
                onClick={(e) => e.stopPropagation()}
                className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-slate-800"
              >
                <MessageSquareText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Plati SMS-om ({zoneConfig.smsNumber})
              </a>
            </div>
          )}

          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
            <span className="font-mono tabular-nums">
              {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}
            </span>
            {!isAlert && (
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700"
              >
                <Navigation className="h-3 w-3" aria-hidden="true" />
                Directions
              </a>
            )}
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
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold shadow-xs transition-colors active:scale-[0.98] disabled:opacity-60 cursor-pointer whitespace-nowrap ${confirmBtnClass}`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {isAlert ? 'Confirm still active' : 'Confirm Free'}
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
              {isAlert ? 'Remove / Resolved' : isTaken ? 'Taken' : 'Mark Taken'}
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
          <div style="position:relative;transform:translate(-50%,-100%);width:max-content;">
            <div class="animate-bounce" style="display:flex;flex-direction:column;align-items:center;">
              <div style="display:flex;align-items:center;gap:4px;border-radius:11px;border:2px solid #ffffff;background:#0f172a;padding:4px 9px;color:#ffffff;box-shadow:0 6px 16px rgba(15,23,42,0.35);white-space:nowrap;">
                ${NEW_PIN_SVG}
                <span style="font-size:11px;font-weight:700;line-height:1;">NEW PIN</span>
              </div>
              <div style="width:8px;height:8px;background:#0f172a;transform:rotate(45deg);margin-top:-4px;"></div>
            </div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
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
