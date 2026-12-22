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

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getShortTaxiSubLabel(associationName?: string | null, driverCode?: string | null): string | null {
  const assoc = (associationName ?? '').trim();
  if (assoc) {
    return assoc.length > 16 ? `${assoc.slice(0, 15).trim()}…` : assoc;
  }
  const code = (driverCode ?? '').trim();
  if (code) {
    return code.length > 14 ? `${code.slice(0, 13).trim()}…` : code;
  }
  return null;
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

  const freshnessCompact =
    ageMinutes < 1 ? t.taxi.nearest.freshCompactLive : `${ageMinutes}m`;
  const isFreshLive = ageMinutes < 1;

  const icon = useMemo(() => {
    const subLabel = getShortTaxiSubLabel(taxi.association_name, taxi.driver_code);
    const selectedScale = isSelected ? 'transform:scale(1.06);' : '';
    const badgeShadow = isSelected
      ? '0 0 0 2px rgba(255,255,255,0.95), 0 0 0 4px rgba(245,158,11,0.8), 0 5px 12px rgba(15,23,42,0.45)'
      : '0 0 0 1.5px rgba(255,255,255,0.95), 0 3px 10px rgba(15,23,42,0.38)';
    const freshTextColor = isFreshLive ? '#047857' : ageMinutes <= 5 ? '#b45309' : '#475569';

    const labelParts = subLabel
      ? `<span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(subLabel)}</span><span style="color:#94a3b8;font-weight:700;flex-shrink:0;">·</span><span style="color:${freshTextColor};font-weight:800;flex-shrink:0;">${escapeHtml(freshnessCompact)}</span>`
      : `<span style="color:${freshTextColor};font-weight:800;flex-shrink:0;">${escapeHtml(freshnessCompact)}</span>`;

    const pillHtml = `
      <div style="
        pointer-events:auto;
        cursor:pointer;
        user-select:none;
        margin-top:3px;
        display:inline-flex;
        align-items:center;
        gap:3px;
        max-width:118px;
        padding:2px 6px;
        border-radius:9999px;
        background:rgba(255,255,255,0.96);
        backdrop-filter:blur(10px);
        -webkit-backdrop-filter:blur(10px);
        border:1.25px solid #b45309;
        box-shadow:0 2px 8px rgba(15,23,42,0.28);
        color:#0f172a;
        font-size:9px;
        font-weight:800;
        line-height:1.15;
        letter-spacing:0.01em;
        white-space:nowrap;
        overflow:hidden;
      ">
        <span style="width:4.5px;height:4.5px;border-radius:9999px;background:${freshnessDotColor};flex-shrink:0;"></span>
        ${labelParts}
      </div>
    `;

    return L.divIcon({
      className: 'curbfree-div-icon',
      html: `
        <div style="position:relative;width:128px;height:54px;padding-top:3px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;pointer-events:none;font-family:system-ui,-apple-system,sans-serif;">
          <div style="position:relative;width:44px;height:25px;pointer-events:auto;cursor:pointer;user-select:none;${selectedScale}">
            <div style="
              width:44px;
              height:25px;
              border-radius:7px;
              border:1.5px solid #0f172a;
              overflow:hidden;
              display:flex;
              flex-direction:column;
              background:linear-gradient(180deg,#fef08a 0%,#facc15 100%);
              box-shadow:${badgeShadow};
            ">
              <div style="
                flex:1;
                display:flex;
                align-items:center;
                justify-content:center;
              ">
                <span style="color:#0f172a;font-size:9px;font-weight:900;letter-spacing:0.06em;line-height:1;">TAKSI</span>
              </div>
              <div style="
                height:5px;
                width:100%;
                background:conic-gradient(#0f172a 90deg,#facc15 90deg 180deg,#0f172a 180deg 270deg,#facc15 270deg) 0 0 / 5px 5px;
                border-top:0.5px solid rgba(15,23,42,0.28);
              "></div>
            </div>
            <span style="
              position:absolute;
              right:-3px;
              bottom:-3px;
              width:8px;
              height:8px;
              border-radius:9999px;
              background:${freshnessDotColor};
              border:1.5px solid #ffffff;
              box-shadow:0 1px 3px rgba(15,23,42,0.35);
            "></span>
          </div>
          ${pillHtml}
        </div>
      `,
      iconSize: [128, 54],
      iconAnchor: [64, 15],
      popupAnchor: [0, -15],
    });
  }, [ageMinutes, freshnessCompact, freshnessDotColor, isFreshLive, isSelected, taxi.association_name, taxi.driver_code]);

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
