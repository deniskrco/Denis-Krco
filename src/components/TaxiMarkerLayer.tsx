import React, { useMemo } from 'react';
import L from 'leaflet';
import { Marker, Popup } from 'react-leaflet';
import { Navigation, Phone } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { TaxiDriverLocation } from '../types/parking';
import { calculateDistanceMeters, formatDistance } from '../utils/session';
import {
  buildTaxiGoogleMapsUrl,
  getTaxiAgeMinutes,
  sanitizePhoneForTel,
} from '../utils/taxiRadar';

const TAXI_ICON_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2h4"/><path d="m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8"/><path d="M7 14h.01"/><path d="M17 14h.01"/><rect width="18" height="8" x="3" y="10" rx="2"/><path d="M5 18v2"/><path d="M19 18v2"/></svg>`;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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
  const ageMinutes = getTaxiAgeMinutes(taxi.updated_at, nowMs);
  const freshnessLabel =
    ageMinutes < 1 ? t.taxi.nearest.freshNow : t.taxi.nearest.freshMinsAgo(ageMinutes);

  const freshnessDotColor =
    ageMinutes <= 5 ? '#16a34a' : ageMinutes <= 15 ? '#f59e0b' : '#64748b';

  const distanceMeters = userLocation
    ? calculateDistanceMeters(userLocation, { lat: taxi.lat, lng: taxi.lng })
    : null;

  const telHref = sanitizePhoneForTel(taxi.phone);
  const mapsUrl = buildTaxiGoogleMapsUrl(taxi, userLocation);

  const icon = useMemo(() => {
    const safeCode = escapeHtml(taxi.driver_code);
    const borderColor = isSelected ? '#0f172a' : '#1e293b';
    const scale = isSelected ? 'transform:translate(-50%,-100%) scale(1.08);' : 'transform:translate(-50%,-100%);';
    const ringShadow = isSelected
      ? '0 0 0 3px rgba(250,204,21,0.7), 0 8px 20px rgba(15,23,42,0.38)'
      : '0 6px 16px rgba(15,23,42,0.32)';

    return L.divIcon({
      className: 'curbfree-div-icon',
      html: `
        <div style="position:relative;${scale}width:max-content;">
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;user-select:none;">
            <div style="display:flex;align-items:center;gap:5px;border-radius:12px;border:2px solid ${borderColor};background:#facc15;padding:4px 8px;color:#0f172a;box-shadow:${ringShadow};white-space:nowrap;">
              ${TAXI_ICON_SVG}
              <span style="font-size:11px;font-weight:900;line-height:1;letter-spacing:0.02em;">${safeCode}</span>
              <span style="width:7px;height:7px;border-radius:9999px;background:${freshnessDotColor};border:1px solid #ffffff;flex-shrink:0;"></span>
            </div>
            <div style="width:8px;height:8px;background:#facc15;border-right:2px solid ${borderColor};border-bottom:2px solid ${borderColor};transform:rotate(45deg);margin-top:-5px;"></div>
          </div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
  }, [freshnessDotColor, isSelected, taxi.driver_code]);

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
