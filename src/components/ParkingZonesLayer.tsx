import React, { useMemo } from 'react';
import L from 'leaflet';
import { Marker, Popup } from 'react-leaflet';
import { MessageSquare } from 'lucide-react';
import {
  PARKING_ZONES_INFO,
  parkingZonesSabac,
  type ParkingZoneStreet,
} from '../data/parkingZonesSabac';
import { useLanguage } from '../i18n/LanguageContext';
import { useIsMobile } from '../hooks/useIsMobile';

interface ParkingZonesLayerProps {
  selectedZoneStreetId: string | null;
  registerMarkerRef?: (id: string, marker: L.Marker | null) => void;
  onSelectStreet?: (street: ParkingZoneStreet) => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createZoneMarkerIcon(
  street: ParkingZoneStreet,
  isSelected: boolean,
  isMobile: boolean
): L.DivIcon {
  const isZone1 = street.zone === 1;
  const bg = isZone1 ? PARKING_ZONES_INFO.zone1.colorHex : PARKING_ZONES_INFO.zone2.colorHex;
  const label = isZone1 ? 'I' : 'II';
  const borderColor = isSelected ? '#0f172a' : '#ffffff';
  const scale = isSelected ? 'transform:scale(1.18);' : '';
  const safeTitle = escapeHtml(`${street.name} · ${isZone1 ? 'I zona' : 'II zona'} (${street.smsNumber})`);
  const outer = isMobile ? 22 : 28;
  const inner = isMobile ? 20 : 24;
  const fontSize = isMobile ? '9px' : '10px';

  const html = `
    <div title="${safeTitle}" style="width:${outer}px;height:${outer}px;display:flex;align-items:center;justify-content:center;pointer-events:none;font-family:'Plus Jakarta Sans',system-ui,-apple-system,sans-serif;">
      <div style="
        width:${inner}px;
        height:${inner}px;
        border-radius:9999px;
        background:${bg};
        border:2px solid ${borderColor};
        color:#ffffff;
        font-size:${fontSize};
        font-weight:900;
        line-height:1;
        display:flex;
        align-items:center;
        justify-content:center;
        letter-spacing:-0.02em;
        box-shadow:0 1px 4px rgba(15,23,42,0.32);
        pointer-events:auto;
        cursor:pointer;
        user-select:none;
        ${scale}
      ">${label}</div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'parkingsabac-zone-marker',
    iconSize: [outer, outer],
    iconAnchor: [outer / 2, outer / 2],
    popupAnchor: [0, -(outer / 2)],
  });
}

const ZoneSingleMarker: React.FC<{
  street: ParkingZoneStreet;
  isSelected: boolean;
  isMobile: boolean;
  registerMarkerRef?: (id: string, marker: L.Marker | null) => void;
  onSelect?: (street: ParkingZoneStreet) => void;
}> = ({ street, isSelected, isMobile, registerMarkerRef, onSelect }) => {
  const { lang } = useLanguage();
  const isZone1 = street.zone === 1;
  const zoneLabel = isZone1
    ? lang === 'en'
      ? PARKING_ZONES_INFO.zone1.labelEn
      : PARKING_ZONES_INFO.zone1.labelSr
    : lang === 'en'
      ? PARKING_ZONES_INFO.zone2.labelEn
      : PARKING_ZONES_INFO.zone2.labelSr;

  const icon = useMemo(
    () => createZoneMarkerIcon(street, isSelected, isMobile),
    [isMobile, isSelected, street]
  );

  return (
    <Marker
      ref={(marker) => registerMarkerRef?.(street.id, marker)}
      position={[street.lat, street.lng]}
      icon={icon}
      zIndexOffset={isSelected ? 780 : 210}
      title={`${street.name} · ${zoneLabel} (${street.smsNumber})`}
      eventHandlers={{
        click: () => onSelect?.(street),
      }}
    >
      <Popup maxWidth={250} minWidth={195} autoPan>
        <div className="space-y-2 p-0.5 text-slate-900">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white ${
                isZone1 ? 'bg-red-600' : 'bg-blue-600'
              }`}
            >
              {zoneLabel}
            </span>
            <span className="font-mono text-[11px] font-extrabold text-slate-700 tabular-nums">
              {street.smsNumber}
            </span>
          </div>

          <p className="text-xs font-extrabold leading-snug text-slate-900">{street.name}</p>

          <a
            href={`sms:${street.smsNumber}`}
            className={`flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white no-underline transition-colors ${
              isZone1 ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {lang === 'en' ? `Send SMS · ${street.smsNumber}` : `Pošalji SMS · ${street.smsNumber}`}
          </a>

          <p className="text-[10px] font-medium text-slate-500">
            {lang === 'en' ? 'Daily / 24h ticket:' : 'Dnevna / 24h karta:'}{' '}
            <a
              href={`sms:${PARKING_ZONES_INFO.dailyTicket.smsNumber}`}
              className="font-mono font-bold text-slate-800 underline"
            >
              {PARKING_ZONES_INFO.dailyTicket.smsNumber}
            </a>
          </p>
        </div>
      </Popup>
    </Marker>
  );
};

export const ParkingZonesLayer: React.FC<ParkingZonesLayerProps> = ({
  selectedZoneStreetId,
  registerMarkerRef,
  onSelectStreet,
}) => {
  const isMobile = useIsMobile();

  return (
    <>
      {parkingZonesSabac.map((street) => (
        <ZoneSingleMarker
          key={street.id}
          street={street}
          isSelected={selectedZoneStreetId === street.id}
          isMobile={isMobile}
          registerMarkerRef={registerMarkerRef}
          onSelect={onSelectStreet}
        />
      ))}
    </>
  );
};
