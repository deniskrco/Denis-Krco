import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bus,
  Check,
  ChevronLeft,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  Navigation,
  Play,
  Radio,
  Search,
  Square,
  X,
} from 'lucide-react';
import {
  BUS_OPERATORS,
  BUS_ROUTES,
  findNearestUpcomingStop,
  getBusOperatorColor,
  getBusRouteById,
  matchesBusRouteSearch,
  type BusDirection,
  type BusOperator,
  type BusRoute,
  type BusRouteCategory,
  type LiveBusPacket,
} from '../data/busRoutes';
import type {
  BusConnectionStatus,
  BusGeoErrorCode,
  StartBusBroadcastArgs,
} from '../hooks/useLiveBuses';
import { useLanguage } from '../i18n/LanguageContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { BusLiveBadge, isBusTimestampLive } from './BusLiveBadge';
import { FreshnessBanner } from './FreshnessBanner';

function getPacketTimestampIso(bus: LiveBusPacket): string | null {
  const raw =
    (bus as LiveBusPacket & { updatedAt?: number }).updatedAt ?? bus.timestamp;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  return new Date(raw).toISOString();
}

function getPacketTimestampMs(bus: LiveBusPacket): number {
  const raw =
    (bus as LiveBusPacket & { updatedAt?: number }).updatedAt ?? bus.timestamp;
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
}

function getPacketRouteId(bus: LiveBusPacket): string | undefined {
  return (bus as LiveBusPacket & { lineId?: string }).lineId ?? bus.routeId;
}

type BusDrawerTab = 'lines' | 'driver';

