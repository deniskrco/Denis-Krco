import React, { useMemo } from 'react';
import L from 'leaflet';
import { Marker, Polyline, Popup } from 'react-leaflet';
import {
  findNearestUpcomingStop,
  formatBusFreshness,
  getBusOperatorColor,
  getBusRouteById,
  getRoutePolylinePositions,
  type BusDirection,
  type LiveBusPacket,
} from '../data/busRoutes';
import { useLanguage } from '../i18n/LanguageContext';
import { useIsMobile } from '../hooks/useIsMobile';

interface BusMarkerLayerProps {
  buses: LiveBusPacket[];
  selectedRouteId: string | null;
  selectedBusId: string | null;
  nowMs: number;
  onSelectBus: (bus: LiveBusPacket) => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatCompactLineCode(lineCode?: string): string {
  const clean = (lineCode ?? 'BUS').trim().toUpperCase();
  return clean.length > 4 ? clean.slice(0, 4) : clean;
}

function createBusMarkerIcon(
  lineCode: string,
  titleHint: string,
  isSelected: boolean,
  isMobile: boolean
): L.DivIcon {
  const safeCode = escapeHtml(formatCompactLineCode(lineCode));
  const safeTitle = escapeHtml(titleHint);
  const scale = isSelected ? 'transform:scale(1.12);' : '';
  const ringStroke = isSelected ? '#0f172a' : '#ffffff';
  const strokeWidth = isSelected ? '2.4' : '1.8';
  const boxW = isMobile ? 26 : 44;
  const boxH = isMobile ? 28 : 44;
  const svgW = isMobile ? 21 : 30;
  const svgH = isMobile ? 26 : 38;

  const html = `
    <div title="${safeTitle}" style="position:relative;width:${boxW}px;height:${boxH}px;display:flex;align-items:flex-end;justify-content:center;pointer-events:none;font-family:'Plus Jakarta Sans',system-ui,-apple-system,sans-serif;">
      <div style="position:relative;width:${svgW}px;height:${svgH}px;pointer-events:auto;cursor:pointer;user-select:none;transform-origin:center bottom;${scale}filter:drop-shadow(0 2px 3px rgba(15,23,42,0.28));">
        <svg width="${svgW}" height="${svgH}" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M15 36.5C15 36.5 28 24.4 28 14.5C28 7.3203 22.1797 1.5 15 1.5C7.8203 1.5 2 7.3203 2 14.5C2 24.4 15 36.5 15 36.5Z" fill="#0284c7" stroke="${ringStroke}" stroke-width="${strokeWidth}" stroke-linejoin="round"/>
          <g transform="translate(8,7.5)" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none">
            <path d="M2.5 3.5v4.5"/>
            <path d="M11.5 3.5v4.5"/>
            <path d="M1 8h12"/>
            <rect x="1" y="2" width="12" height="9.2" rx="2"/>
            <circle cx="4" cy="11.8" r="1.1" fill="#ffffff"/>
            <circle cx="10" cy="11.8" r="1.1" fill="#ffffff"/>
          </g>
        </svg>
        <span style="
          position:absolute;
          top:${isMobile ? '-4px' : '-5px'};
          right:${isMobile ? '-7px' : '-9px'};
          min-width:${isMobile ? '14px' : '19px'};
          height:${isMobile ? '14px' : '19px'};
          padding:0 ${isMobile ? '2px' : '3px'};
          border-radius:9999px;
          background:#ffffff;
          border:1.5px solid #0284c7;
          color:#0284c7;
          font-size:${isMobile ? '7px' : '8.5px'};
          font-weight:800;
          line-height:1;
          display:flex;
          align-items:center;
          justify-content:center;
          letter-spacing:-0.02em;
          box-shadow:0 1px 2px rgba(15,23,42,0.22);
        ">${safeCode}</span>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'parkingsabac-bus-marker',
    iconSize: [boxW, boxH],
    iconAnchor: [boxW / 2, boxH - 1],
    popupAnchor: [0, -(boxH - 2)],
  });
}

export const BusMarkerLayer: React.FC<BusMarkerLayerProps> = ({
  buses,
  selectedRouteId,
  selectedBusId,
  nowMs,
  onSelectBus,
}) => {
  const { t } = useLanguage();
  const isMobile = useIsMobile();

  const selectedBus = useMemo(
    () => (selectedBusId ? buses.find((b) => b.busId === selectedBusId) ?? null : null),
    [buses, selectedBusId]
  );

  // Selective route line only (no bus stop markers on map)
  const activeRoute = useMemo(() => {
    const id = selectedRouteId || selectedBus?.lineId || selectedBus?.routeId || null;
    return getBusRouteById(id);
  }, [selectedBus?.lineId, selectedBus?.routeId, selectedRouteId]);

  const activeDirection: BusDirection =
    selectedBus?.direction === 'return' ? 'return' : 'departure';

  const activePolyline = useMemo(() => {
    if (!activeRoute) return [];
    return getRoutePolylinePositions(activeRoute, activeDirection);
  }, [activeDirection, activeRoute]);

  return (
    <>
      {activeRoute && activePolyline.length >= 2 && (
        <Polyline
          positions={activePolyline}
          pathOptions={{
            color: '#0284c7',
            weight: 4,
            opacity: 0.85,
            dashArray: '8 6',
          }}
        />
      )}

      {buses.map((bus) => {
        const route = getBusRouteById(bus.lineId ?? bus.routeId);
        const color = route?.color ?? getBusOperatorColor(route?.operator ?? bus.operator);
        const isSelected = selectedBusId === bus.busId;
        const lineCode = bus.lineCode ?? route?.lineCode ?? 'BUS';
        const tsMs =
          typeof bus.updatedAt === 'number'
            ? bus.updatedAt
            : typeof bus.timestamp === 'number'
              ? bus.timestamp
              : nowMs;
        const ageMins = Math.floor(Math.max(0, nowMs - tsMs) / 60_000);
        const isLive = ageMins < 1;
        const titleHint = `${lineCode} · ${bus.lineName ?? route?.name ?? ''}`;
        const icon = createBusMarkerIcon(lineCode, titleHint, isSelected, isMobile);
        const normalizedDir: BusDirection = bus.direction === 'return' ? 'return' : 'departure';
        const upcomingStop = route
          ? findNearestUpcomingStop(route, bus.lat, bus.lng, normalizedDir)
          : undefined;
        const freshness =
          ageMins < 1
            ? t.buses.freshCompactLive
            : formatBusFreshness(tsMs) || t.buses.freshMinsAgo(ageMins);
        const directionLabel =
          bus.direction === 'return' ? t.buses.directionReturn : t.buses.directionOutbound;

        return (
          <Marker
            key={bus.busId ?? `${bus.lineCode ?? 'bus'}-${bus.lat}-${bus.lng}`}
            position={[bus.lat, bus.lng]}
            icon={icon}
            zIndexOffset={isSelected ? 900 : 650}
            eventHandlers={{
              click: () => onSelectBus(bus),
            }}
          >
            <Popup>
              <div className="min-w-[215px] space-y-2 text-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-black text-white shadow-2xs"
                    style={{ backgroundColor: color }}
                  >
                    {bus.lineCode ?? route?.lineCode}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      isLive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {freshness}
                  </span>
                </div>

                <div>
                  <p className="text-xs font-extrabold leading-snug text-slate-900">
                    {bus.lineName ?? route?.name}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-600">
                    {bus.operator ?? route?.operator} · {directionLabel}
                  </p>
                </div>

                {upcomingStop && (
                  <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 px-2.5 py-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      {t.buses.nextStopLabel}
                    </p>
                    <p className="text-xs font-bold text-slate-900">{upcomingStop.name}</p>
                  </div>
                )}
              </div>
            </Popup>
          </Marker>
        );
      })}
    </>
  );
};
