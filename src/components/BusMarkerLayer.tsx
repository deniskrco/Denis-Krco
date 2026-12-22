import React, { useMemo } from 'react';
import L from 'leaflet';
import { CircleMarker, Marker, Polyline, Popup } from 'react-leaflet';
import {
  findNearestUpcomingStop,
  formatBusFreshness,
  getBusOperatorColor,
  getBusRouteById,
  getOrderedStopsForDirection,
  getRoutePolylinePositions,
  type BusDirection,
  type LiveBusPacket,
} from '../data/busRoutes';
import { useLanguage } from '../i18n/LanguageContext';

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

function createBusMarkerIcon(
  lineCode: string,
  heading: number,
  color: string,
  isSelected: boolean
): L.DivIcon {
  const safeCode = escapeHtml(lineCode.toUpperCase());
  const normalizedHeading = ((Math.round(heading) % 360) + 360) % 360;
  const ring = isSelected
    ? 'box-shadow:0 0 0 4px rgba(15,23,42,0.22),0 8px 18px rgba(15,23,42,0.34);'
    : 'box-shadow:0 4px 12px rgba(15,23,42,0.28);';

  const html = `
    <div style="position:relative;width:54px;height:54px;display:flex;align-items:center;justify-content:center;">
      <div style="
        position:absolute;
        inset:0;
        transform:rotate(${normalizedHeading}deg);
        transform-origin:center center;
        pointer-events:none;
      ">
        <svg width="54" height="54" viewBox="0 0 54 54" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M27 2L35 15H19L27 2Z" fill="${color}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
        </svg>
      </div>
      <div style="
        position:relative;
        display:flex;
        flex-direction:column;
        align-items:center;
        justify-content:center;
        min-width:40px;
        height:30px;
        padding:0 6px;
        border-radius:10px;
        background:${color};
        border:2px solid #ffffff;
        color:#ffffff;
        font-family:system-ui,-apple-system,sans-serif;
        ${ring}
      ">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="display:block;margin-bottom:-1px;">
          <path d="M8 6v6"/>
          <path d="M16 6v6"/>
          <path d="M2 12h19.6"/>
          <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/>
          <circle cx="7" cy="18" r="2"/>
          <path d="M9 18h5"/>
          <circle cx="16" cy="18" r="2"/>
        </svg>
        <span style="font-size:10px;font-weight:900;letter-spacing:0.02em;line-height:1;white-space:nowrap;">${safeCode}</span>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'parkingsabac-bus-marker',
    iconSize: [54, 54],
    iconAnchor: [27, 27],
    popupAnchor: [0, -24],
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

  const selectedBus = useMemo(
    () => (selectedBusId ? buses.find((b) => b.busId === selectedBusId) ?? null : null),
    [buses, selectedBusId]
  );

  // Selective rendering: only show Polyline and stop markers for the ONE selected route or tapped bus
  const activeRoute = useMemo(() => {
    const id = selectedRouteId || selectedBus?.lineId || null;
    return getBusRouteById(id);
  }, [selectedBus?.lineId, selectedRouteId]);

  const activeDirection: BusDirection =
    selectedBus?.direction === 'return' ? 'return' : 'departure';

  const activeRouteColor = activeRoute ? getBusOperatorColor(activeRoute.operator) : '#0284c7';

  const activePolyline = useMemo(() => {
    if (!activeRoute) return [];
    return getRoutePolylinePositions(activeRoute, activeDirection);
  }, [activeDirection, activeRoute]);

  const activeStops = useMemo(() => {
    if (!activeRoute) return [];
    return getOrderedStopsForDirection(activeRoute, activeDirection);
  }, [activeDirection, activeRoute]);

  return (
    <>
      {activeRoute && activePolyline.length >= 2 && (
        <Polyline
          positions={activePolyline}
          pathOptions={{
            color: activeRouteColor,
            weight: 4,
            opacity: 0.85,
            dashArray: '8 6',
          }}
        />
      )}

      {activeRoute &&
        activeStops.map((stop, idx) => {
          const isTerminus = idx === 0 || idx === activeStops.length - 1;
          return (
            <CircleMarker
              key={`${activeRoute.id}-${stop.id}`}
              center={[stop.lat, stop.lng]}
              radius={isTerminus ? 7 : 5}
              pathOptions={{
                color: activeRouteColor,
                weight: 2.5,
                fillColor: isTerminus ? activeRouteColor : '#ffffff',
                fillOpacity: 1,
              }}
            >
              <Popup>
                <div className="min-w-[160px] space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="rounded px-1.5 py-0.5 text-[10px] font-black text-white"
                      style={{ backgroundColor: activeRouteColor }}
                    >
                      {activeRoute.lineCode}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      {t.buses.stopNumber(idx + 1, activeStops.length)}
                    </span>
                  </div>
                  <p className="text-xs font-extrabold text-slate-900">{stop.name}</p>
                  <p className="text-[11px] text-slate-500">{activeRoute.name}</p>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}

      {buses.map((bus) => {
        const route = getBusRouteById(bus.lineId ?? bus.routeId);
        const color = getBusOperatorColor(route?.operator ?? bus.operator);
        const isSelected = selectedBusId === bus.busId;
        const icon = createBusMarkerIcon(bus.lineCode ?? '', bus.heading ?? 0, color, isSelected);
        const normalizedDir: BusDirection = bus.direction === 'return' ? 'return' : 'departure';
        const upcomingStop = route
          ? findNearestUpcomingStop(route, bus.lat, bus.lng, normalizedDir)
          : undefined;
        const tsMs =
          typeof (bus as { updatedAt?: number }).updatedAt === 'number'
            ? (bus as { updatedAt?: number }).updatedAt
            : bus.timestamp;
        const freshness = formatBusFreshness(tsMs);
        const directionLabel =
          bus.direction === 'return' ? t.buses.directionReturn : t.buses.directionOutbound;

        return (
          <Marker
            key={bus.busId}
            position={[bus.lat, bus.lng]}
            icon={icon}
            zIndexOffset={isSelected ? 900 : 650}
            eventHandlers={{
              click: () => onSelectBus(bus),
            }}
          >
            <Popup>
              <div className="min-w-[205px] space-y-1.5 text-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-black text-white"
                    style={{ backgroundColor: color }}
                  >
                    {bus.lineCode}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">{freshness}</span>
                </div>

                <div>
                  <p className="text-xs font-extrabold leading-snug text-slate-900">
                    {bus.lineName}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-600">
                    {bus.operator} · {directionLabel}
                  </p>
                </div>

                {upcomingStop && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">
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