interface BusLinesDrawerProps {
  isOpen: boolean;
  buses: LiveBusPacket[];
  nowMs: number;
  connectionStatus: BusConnectionStatus;
  isRealtimeReady: boolean;
  showBusLayer: boolean;
  selectedRouteId: string | null;
  isBroadcasting: boolean;
  wakeLockActive: boolean;
  lastBroadcastAt: number | null;
  lastDriverCoords: { lat: number; lng: number } | null;
  geoError: BusGeoErrorCode;
  isTrackingDisabled?: boolean;
  onToggleBusLayer: () => void;
  onSelectRoute: (route: BusRoute | null) => void;
  onSelectBusOnMap: (bus: LiveBusPacket) => void;
  onStartBroadcast: (args: StartBusBroadcastArgs) => boolean;
  onStopBroadcast: () => void;
  onChangeBroadcastDirection: (direction: BusDirection) => void;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

const DRIVER_PREFS_STORAGE_KEY = 'parkingsabac_bus_driver_prefs';

function readDriverPrefs(): { operator: BusOperator; routeId: string } {
  const fallback: { operator: BusOperator; routeId: string } = {
    operator: BUS_ROUTES[0].operator,
    routeId: BUS_ROUTES[0].id,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(DRIVER_PREFS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { operator?: string; routeId?: string };
    const matched = BUS_ROUTES.find((r) => r.id === parsed.routeId);
    if (matched) {
      return { operator: matched.operator, routeId: matched.id };
    }
    if (parsed.operator === 'Duga' || parsed.operator === 'Mačva Express') {
      const firstForOp = BUS_ROUTES.find((r) => r.operator === parsed.operator);
      if (firstForOp) return { operator: firstForOp.operator, routeId: firstForOp.id };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export const BusLinesDrawer: React.FC<BusLinesDrawerProps> = ({
  isOpen,
  buses,
  nowMs,
  connectionStatus,
  isRealtimeReady,
  showBusLayer,
  selectedRouteId,
  isBroadcasting,
  wakeLockActive,
  lastBroadcastAt,
  lastDriverCoords,
  geoError,
  isTrackingDisabled = false,
  onToggleBusLayer,
  onSelectRoute,
  onSelectBusOnMap,
  onStartBroadcast,
  onStopBroadcast,
  onChangeBroadcastDirection,
  onClose,
  onToast,
}) => {
  const { t, lang } = useLanguage();
  const [activeTab, setActiveTab] = useState<BusDrawerTab>('lines');
  const [operatorFilter, setOperatorFilter] = useState<'all' | BusOperator>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | BusRouteCategory>('all');
  const [routeSearchQuery, setRouteSearchQuery] = useState('');

  const initialPrefs = useMemo(() => readDriverPrefs(), []);
  const [driverOperator, setDriverOperator] = useState<BusOperator>(initialPrefs.operator);
  const [driverRouteId, setDriverRouteId] = useState<string>(initialPrefs.routeId);
  const [driverRouteSearch, setDriverRouteSearch] = useState('');
  const [driverDirection, setDriverDirection] = useState<BusDirection>('outbound');
  const [driverPin, setDriverPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinCooldownSec, setPinCooldownSec] = useState<number>(0);
  const [isVerifyingPin, setIsVerifyingPin] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (pinCooldownSec <= 0) return;
    const timer = window.setTimeout(() => {
      setPinCooldownSec((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [pinCooldownSec]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const operatorRoutes = useMemo(
    () => BUS_ROUTES.filter((route) => route.operator === driverOperator),
    [driverOperator]
  );

  const selectedDriverRoute = useMemo(() => {
    return (
      operatorRoutes.find((r) => r.id === driverRouteId) ??
      operatorRoutes[0] ??
      BUS_ROUTES[0]
    );
  }, [driverRouteId, operatorRoutes]);

  useEffect(() => {
    if (selectedDriverRoute && selectedDriverRoute.id !== driverRouteId) {
      setDriverRouteId(selectedDriverRoute.id);
    }
  }, [driverRouteId, selectedDriverRoute]);

  const filteredDriverRoutes = useMemo(() => {
    const query = driverRouteSearch.trim();
    if (!query) return operatorRoutes;
    const withinOperator = operatorRoutes.filter((route) =>
      matchesBusRouteSearch(route, query)
    );
    if (withinOperator.length > 0) return withinOperator;
    return BUS_ROUTES.filter((route) => matchesBusRouteSearch(route, query));
  }, [driverRouteSearch, operatorRoutes]);

  const filteredRoutes = useMemo(() => {
    return BUS_ROUTES.filter((route) => {
      if (operatorFilter !== 'all' && route.operator !== operatorFilter) return false;
      if (categoryFilter !== 'all' && route.category !== categoryFilter) return false;
      return matchesBusRouteSearch(route, routeSearchQuery);
    });
  }, [categoryFilter, operatorFilter, routeSearchQuery]);

  const latestBusByRoute = useMemo(() => {
    const map = new Map<string, LiveBusPacket>();
    buses.forEach((bus) => {
      const routeId = getPacketRouteId(bus);
      const busMs = getPacketTimestampMs(bus);
      if (routeId) {
        const existing = map.get(routeId);
        if (!existing || busMs >= getPacketTimestampMs(existing)) {
          map.set(routeId, bus);
        }
      }
      if (bus.lineCode) {
        const existingByCode = map.get(bus.lineCode);
        if (!existingByCode || busMs >= getPacketTimestampMs(existingByCode)) {
          map.set(bus.lineCode, bus);
        }
      }
    });
    return map;
  }, [buses]);

  const selectedRouteObj = useMemo(() => getBusRouteById(selectedRouteId), [selectedRouteId]);

  const handleOperatorChange = (nextOp: BusOperator) => {
    setDriverOperator(nextOp);
    const firstRoute = BUS_ROUTES.find((r) => r.operator === nextOp);
    if (firstRoute) {
      setDriverRouteId(firstRoute.id);
    }
  };

  const handleDirectionChange = (nextDir: BusDirection) => {
    setDriverDirection(nextDir);
    if (isBroadcasting) {
      onChangeBroadcastDirection(nextDir);
    }
  };

  const handleCopyLineCode = async () => {
    if (!selectedDriverRoute) return;
    try {
      await navigator.clipboard.writeText(selectedDriverRoute.lineCode);
      setCopiedCode(true);
      onToast?.(t.buses.driver.copiedToast(selectedDriverRoute.lineCode));
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onToast?.(selectedDriverRoute.lineCode);
    }
  };

  const handleStartShift = async () => {
    if (pinCooldownSec > 0) {
      setPinError(t.buses.driver.pinCooldownError(pinCooldownSec));
      return;
    }
    if (isVerifyingPin) return;

    setPinError(null);
    if (isTrackingDisabled) {
      setPinError(t.buses.driver.trackingDisabledNotice);
      return;
    }

    const enteredPin = driverPin.trim();
    if (!enteredPin) {
      setPinError(t.buses.driver.invalidPinError);
      return;
    }

    // Verify PIN strictly against Supabase bus_drivers via verify_bus_driver_pin RPC
    if (isSupabaseConfigured && supabase) {
      setIsVerifyingPin(true);
      try {
        const { data, error, status, statusText } = await supabase.rpc('verify_bus_driver_pin', {
          p_pin: enteredPin,
        });

        if (error) {
          console.error('[BusLinesDrawer] verify_bus_driver_pin failed:', {
            status,
            statusText,
            code: error.code,
            message: error.message,
          });
          setPinCooldownSec(4);
          setPinError(
            import.meta.env.DEV
              ? `${t.buses.driver.invalidPinError} (HTTP ${status}: ${error.message})`
              : t.buses.driver.invalidPinError
          );
          return;
        }

        const result = Array.isArray(data) ? data[0] : data;
        const isEmptyResult = Array.isArray(data) ? data.length === 0 : data == null;
        const isValid =
          result === true ||
          (typeof result === 'object' &&
            result !== null &&
            (result as Record<string, unknown>).is_active !== false &&
            (result as Record<string, unknown>).valid !== false &&
            (result as Record<string, unknown>).ok !== false);

        if (!isValid) {
          console.error('[BusLinesDrawer] verify_bus_driver_pin rejected:', {
            status,
            statusText,
            emptyResult: isEmptyResult,
          });
          setPinCooldownSec(4);
          setPinError(
            import.meta.env.DEV
              ? `${t.buses.driver.invalidPinError} (HTTP ${status}: ${isEmptyResult ? 'empty result' : 'invalid PIN'})`
              : t.buses.driver.invalidPinError
          );
          return;
        }
      } catch (err: unknown) {
        const errMessage = err instanceof Error ? err.message : String(err);
        console.error('[BusLinesDrawer] verify_bus_driver_pin exception:', errMessage);
        setPinCooldownSec(4);
        setPinError(
          import.meta.env.DEV
            ? `${t.buses.driver.invalidPinError} (${errMessage})`
            : t.buses.driver.invalidPinError
        );
        return;
      } finally {
        setIsVerifyingPin(false);
      }
    } else {
      setPinError(t.buses.realtimeUnavailable);
      return;
    }

    if (!selectedDriverRoute) return;

    try {
      window.localStorage.setItem(
        DRIVER_PREFS_STORAGE_KEY,
        JSON.stringify({ operator: driverOperator, routeId: selectedDriverRoute.id })
      );
    } catch {
      // Ignore storage quota errors
    }

    const ok = onStartBroadcast({
      operator: driverOperator,
      route: selectedDriverRoute,
      direction: driverDirection,
      pin: enteredPin,
    });
    if (ok) {
      onSelectRoute(selectedDriverRoute);
      onToast?.(t.buses.driver.startedToast(selectedDriverRoute.lineCode));
    }
  };

  const handleStopShift = () => {
    onStopBroadcast();
    onToast?.(t.buses.driver.stoppedToast);
  };

  if (!isOpen) return null;

  const geoErrorMessage =
    geoError === 'denied'
      ? t.buses.driver.geoDenied
      : geoError === 'unavailable'
        ? t.buses.driver.geoUnavailable
        : geoError === 'timeout'
          ? t.buses.driver.geoTimeout
          : geoError === 'out_of_bounds'
            ? t.buses.driver.geoOutOfBounds
            : geoError === 'unknown'
              ? t.buses.driver.geoUnknown
              : null;

  return (
    <div
      className="fixed inset-0 z-[1255] flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bus-lines-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden rounded-none border-0 bg-white shadow-2xl sm:h-auto sm:max-h-[86dvh] sm:max-w-lg sm:rounded-3xl sm:border sm:border-slate-200/70 sm:bg-white/95 sm:backdrop-blur-md">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-slate-100 bg-slate-900 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white sm:px-5 sm:py-4 sm:pt-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label={t.buses.closeAria}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 text-sm font-bold text-white transition-colors hover:bg-white/20 sm:hidden cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              <span>{lang === 'en' ? 'Back' : 'Nazad'}</span>
            </button>
            <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-white shadow-xs sm:flex">
              <Bus className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 id="bus-lines-title" className="truncate text-lg font-extrabold tracking-tight sm:text-base">
                  {t.buses.drawerTitle}
                </h2>
                {isBroadcasting && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                    <Radio className="h-2.5 w-2.5 animate-pulse" aria-hidden="true" />
                    {t.buses.driver.liveBadge}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-300">{t.buses.drawerSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.buses.closeAria}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-slate-200 transition-colors hover:bg-white/20 hover:text-white sm:h-9 sm:w-9 sm:bg-transparent sm:text-slate-300"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs + Layer Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200/70 bg-slate-50/80 px-4 py-3 backdrop-blur-sm">
          <div className="inline-flex min-w-[220px] flex-1 rounded-full border border-slate-200/70 bg-slate-100/90 p-1">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'lines'}
              onClick={() => setActiveTab('lines')}
              className={`min-h-[36px] flex-1 cursor-pointer rounded-full px-3 py-1.5 text-xs font-extrabold transition-all duration-200 active:scale-[0.98] ${
                activeTab === 'lines'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.buses.tabs.lines} ({buses.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'driver'}
              onClick={() => setActiveTab('driver')}
              className={`min-h-[36px] flex-1 cursor-pointer rounded-full px-3 py-1.5 text-xs font-extrabold transition-all duration-200 active:scale-[0.98] ${
                activeTab === 'driver'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.buses.tabs.driver}
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleBusLayer}
            className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all duration-200 active:scale-[0.98] ${
              showBusLayer
                ? 'border-sky-300/80 bg-sky-50/90 text-sky-900 hover:bg-sky-100'
                : 'border-slate-200/70 bg-white/90 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {showBusLayer ? (
              <Eye className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {showBusLayer ? t.buses.hideLayerLabel : t.buses.showLayerLabel}
            </span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-[15px] sm:p-5 sm:text-xs">
          <FreshnessBanner metaKey="bus_schedule" />

          {!isRealtimeReady && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950">
              {t.buses.realtimeUnavailable}
            </div>
          )}

          {activeTab === 'lines' ? (
            <>
              {/* Active Live Buses */}
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-slate-800">
                    {t.buses.activeBusesHeading(buses.length)}
                  </p>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {connectionStatus === 'connected'
                      ? t.buses.channelConnected
                      : connectionStatus === 'connecting'
                        ? t.buses.channelConnecting
                        : t.buses.channelOffline}
                  </span>
                </div>

                <p className="rounded-xl border border-slate-200/70 bg-slate-50/85 px-3 py-2 text-[11px] font-medium leading-relaxed text-slate-600">
                  {t.buses.noStopsNotice}
                </p>

                {buses.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center">
                    <Bus className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
                    <p className="mt-1.5 text-xs font-bold text-slate-700">{t.buses.emptyTitle}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                      {t.buses.emptyBody}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {buses.map((bus) => {
                      const route = getBusRouteById(getPacketRouteId(bus) ?? bus.lineCode);
                      const color = getBusOperatorColor(route?.operator ?? bus.operator);
                      const busDirectionRaw = (bus as { direction?: string }).direction;
                      const normalizedDir: BusDirection =
                        busDirectionRaw === 'return' ? 'return' : 'departure';
                      const upcoming = route
                        ? findNearestUpcomingStop(route, bus.lat, bus.lng, normalizedDir)
                        : undefined;
                      const dirLabel =
                        busDirectionRaw === 'return'
                          ? t.buses.directionReturn
                          : t.buses.directionOutbound;

                      return (
                        <button
                          key={bus.busId}
                          type="button"
                          onClick={() => {
                            onSelectBusOnMap(bus);
                            onClose();
                          }}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-2xs transition-colors hover:border-sky-400 hover:bg-sky-50/40"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="rounded-md px-2 py-0.5 text-[11px] font-black text-white"
                                style={{ backgroundColor: color }}
                              >
                                {bus.lineCode}
                              </span>
                              <span className="truncate text-xs font-extrabold text-slate-900">
                                {bus.lineName}
                              </span>
                            </div>
                            <p className="truncate text-[11px] font-medium text-slate-600">
                              {bus.operator} · {dirLabel}
                              {upcoming ? ` · ${t.buses.nextStopShort}: ${upcoming.name}` : ''}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <BusLiveBadge
                              lastUpdatedAt={getPacketTimestampIso(bus)}
                              nowMs={nowMs}
                            />
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-sky-700">
                              <MapPin className="h-3 w-3" aria-hidden="true" />
                              {t.buses.showOnMapBtn}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Route List & Selective Polyline Preview */}
              <section className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-slate-800">{t.buses.routesHeading}</p>
                  {selectedRouteObj && (
                    <button
                      type="button"
                      onClick={() => onSelectRoute(null)}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                    >
                      {t.buses.clearRouteBtn}
                    </button>
                  )}
                </div>

                {/* Search bar */}
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={routeSearchQuery}
                    onChange={(e) => setRouteSearchQuery(e.target.value)}
                    placeholder={t.buses.searchPlaceholder}
                    className="w-full rounded-full border border-slate-200/70 bg-white/95 py-2 pr-9 pl-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                  {routeSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setRouteSearchQuery('')}
                      aria-label={t.buses.closeAria}
                      className="absolute top-1/2 right-2.5 flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Operator & Category filter pills */}
                <div className="flex flex-wrap gap-1.5">
                  {(['all', ...BUS_OPERATORS] as const).map((op) => {
                    const active = operatorFilter === op;
                    return (
                      <button
                        key={op}
                        type="button"
                        onClick={() => setOperatorFilter(op)}
                        className={`cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all duration-200 active:scale-[0.98] ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                            : 'border-slate-200/70 bg-white/90 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {op === 'all' ? t.buses.filterAll : op}
                      </button>
                    );
                  })}
                  {(['gradska', 'prigradska'] as const).map((cat) => {
                    const active = categoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(active ? 'all' : cat)}
                        className={`cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all duration-200 active:scale-[0.98] ${
                          active
                            ? 'border-sky-600 bg-sky-600 text-white shadow-xs'
                            : 'border-slate-200/70 bg-white/90 text-slate-600 hover:bg-sky-50'
                        }`}
                      >
                        {cat === 'gradska' ? t.buses.categoryCity : t.buses.categorySuburban}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  {filteredRoutes.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-4 py-5 text-center text-xs font-medium text-slate-500">
                      {t.buses.searchNoResults}
                    </div>
                  ) : null}
                  {filteredRoutes.map((route) => {
                    const isSelected = selectedRouteId === route.id;
                    const latestBus =
                      latestBusByRoute.get(route.id) ??
                      latestBusByRoute.get(route.lineCode) ??
                      null;
                    const latestUpdatedAt = latestBus
                      ? getPacketTimestampIso(latestBus)
                      : null;
                    const isLive = isBusTimestampLive(latestUpdatedAt, nowMs);
                    const badgeColor = route.color ?? getBusOperatorColor(route.operator);

                    return (
                      <div
                        key={route.id}
                        className={`rounded-2xl border p-4 shadow-2xs transition-all duration-200 ${
                          isSelected
                            ? 'border-sky-500/80 bg-sky-50/90 shadow-xs'
                            : isLive
                              ? 'border-emerald-200/80 bg-white/95 hover:border-emerald-300'
                              : 'border-slate-200/70 bg-white/95 hover:border-slate-300 hover:bg-slate-50/80'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectRoute(isSelected ? null : route);
                            if (!isSelected) {
                              onClose();
                            }
                          }}
                          className="flex w-full cursor-pointer items-start justify-between gap-2.5 text-left"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="rounded-md px-2 py-0.5 text-[11px] font-black text-white"
                                style={{ backgroundColor: badgeColor }}
                              >
                                {route.lineCode}
                              </span>
                              <span className="truncate text-xs font-extrabold text-slate-900">
                                {route.name}
                              </span>
                            </div>
                            <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500">
                              <span>
                                {route.operator} · {t.buses.stopsCount(route.stops.length)}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  route.category === 'gradska'
                                    ? 'bg-sky-50 text-sky-700'
                                    : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {route.category === 'gradska'
                                  ? t.buses.categoryCity
                                  : t.buses.categorySuburban}
                              </span>
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <BusLiveBadge
                              lastUpdatedAt={latestUpdatedAt}
                              nowMs={nowMs}
                            />
                            <Navigation
                              className={`h-3.5 w-3.5 ${isSelected ? 'text-sky-600' : 'text-slate-400'}`}
                              aria-hidden="true"
                            />
                          </div>
                        </button>

                        {isLive && latestBus && (
                          <div className="mt-2.5 flex justify-end border-t border-slate-100 pt-2">
                            <button
                              type="button"
                              onClick={() => {
                                onSelectBusOnMap(latestBus);
                                onClose();
                              }}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold text-white shadow-2xs transition-colors hover:bg-emerald-700"
                            >
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                              {t.buses.showOnMapBtn}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-500">
                  {t.buses.selectiveHint}
                </p>
              </section>
            </>
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-950">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                <div className="space-y-1.5 leading-relaxed">
                  <p className="font-semibold text-sky-950">{t.buses.driver.driverEntryNote}</p>
                  <p className="font-medium text-sky-900/90">{t.buses.driver.broadcastNote}</p>
                </div>
              </div>

              {/* Optional Driver PIN */}
              <div>
                <label
                  htmlFor="bus-driver-pin"
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <KeyRound className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  {t.buses.driver.pinLabelRequired}
                </label>
                <input
                  id="bus-driver-pin"
                  type="password"
                  value={driverPin}
                  onChange={(e) => {
                    setDriverPin(e.target.value);
                    if (pinError) setPinError(null);
                  }}
                  placeholder={t.buses.driver.pinPlaceholder}
                  disabled={isBroadcasting || isVerifyingPin}
                  autoComplete="off"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tracking-widest text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-100"
                />
                <p className="mt-1 text-[11px] text-slate-500">{t.buses.driver.pinOptionalHint}</p>
                {pinError && (
                  <p className="mt-1 text-xs font-bold text-rose-700" role="alert">
                    {pinError}
                  </p>
                )}
                {pinCooldownSec > 0 && !pinError && (
                  <p className="mt-1 text-xs font-semibold text-amber-800" role="status">
                    {t.buses.driver.pinCooldownError(pinCooldownSec)}
                  </p>
                )}
              </div>

              {/* Operator & Searchable Route Picker */}
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="bus-driver-operator"
                    className="block text-xs font-bold text-slate-700"
                  >
                    {t.buses.driver.operatorLabel}
                  </label>
                  <select
                    id="bus-driver-operator"
                    value={driverOperator}
                    disabled={isBroadcasting}
                    onChange={(e) => handleOperatorChange(e.target.value as BusOperator)}
                    className="mt-1 w-full rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-100"
                  >
                    {BUS_OPERATORS.map((op) => (
                      <option key={op} value={op}>
                        {op}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="bus-driver-route-search"
                    className="block text-xs font-bold text-slate-700"
                  >
                    {t.buses.driver.routeLabel}
                  </label>
                  <div className="relative mt-1">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="bus-driver-route-search"
                      type="search"
                      value={driverRouteSearch}
                      disabled={isBroadcasting}
                      onChange={(e) => setDriverRouteSearch(e.target.value)}
                      placeholder={t.buses.driver.routeSearchPlaceholder}
                      className="w-full rounded-full border border-slate-200/80 bg-white py-2 pr-9 pl-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-100"
                    />
                    {driverRouteSearch && !isBroadcasting && (
                      <button
                        type="button"
                        onClick={() => setDriverRouteSearch('')}
                        aria-label={t.buses.closeAria}
                        className="absolute top-1/2 right-2.5 flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div
                    role="listbox"
                    aria-label={t.buses.driver.routeLabel}
                    className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-2xl border border-slate-200/70 bg-white/95 p-1.5 shadow-2xs"
                  >
                    {filteredDriverRoutes.length === 0 ? (
                      <p className="px-3 py-3 text-center text-xs font-medium text-slate-500">
                        {t.buses.driver.noRouteMatch}
                      </p>
                    ) : (
                      filteredDriverRoutes.map((route) => {
                        const isPicked = selectedDriverRoute?.id === route.id;
                        const routeColor = route.color ?? getBusOperatorColor(route.operator);
                        return (
                          <button
                            key={route.id}
                            type="button"
                            role="option"
                            aria-selected={isPicked}
                            disabled={isBroadcasting}
                            onClick={() => {
                              if (route.operator !== driverOperator) {
                                setDriverOperator(route.operator);
                              }
                              setDriverRouteId(route.id);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-all duration-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${
                              isPicked
                                ? 'bg-sky-50 ring-1 ring-sky-500/50'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-black text-white"
                                style={{ backgroundColor: routeColor }}
                              >
                                {route.lineCode}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-slate-900">
                                  {route.name}
                                </p>
                                <p className="truncate text-[10px] font-medium text-slate-500">
                                  {route.operator}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                route.category === 'gradska'
                                  ? 'bg-sky-100/80 text-sky-800'
                                  : 'bg-amber-100/80 text-amber-900'
                              }`}
                            >
                              {route.category === 'gradska'
                                ? t.buses.categoryCity
                                : t.buses.categorySuburban}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Automatically assigned copyable Line Code */}
              {selectedDriverRoute && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/90 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      {t.buses.driver.assignedCodeLabel}
                    </p>
                    <p className="truncate text-xs font-semibold text-slate-700">
                      {selectedDriverRoute.name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyLineCode()}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-black tracking-wide text-white shadow-xs transition-transform active:scale-95"
                    style={{
                      backgroundColor:
                        selectedDriverRoute.color ??
                        getBusOperatorColor(selectedDriverRoute.operator),
                    }}
                    title={t.buses.driver.copyCodeAria}
                  >
                    <span className="font-mono">{selectedDriverRoute.lineCode}</span>
                    {copiedCode ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}

              {/* Direction toggle (outbound / return) */}
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <ArrowLeftRight className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  {t.buses.driver.directionLabel}
                </p>
                <div className="mt-1.5 inline-flex w-full rounded-xl border border-slate-200 bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => handleDirectionChange('outbound')}
                    className={`min-h-[38px] flex-1 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all ${
                      driverDirection === 'outbound'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.buses.directionOutbound}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDirectionChange('return')}
                    className={`min-h-[38px] flex-1 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all ${
                      driverDirection === 'return'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.buses.directionReturn}
                  </button>
                </div>
              </div>

              {/* Active Broadcast Status Card */}
              {isBroadcasting && (
                <div className="space-y-2 rounded-2xl border border-emerald-300 bg-emerald-50/80 p-3.5 text-xs text-emerald-950">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-black text-emerald-900">
                      <Radio className="h-4 w-4 animate-pulse text-emerald-600" aria-hidden="true" />
                      {t.buses.driver.liveBadge} · {selectedDriverRoute?.lineCode}
                    </span>
                    <span className="font-semibold text-emerald-800">
                      {wakeLockActive ? t.buses.driver.wakeLockOn : t.buses.driver.wakeLockOff}
                    </span>
                  </div>

                  {lastBroadcastAt ? (
                    <p className="font-mono text-[11px] font-bold text-emerald-900">
                      {t.buses.driver.lastSentLabel}{' '}
                      {new Date(lastBroadcastAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </p>
                  ) : (
                    <p className="text-[11px] font-medium text-emerald-800">
                      {t.buses.driver.waitingGps}
                    </p>
                  )}

                  {lastDriverCoords && (
                    <p className="font-mono text-[11px] text-emerald-800">
                      {lastDriverCoords.lat.toFixed(5)}, {lastDriverCoords.lng.toFixed(5)}
                    </p>
                  )}
                </div>
              )}

              {geoErrorMessage && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900"
                >
                  {geoErrorMessage}
                </div>
              )}

              {isTrackingDisabled && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950"
                >
                  {t.buses.driver.trackingDisabledNotice}
                </div>
              )}

              {/* Start / Stop Shift CTA */}
              {isBroadcasting ? (
                <button
                  type="button"
                  onClick={handleStopShift}
                  className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-rose-700"
                >
                  <Square className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                  {t.buses.driver.stopShiftBtn}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isTrackingDisabled || isVerifyingPin || pinCooldownSec > 0}
                  onClick={() => void handleStartShift()}
                  className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                  {isVerifyingPin
                    ? t.buses.driver.pinVerifyingBtn
                    : pinCooldownSec > 0
                      ? t.buses.driver.pinCooldownBtn(pinCooldownSec)
                      : t.buses.driver.startShiftBtn}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
