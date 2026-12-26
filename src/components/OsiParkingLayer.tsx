import React, { useMemo } from 'react';
import L from 'leaflet';
import { Marker, Popup } from 'react-leaflet';
import { Accessibility, Eye, Navigation } from 'lucide-react';
import {
  buildOsiGoogleMapsUrl,
  formatOsiSpacesCount,
  osiParkingSpots,
  type OsiParkingSpot,
} from '../data/osiParkingSpots';
import { useLanguage } from '../i18n/LanguageContext';
import { buildStreetViewUrl, getStreetViewLabels } from '../utils/streetView';

interface OsiParkingLayerProps {
  selectedSpotId?: string | null;
  onSelectSpot?: (spot: OsiParkingSpot) => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createOsiMarkerIcon(spots: number, address: string, isSelected: boolean): L.DivIcon {
  const safeTitle = escapeHtml(`${address} (${spots})`);
  const scale = isSelected ? 'transform:scale(1.12);' : '';
  const ringStroke = isSelected ? '#0f172a' : '#ffffff';
  const strokeWidth = isSelected ? '2.4' : '1.8';
  const countBadge =
    spots > 1
      ? `<span style="
          position:absolute;
          top:-4px;
          right:-6px;
          min-width:16px;
          height:16px;
          padding:0 3px;
          border-radius:9999px;
          background:#ffffff;
          border:1.5px solid #2563eb;
          color:#2563eb;
          font-size:9px;
          font-weight:800;
          line-height:1;
          display:flex;
          align-items:center;
          justify-content:center;
          box-shadow:0 1px 2px rgba(15,23,42,0.22);
        ">${spots}</span>`
      : '';

  const html = `
    <div title="${safeTitle}" style="position:relative;width:36px;height:40px;display:flex;align-items:flex-end;justify-content:center;pointer-events:none;font-family:'Plus Jakarta Sans',system-ui,-apple-system,sans-serif;">
      <div style="position:relative;width:28px;height:35px;pointer-events:auto;cursor:pointer;user-select:none;transform-origin:center bottom;${scale}filter:drop-shadow(0 2px 3px rgba(15,23,42,0.28));">
        <svg width="28" height="35" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M15 36.5C15 36.5 28 24.4 28 14.5C28 7.3203 22.1797 1.5 15 1.5C7.8203 1.5 2 7.3203 2 14.5C2 24.4 15 36.5 15 36.5Z" fill="#2563eb" stroke="${ringStroke}" stroke-width="${strokeWidth}" stroke-linejoin="round"/>
          <g transform="translate(8,7.2)" stroke="#ffffff" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" fill="none">
            <circle cx="8" cy="2.1" r="1.2" fill="#ffffff" stroke="none"/>
            <path d="M6.8 5.2H9.8L11.1 9.5H13.1L14 12.2"/>
            <path d="M6.8 5.2V8.7H10.5"/>
            <path d="M4.8 7.7A3.6 3.6 0 1 0 9.6 12.2"/>
          </g>
        </svg>
        ${countBadge}
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'parkingsabac-osi-marker',
    iconSize: [36, 40],
    iconAnchor: [18, 38],
    popupAnchor: [0, -34],
  });
}

const OsiSingleMarker: React.FC<{
  spot: OsiParkingSpot;
  isSelected: boolean;
  onSelect?: (spot: OsiParkingSpot) => void;
}> = ({ spot, isSelected, onSelect }) => {
  const { lang } = useLanguage();
  const icon = useMemo(
    () => createOsiMarkerIcon(spot.spots, spot.address, isSelected),
    [spot.address, spot.spots, isSelected]
  );

  const mapsUrl = buildOsiGoogleMapsUrl(spot.address);
  const streetViewUrl = buildStreetViewUrl(spot.lat, spot.lng);
  const streetView = getStreetViewLabels(lang);
  const spacesLabel = formatOsiSpacesCount(spot.spots, lang);

  return (
    <Marker
      position={[spot.lat, spot.lng]}
      icon={icon}
      zIndexOffset={isSelected ? 800 : 320}
      title={`${spot.address} · ${spacesLabel}`}
      eventHandlers={{
        click: (e) => {
          L.DomEvent.stopPropagation(e);
          onSelect?.(spot);
        },
      }}
    >
      <Popup maxWidth={250} minWidth={195} autoPan>
        <div className="space-y-2 p-0.5 text-slate-900">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
              <Accessibility className="h-3 w-3 shrink-0" aria-hidden="true" />
              {lang === 'en' ? 'Accessible parking' : 'OSI parking'}
            </span>
            <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-200">
              {spacesLabel}
            </span>
          </div>

          <p className="text-xs font-extrabold leading-snug text-slate-900">{spot.address}</p>

          <div className="space-y-1.5">
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white no-underline transition-colors hover:bg-blue-700"
            >
              <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {lang === 'en' ? 'Navigate' : 'Navigacija'}
            </a>
            <a
              href={streetViewUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={streetView.tooltip}
              aria-label={streetView.tooltip}
              className="flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-bold text-blue-700 no-underline transition-colors hover:bg-blue-100"
            >
              <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {streetView.label}
            </a>
          </div>
        </div>
      </Popup>
    </Marker>
  );
};

export const OsiParkingLayer: React.FC<OsiParkingLayerProps> = ({
  selectedSpotId = null,
  onSelectSpot,
}) => {
  return (
    <>
      {osiParkingSpots.map((spot) => (
        <OsiSingleMarker
          key={spot.id}
          spot={spot}
          isSelected={selectedSpotId === spot.id}
          onSelect={onSelectSpot}
        />
      ))}
    </>
  );
};
