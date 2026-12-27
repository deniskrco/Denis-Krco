import React, { useMemo } from 'react';
import L from 'leaflet';
import { Marker, Popup } from 'react-leaflet';
import { Navigation, Phone } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useIsMobile } from '../hooks/useIsMobile';
import type { TaxiDriverLocation } from '../types/parking';
import { calculateDistanceMeters, formatDistance } from '../utils/session';
import {
  buildTaxiGoogleMapsUrl,
  getTaxiAgeMinutes,
  sanitizePhoneForTel,
} from '../utils/taxiRadar';

interface TaxiSingleMarkerProps {
  taxi: TaxiDriverLocation;
  isSelected: boolean;
  userLocation: { lat: number; lng: number } | null;
  nowMs: number;
  onSelect: (taxi: TaxiDriverLocation) => void;
}

const TaxiSingleMarker: React.FC<TaxiSingleMarkerProps> = ({
  taxi,
  isSelected,
  userLocation,
  nowMs,
  onSelect,
}) => {
  const { t } = useLanguage();
  const isMobile = useIsMobile();
  const ageMinutes = getTaxiAgeMinutes(taxi.updated_at, nowMs);
  const freshnessLabel =
    ageMinutes < 1 ? t.taxi.nearest.freshNow : t.taxi.nearest.freshMinsAgo(ageMinutes);

  const distanceMeters = userLocation
    ? calculateDistanceMeters(userLocation, { lat: taxi.lat, lng: taxi.lng })
    : null;

  const telHref = sanitizePhoneForTel(taxi.phone);
  const mapsUrl = buildTaxiGoogleMapsUrl(taxi, userLocation);

  const icon = useMemo(() => {
    const scale = isSelected ? 'transform:scale(1.12);' : '';
    const strokeWidth = isSelected ? '2.5' : '2';
    const boxW = isMobile ? 28 : 54;
    const boxH = isMobile ? 30 : 52;
    const svgW = isMobile ? 19 : 26;
    const svgH = isMobile ? 24 : 33;

    return L.divIcon({
      className: 'curbfree-div-icon',
      html: `
        <div style="position:relative;width:${boxW}px;height:${boxH}px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;pointer-events:none;font-family:'Plus Jakarta Sans',system-ui,-apple-system,sans-serif;">
          <div style="display:flex;flex-direction:column;align-items:center;pointer-events:auto;cursor:pointer;user-select:none;transform-origin:center bottom;${scale}filter:drop-shadow(0 2px 3px rgba(15,23,42,0.28));">
            ${
              isMobile
                ? ''
                : `<span style="
                    margin-bottom:2px;
                    padding:1px 5px;
                    border-radius:4px;
                    background:#facc15;
                    border:1.5px solid #111827;
                    color:#111827;
                    font-size:8px;
                    font-weight:900;
                    line-height:1.15;
                    letter-spacing:0.04em;
                    white-space:nowrap;
                  ">TAXI</span>`
            }
            <svg width="${svgW}" height="${svgH}" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M15 36.5C15 36.5 28 24.4 28 14.5C28 7.3203 22.1797 1.5 15 1.5C7.8203 1.5 2 7.3203 2 14.5C2 24.4 15 36.5 15 36.5Z" fill="#facc15" stroke="#111827" stroke-width="${strokeWidth}" stroke-linejoin="round"/>
              <g transform="translate(8,7.5)" stroke="#111827" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none">
                <path d="M5 1.5h4"/>
                <path d="m12.8 4.6-1.2 1.2-1-2.2A1.4 1.4 0 0 0 9.3 2.8H4.7a1.4 1.4 0 0 0-1.3.8l-1 2.2-1.2-1.2"/>
                <rect width="12" height="5.6" x="1" y="5.8" rx="1.4"/>
                <circle cx="3.6" cy="8.6" r="0.5" fill="#111827"/>
                <circle cx="10.4" cy="8.6" r="0.5" fill="#111827"/>
                <path d="M2.5 11.4v1.4"/>
                <path d="M11.5 11.4v1.4"/>
              </g>
            </svg>
          </div>
        </div>
      `,
      iconSize: [boxW, boxH],
      iconAnchor: [boxW / 2, boxH - 1],
      popupAnchor: [0, -(boxH - 2)],
    });
  }, [isMobile, isSelected]);

  return (
    <Marker
      position={[taxi.lat, taxi.lng]}
      icon={icon}
      zIndexOffset={isSelected ? 1250 : 920}
      title={`${t.taxi.nearest.markerPrefix} ${taxi.driver_code}`}
      eventHandlers={{
        click: () => onSelect(taxi),
      }}
    >
      <Popup maxWidth={270} minWidth={210} autoPan>
        <div className="p-0.5 text-slate-900">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 rounded-md bg-yellow-300 border border-slate-900/20 px-1.5 py-0.5 text-[10px] font-black tracking-wide text-slate-950">
                {t.taxi.nearest.markerPrefix} · {taxi.driver_code}
              </div>
              {taxi.association_name && (
                <p className="mt-1 text-xs font-bold text-slate-800 truncate">
                  {taxi.association_name}
                </p>
              )}
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                {t.taxi.nearest.popupSubtitle}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                ageMinutes <= 5
                  ? 'bg-emerald-100 text-emerald-800'
                  : ageMinutes <= 15
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {freshnessLabel}
            </span>
          </div>

          {distanceMeters !== null && (
            <p className="mt-2 font-mono text-xs font-extrabold text-slate-900 tabular-nums">
              {formatDistance(distanceMeters)}
            </p>
          )}

          <div className="mt-2.5 flex items-center gap-1.5">
            {telHref && (
              <a
                href={`tel:${telHref}`}
                className="flex flex-1 min-h-[34px] items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-yellow-300 no-underline hover:bg-slate-800"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {t.taxi.nearest.callBtn}
              </a>
            )}
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-1 min-h-[34px] items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 no-underline hover:bg-slate-50"
            >
              <Navigation className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
              {t.taxi.nearest.routeBtn}
            </a>
          </div>
        </div>
      </Popup>
    </Marker>
  );
};

interface TaxiMarkerLayerProps {
  taxis: TaxiDriverLocation[];
  selectedTaxiCode: string | null;
  userLocation: { lat: number; lng: number } | null;
  nowMs: number;
  onSelectTaxi: (taxi: TaxiDriverLocation) => void;
}

export const TaxiMarkerLayer: React.FC<TaxiMarkerLayerProps> = ({
  taxis,
  selectedTaxiCode,
  userLocation,
  nowMs,
  onSelectTaxi,
}) => {
  if (taxis.length === 0) return null;

  return (
    <>
      {taxis.map((taxi) => (
        <TaxiSingleMarker
          key={taxi.driver_code}
          taxi={taxi}
          isSelected={selectedTaxiCode === taxi.driver_code}
          userLocation={userLocation}
          nowMs={nowMs}
          onSelect={onSelectTaxi}
        />
      ))}
    </>
  );
};
