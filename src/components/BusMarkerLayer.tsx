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

function getShortLineLabel(lineName?: string, lineCode?: string): string {
  const raw = (lineName ?? '').trim();
  if (raw) {
    const parts = raw
      .split(/[–—-]/)
      .map((part) => part.trim())
      .filter(Boolean);
    const nonSabac = parts.filter((part) => part.toLowerCase() !== 'šabac' && part.toLowerCase() !== 'sabac');
    const chosen = nonSabac.length > 0 ? nonSabac[nonSabac.length - 1] : parts[parts.length - 1];
    if (chosen) {
      return chosen.length > 16 ? `${chosen.slice(0, 15).trim()}…` : chosen;
    }
  }
  return (lineCode ?? 'BUS').trim().toUpperCase();
}

function formatCompactBusAge(tsMs: number, nowMs: number, liveLabel: string): string {
  const diffMs = Math.max(0, nowMs - tsMs);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return liveLabel;
  return `${mins}m`;
}

function createBusMarkerIcon(
  shortLabel: string,
  freshnessTag: string,
  isLive: boolean,
  heading: number,
  color: string,
  isSelected: boolean
): L.DivIcon {
  const safeLabel = escapeHtml(shortLabel);
  const safeFresh = escapeHtml(freshnessTag);
  const dotColor = isLive ? '#10b981' : '#f59e0b';
  const normalizedHeading = ((Math.round(heading) % 360) + 360) % 360;
  const circleShadow = isSelected
    ? '0 0 0 4px rgba(15,23,42,0.22), 0 10px 22px rgba(15,23,42,0.38)'
    : '0 6px 16px rgba(15,23,42,0.32)';

  const html = `
    <div style="position:relative;width:168px;height:80px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;pointer-events:none;font-family:system-ui,-apple-system,sans-serif;">
      <div style="
        pointer-events:auto;
        margin-bottom:6px;
        display:inline-flex;
        align-items:center;
        gap:4px;
        max-width:160px;
        padding:3px 9px;
        border-radius:9999px;
        background:rgba(255,255,255,0.95);
        backdrop-filter:blur(8px);
        -webkit-backdrop-filter:blur(8px);
        border:1.5px solid ${color};
        box-shadow:0 4px 12px rgba(15,23,42,0.18);
        color:#0f172a;
        font-size:11px;
        font-weight:800;
        line-height:1.15;
        white-space:nowrap;
        overflow:hidden;
      ">
        <span style="width:7px;height:7px;border-radius:9999px;background:${dotColor};flex-shrink:0;"></span>
        <span style="overflow:hidden;text-overflow:ellipsis;">${safeLabel}</span>
        <span style="color:#94a3b8;font-weight:700;flex-shrink:0;">·</span>
        <span style="color:${isLive ? '#047857' : '#b45309'};font-size:10px;font-weight:800;flex-shrink:0;">${safeFresh}</span>
      </div>
      <div style="position:relative;width:48px;height:48px;display:flex;align-items:center;justify-content:center;pointer-events:auto;">
        <div style="
          position:absolute;
          inset:0;
          transform:rotate(${normalizedHeading}deg);
          transform-origin:center center;
          pointer-events:none;
        ">
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M24 0L30 10H18L24 0Z" fill="${color}" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
          </svg>
        </div>
        <div style="
          position:relative;
          width:40px;
          height:40px;
          border-radius:9999px;
          background:${color};
          border:3px solid #ffffff;
          box-shadow:${circleShadow};
          display:flex;
          align-items:center;
          justify-content:center;
          color:#ffffff;
        ">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M8 6v6"/>
            <path d="M16 6v6"/>
            <path d="M2 12h19.6"/>
            <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/>
            <circle cx="7" cy="18" r="2"/>
            <path d="M9 18h5"/>
            <circle cx="16" cy="18" r="2"/>
          </svg>
        </div>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'parkingsabac-bus-marker',
    iconSize: [168, 80],
    iconAnchor: [84, 56],
    popupAnchor: [0, -56],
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

  // Selective route line only (no bus stop markers on map)
  const activeRoute = useMemo(() => {
    const id = selectedRouteId || selectedBus?.lineId || selectedBus?.routeId || null;
    return getBusRouteById(id);
  }, [selectedBus?.lineId, selectedBus?.routeId, selectedRouteId]);

  const activeDirection: BusDirection =
    selectedBus?.direction === 'return' ? 'return' : 'departure';

  const activeRouteColor = activeRoute
    ? activeRoute.color ?? getBusOperatorColor(activeRoute.operator)
    : '#0284c7';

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
            color: activeRouteColor,
            weight: 4,
            opacity: 0.78,
            dashArray: '8 6',
          }}
        />
      )}

      {buses.map((bus) => {
        const route = getBusRouteById(bus.lineId ?? bus.routeId);
        const color = route?.color ?? getBusOperatorColor(route?.operator ?? bus.operator);
        const isSelected = selectedBusId === bus.busId;
        const shortLabel = getShortLineLabel(bus.lineName ?? route?.name, bus.lineCode ?? route?.lineCode);
        const tsMs =
          typeof bus.updatedAt === 'number'
            ? bus.updatedAt
            : typeof bus.timestamp === 'number'
              ? bus.timestamp
              : nowMs;
        const ageMins = Math.floor(Math.max(0, nowMs - tsMs) / 60_000);
        const isLive = ageMins < 1;
        const freshnessTag = formatCompactBusAge(tsMs, nowMs, t.buses.freshCompactLive);
        const icon = createBusMarkerIcon(shortLabel, freshnessTag, isLive, bus.heading ?? 0, color, isSelected);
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
