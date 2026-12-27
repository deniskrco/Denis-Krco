import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CarTaxiFront,
  ChevronLeft,
  Crosshair,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  Navigation,
  Phone,
  Power,
  Radio,
  RefreshCw,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { TaxiDriverLocation } from '../types/parking';
import { getFriendlyErrorMessage, isNetworkError } from '../utils/networkError';
import { calculateDistanceMeters, formatDistance } from '../utils/session';
import { getCurrentPositionWithFallback } from '../utils/geoProximity';
import { FreshnessBanner } from './FreshnessBanner';
import {
  buildTaxiGoogleMapsUrl,
  extractSupabaseErrorInfo,
  getTaxiAgeMinutes,
  readSavedTaxiDriverProfile,
  sanitizePhoneForTel,
  saveTaxiDriverProfile,
  type SupabaseErrorInfo,
  TAXI_REFRESH_INTERVAL_MS,
  upsertTaxiLocation,
} from '../utils/taxiRadar';

export type TaxiDrawerTab = 'nearest' | 'driver';

interface TaxiRadarDrawerProps {
  isOpen: boolean;
  initialTab?: TaxiDrawerTab;
  taxis: TaxiDriverLocation[];
  isLoading: boolean;
  error: string | null;
  errorInfo?: SupabaseErrorInfo | null;
  schemaMissing: boolean;
  showTaxiLayer: boolean;
  userLocation: { lat: number; lng: number } | null;
  nowMs: number;
  onToggleTaxiLayer: () => void;
  onRequestUserLocation: () => void;
  onSelectTaxiOnMap: (taxi: TaxiDriverLocation) => void;
  onLocalTaxiUpdate: (taxi: TaxiDriverLocation) => void;
  onRefreshTaxis: () => Promise<void>;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

export const TaxiRadarDrawer: React.FC<TaxiRadarDrawerProps> = ({
  isOpen,
  initialTab = 'nearest',
  taxis,
  isLoading,
  error,
  errorInfo = null,
  schemaMissing,
  showTaxiLayer,
  userLocation,
  nowMs,
  onToggleTaxiLayer,
  onRequestUserLocation,
  onSelectTaxiOnMap,
  onLocalTaxiUpdate,
  onRefreshTaxis,
  onClose,
  onToast,
}) => {
  const { t, lang } = useLanguage();
  const tRef = useRef(t);
  tRef.current = t;

  const [activeTab, setActiveTab] = useState<TaxiDrawerTab>(initialTab);

  // Driver mode state (lives across drawer open/close so 25s GPS refresh stays active)
  const initialProfile = useMemo(() => readSavedTaxiDriverProfile(), []);
  const [driverPin, setDriverPin] = useState('');
  const [driverCode, setDriverCode] = useState(initialProfile.driverCode);
  const [association, setAssociation] = useState(initialProfile.association);
  const [phone, setPhone] = useState(initialProfile.phone);

  const [isDriverLive, setIsDriverLive] = useState(false);
  const [isDriverBusy, setIsDriverBusy] = useState(false);
  const [driverError, setDriverError] = useState<string | null>(null);
  const [driverErrorInfo, setDriverErrorInfo] = useState<SupabaseErrorInfo | null>(null);
  const [lastSentAt, setLastSentAt] = useState<number | null>(null);
  const [lastCoords, setLastCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isTabHidden, setIsTabHidden] = useState(
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false
  );

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const sendCurrentGpsUpdate = useCallback(
    async (opts?: { showActivatedToast?: boolean }): Promise<boolean> => {
      const dict = tRef.current;
      const cleanPin = driverPin.trim();
      const cleanCode = driverCode.trim().toUpperCase().slice(0, 32);
      const cleanAssoc = association.trim().slice(0, 60);
      const cleanPhone = phone.trim().slice(0, 32);

      if (!cleanPin) {
        setDriverError(dict.taxi.driver.validationPin);
        setDriverErrorInfo(null);
        return false;
      }
      if (!cleanCode) {
        setDriverError(dict.taxi.driver.validationCode);
        setDriverErrorInfo(null);
        return false;
      }
      if (!sanitizePhoneForTel(cleanPhone)) {
        setDriverError(dict.taxi.driver.validationPhone);
        setDriverErrorInfo(null);
        return false;
      }

      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setDriverError(dict.taxi.driver.gpsUnavailableError);
        setDriverErrorInfo(null);
        return false;
      }

      setIsDriverBusy(true);
      setDriverError(null);
      setDriverErrorInfo(null);

      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          getCurrentPositionWithFallback(
            (pos) => resolve(pos),
            (err) => reject(err)
          );
        });

        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        const res = await upsertTaxiLocation({
          driverPin: cleanPin,
          driverCode: cleanCode,
          association: cleanAssoc || null,
          phone: cleanPhone,
          lat,
          lng,
          isActive: true,
        });

        if (res.invalidPin) {
          setDriverError(dict.taxi.driver.invalidPinError);
          setDriverErrorInfo(null);
          setIsDriverLive(false);
          return false;
        }
        if (!res.ok) {
          setDriverError(
            res.schemaMissing
              ? dict.taxi.driver.schemaMissingError
              : res.errorInfo && isNetworkError(res.errorInfo)
                ? dict.hooks.networkError
                : dict.taxi.driver.updateFailedError
          );
          setDriverErrorInfo(res.errorInfo ?? null);
          return false;
        }

        saveTaxiDriverProfile({
          driverCode: cleanCode,
          association: cleanAssoc,
          phone: cleanPhone,
        });

        const nowIso = new Date().toISOString();
        setLastCoords({ lat, lng });
        setLastSentAt(Date.now());
        setIsDriverLive(true);
        onLocalTaxiUpdate({
          driver_code: cleanCode,
          association_name: cleanAssoc || null,
          phone: cleanPhone,
          lat,
          lng,
          is_active: true,
          updated_at: nowIso,
        });

        if (opts?.showActivatedToast) {
          onToast?.(dict.taxi.driver.activatedToast(cleanCode));
        }
        return true;
      } catch (err: unknown) {
        if (
          err &&
          typeof err === 'object' &&
          'code' in err &&
          typeof (err as { code?: unknown }).code === 'number'
        ) {
          const geoCode = (err as { code: number }).code;
          setDriverError(
            geoCode === 1
              ? dict.taxi.driver.gpsDeniedError
              : dict.taxi.driver.gpsUnavailableError
          );
          setDriverErrorInfo(null);
          return false;
        }
        setDriverError(
          getFriendlyErrorMessage(err, dict.hooks.networkError, dict.taxi.driver.updateFailedError)
        );
        setDriverErrorInfo(extractSupabaseErrorInfo(err));
        return false;
      } finally {
        setIsDriverBusy(false);
      }
    },
    [association, driverCode, driverPin, onLocalTaxiUpdate, onToast, phone]
  );

  // Refresh every 25s strictly while tab/PWA is visible and driver mode is active
  useEffect(() => {
    const handleVisibility = () => {
      const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      setIsTabHidden(hidden);
      if (!hidden && isDriverLive) {
        void sendCurrentGpsUpdate();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isDriverLive, sendCurrentGpsUpdate]);

  useEffect(() => {
    if (!isDriverLive) return;

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      void sendCurrentGpsUpdate();
    }, TAXI_REFRESH_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [isDriverLive, sendCurrentGpsUpdate]);

  const handleActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendCurrentGpsUpdate({ showActivatedToast: true });
  };

  const handleGoOffline = async () => {
    const dict = tRef.current;
    const cleanCode = driverCode.trim().toUpperCase().slice(0, 32);
    const cleanPin = driverPin.trim();
    setIsDriverBusy(true);
    setDriverError(null);
    setDriverErrorInfo(null);

    try {
      if (cleanCode && cleanPin) {
        const res = await upsertTaxiLocation({
          driverPin: cleanPin,
          driverCode: cleanCode,
          association: association.trim() || null,
          phone: phone.trim(),
          lat: null,
          lng: null,
          isActive: false,
        });
        if (!res.ok) {
          setDriverError(
            res.invalidPin
              ? dict.taxi.driver.invalidPinError
              : res.schemaMissing
                ? dict.taxi.driver.schemaMissingError
                : res.errorInfo && isNetworkError(res.errorInfo)
                  ? dict.hooks.networkError
                  : dict.taxi.driver.updateFailedError
          );
          setDriverErrorInfo(res.errorInfo ?? null);
        }
      }
      setIsDriverLive(false);
      setLastSentAt(null);
      if (cleanCode) {
        onLocalTaxiUpdate({
          driver_code: cleanCode,
          association_name: association.trim() || null,
          phone: phone.trim(),
          lat: lastCoords?.lat ?? 0,
          lng: lastCoords?.lng ?? 0,
          is_active: false,
          updated_at: new Date().toISOString(),
        });
      }
      onToast?.(dict.taxi.driver.offlineToast);
    } catch (err: unknown) {
      setIsDriverLive(false);
      setDriverError(
        getFriendlyErrorMessage(err, dict.hooks.networkError, dict.taxi.driver.updateFailedError)
      );
      setDriverErrorInfo(extractSupabaseErrorInfo(err));
    } finally {
      setIsDriverBusy(false);
    }
  };

  const sortedTaxis = useMemo(() => {
    const enriched = taxis.map((taxi) => ({
      taxi,
      distanceMeters: userLocation
        ? calculateDistanceMeters(userLocation, { lat: taxi.lat, lng: taxi.lng })
        : null,
      ageMinutes: getTaxiAgeMinutes(taxi.updated_at, nowMs),
    }));

    return enriched.sort((a, b) => {
      if (a.distanceMeters !== null && b.distanceMeters !== null) {
        return a.distanceMeters - b.distanceMeters;
      }
      if (a.distanceMeters !== null) return -1;
      if (b.distanceMeters !== null) return 1;
      return new Date(b.taxi.updated_at).getTime() - new Date(a.taxi.updated_at).getTime();
    });
  }, [nowMs, taxis, userLocation]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[1255] flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="taxi-radar-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden rounded-none border-0 bg-white shadow-2xl sm:h-auto sm:max-h-[86dvh] sm:max-w-lg sm:rounded-3xl sm:border sm:border-slate-200/70 sm:bg-white/95 sm:backdrop-blur-md">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-slate-100 bg-slate-900 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white sm:px-5 sm:py-4 sm:pt-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={t.taxi.closeAria}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 text-sm font-bold text-white transition-colors hover:bg-white/20 sm:hidden cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              <span>{lang === 'en' ? 'Back' : 'Nazad'}</span>
            </button>
            <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-yellow-400 text-slate-950 shadow-xs sm:flex">
              <CarTaxiFront className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 id="taxi-radar-title" className="truncate text-lg font-extrabold tracking-tight sm:text-base">
                  {t.taxi.drawerTitle}
                </h2>
                {isDriverLive && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-300 border border-emerald-400/40">
                    <Radio className="h-2.5 w-2.5 animate-pulse" aria-hidden="true" />
                    {t.taxi.driver.liveBadge}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-300 truncate">{t.taxi.drawerSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.taxi.closeAria}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-200 transition-colors hover:bg-white/20 hover:text-white sm:h-9 sm:w-9 sm:bg-transparent sm:text-slate-300 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs + Layer Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200/70 bg-slate-50/80 px-4 py-3 backdrop-blur-sm">
          <div className="inline-flex flex-1 min-w-[210px] rounded-full border border-slate-200/70 bg-slate-100/90 p-1">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'nearest'}
              onClick={() => setActiveTab('nearest')}
              className={`flex-1 min-h-[36px] rounded-full px-3 py-1.5 text-xs font-extrabold transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                activeTab === 'nearest'
                  ? 'bg-yellow-400 text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.taxi.tabs.nearest} ({taxis.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'driver'}
              onClick={() => setActiveTab('driver')}
              className={`flex-1 min-h-[36px] rounded-full px-3 py-1.5 text-xs font-extrabold transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                activeTab === 'driver'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.taxi.tabs.driver}
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleTaxiLayer}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all duration-200 active:scale-[0.98] cursor-pointer shrink-0 ${
              showTaxiLayer
                ? 'border-yellow-400/80 bg-yellow-50/90 text-slate-900 hover:bg-yellow-100'
                : 'border-slate-200/70 bg-white/90 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {showTaxiLayer ? (
              <Eye className="h-3.5 w-3.5 text-slate-900" aria-hidden="true" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {showTaxiLayer ? t.taxi.hideLayerLabel : t.taxi.showLayerLabel}
            </span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4 text-[15px] sm:p-5 sm:text-xs">
          <FreshnessBanner metaKey="taxi_list" />

          {activeTab === 'nearest' ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-600">
                  {t.taxi.nearest.countLabel(taxis.length)}
                </p>
                <button
                  type="button"
                  onClick={() => void onRefreshTaxis()}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  {t.taxi.driver.refreshNowBtn.split(' ')[0]}
                </button>
              </div>

              {!userLocation && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-950">
                  <p className="leading-snug font-medium">{t.taxi.nearest.enableGpsHint}</p>
                  <button
                    type="button"
                    onClick={onRequestUserLocation}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
                  >
                    <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.taxi.nearest.locateMeBtn}
                  </button>
                </div>
              )}

              {(error || schemaMissing) && (
                <div
                  role="alert"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs space-y-1.5 ${
                    schemaMissing
                      ? 'border-amber-200 bg-amber-50 text-amber-950'
                      : 'border-rose-200 bg-rose-50 text-rose-900'
                  }`}
                >
                  <p className="font-semibold">
                    {error || t.taxi.nearest.schemaMissingNotice}
                  </p>
                  {errorInfo && (
                    <div
                      className={`rounded-lg border bg-white/80 px-2.5 py-2 font-mono text-[11px] leading-relaxed break-words space-y-0.5 ${
                        schemaMissing
                          ? 'border-amber-200/80 text-amber-950'
                          : 'border-rose-200/80 text-rose-950'
                      }`}
                    >
                      {errorInfo.code && (
                        <div>
                          <span className="font-bold">{t.taxi.driver.rpcErrorCodeLabel}:</span>{' '}
                          {errorInfo.code}
                        </div>
                      )}
                      {errorInfo.message && (
                        <div>
                          <span className="font-bold">{t.taxi.driver.rpcErrorMessageLabel}:</span>{' '}
                          {errorInfo.message}
                        </div>
                      )}
                      {errorInfo.details && (
                        <div>
                          <span className="font-bold">{t.taxi.driver.rpcErrorDetailsLabel}:</span>{' '}
                          {errorInfo.details}
                        </div>
                      )}
                      {errorInfo.hint && (
                        <div>
                          <span className="font-bold">{t.taxi.driver.rpcErrorHintLabel}:</span>{' '}
                          {errorInfo.hint}
                        </div>
                      )}
                      <div>
                        <span className="font-bold">{t.taxi.driver.rpcErrorHostLabel}:</span>{' '}
                        {errorInfo.host}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {isLoading && sortedTaxis.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">{t.map.loading}</div>
              ) : sortedTaxis.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center">
                  <CarTaxiFront
                    className="mx-auto h-8 w-8 text-slate-400"
                    aria-hidden="true"
                  />
                  <p className="mt-2.5 text-sm font-bold text-slate-800">
                    {t.taxi.nearest.emptyTitle}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {t.taxi.nearest.emptyBody}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {sortedTaxis.map(({ taxi, distanceMeters, ageMinutes }) => {
                    const telHref = sanitizePhoneForTel(taxi.phone);
                    const mapsUrl = buildTaxiGoogleMapsUrl(taxi, userLocation);
                    const freshnessText =
                      ageMinutes < 1
                        ? t.taxi.nearest.freshNow
                        : t.taxi.nearest.freshMinsAgo(ageMinutes);

                    const freshnessClass =
                      ageMinutes <= 5
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : ageMinutes <= 15
                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200';

                    return (
                      <div
                        key={taxi.driver_code}
                        className="rounded-2xl border border-slate-200/70 bg-white/95 p-4 shadow-2xs transition-all duration-200 hover:border-yellow-400/80"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded-lg border border-slate-900/15 bg-yellow-300 px-2 py-0.5 text-xs font-black tracking-wide text-slate-950">
                                <CarTaxiFront className="h-3.5 w-3.5" aria-hidden="true" />
                                {taxi.driver_code}
                              </span>
                              <span
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${freshnessClass}`}
                              >
                                {freshnessText}
                              </span>
                            </div>
                            {taxi.association_name && (
                              <p className="mt-1 text-xs font-semibold text-slate-700 truncate">
                                {taxi.association_name}
                              </p>
                            )}
                          </div>

                          <div className="text-right shrink-0">
                            <p className="font-mono text-sm font-black text-slate-900 tabular-nums">
                              {distanceMeters !== null
                                ? formatDistance(distanceMeters)
                                : '—'}
                            </p>
                            {distanceMeters === null && (
                              <p className="text-[10px] text-slate-400">
                                {t.taxi.nearest.distanceUnknown}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {telHref && (
                            <a
                              href={`tel:${telHref}`}
                              className="flex flex-1 min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-yellow-300 transition-colors hover:bg-slate-800 whitespace-nowrap"
                            >
                              <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              {t.taxi.nearest.callBtn}
                            </a>
                          )}
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex flex-1 min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap"
                          >
                            <Navigation
                              className="h-3.5 w-3.5 shrink-0 text-blue-600"
                              aria-hidden="true"
                            />
                            {t.taxi.nearest.routeBtn}
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectTaxiOnMap(taxi);
                              onClose();
                            }}
                            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-yellow-300 bg-yellow-50 px-2.5 py-1.5 text-xs font-bold text-slate-900 transition-colors hover:bg-yellow-100 cursor-pointer whitespace-nowrap"
                            title={t.taxi.nearest.focusOnMapBtn}
                          >
                            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <p className="leading-relaxed font-medium">{t.taxi.driver.privacyNote}</p>
              </div>

              {isDriverLive && (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-900">
                      <Radio className="h-4 w-4 text-emerald-600 animate-pulse" aria-hidden="true" />
                      {t.taxi.driver.liveBadge} · {driverCode.trim().toUpperCase()}
                    </span>
                    {lastSentAt && (
                      <span className="font-mono text-[11px] font-bold text-emerald-800">
                        {t.taxi.driver.lastSentLabel}{' '}
                        {new Date(lastSentAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] font-medium text-emerald-900">
                    {isTabHidden ? t.taxi.driver.pausedTabNote : t.taxi.driver.refreshNote}
                  </p>

                  {lastCoords && (
                    <p className="font-mono text-[11px] text-emerald-800">
                      {t.taxi.driver.coordsLabel} {lastCoords.lat.toFixed(5)},{' '}
                      {lastCoords.lng.toFixed(5)}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isDriverBusy}
                      onClick={() => void sendCurrentGpsUpdate()}
                      className="inline-flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 shrink-0 ${isDriverBusy ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      {t.taxi.driver.refreshNowBtn}
                    </button>
                    <button
                      type="button"
                      disabled={isDriverBusy}
                      onClick={() => void handleGoOffline()}
                      className="inline-flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-rose-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <Power className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {isDriverBusy ? t.taxi.driver.goingOfflineBtn : t.taxi.driver.offlineBtn}
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={(e) => void handleActivateSubmit(e)} className="space-y-3">
                <div>
                  <label
                    htmlFor="taxi-driver-pin"
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-700"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    {t.taxi.driver.pinLabel}
                  </label>
                  <input
                    id="taxi-driver-pin"
                    type="password"
                    value={driverPin}
                    onChange={(e) => setDriverPin(e.target.value)}
                    placeholder={t.taxi.driver.pinPlaceholder}
                    autoComplete="off"
                    disabled={isDriverLive}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tracking-widest text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-100"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="taxi-driver-code"
                      className="block text-xs font-bold text-slate-700"
                    >
                      {t.taxi.driver.codeLabel}
                    </label>
                    <input
                      id="taxi-driver-code"
                      type="text"
                      value={driverCode}
                      onChange={(e) => setDriverCode(e.target.value)}
                      placeholder={t.taxi.driver.codePlaceholder}
                      maxLength={32}
                      disabled={isDriverLive}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm font-bold uppercase text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="taxi-driver-assoc"
                      className="block text-xs font-bold text-slate-700"
                    >
                      {t.taxi.driver.associationLabel}
                    </label>
                    <input
                      id="taxi-driver-assoc"
                      type="text"
                      value={association}
                      onChange={(e) => setAssociation(e.target.value)}
                      placeholder={t.taxi.driver.associationPlaceholder}
                      maxLength={60}
                      disabled={isDriverLive}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="taxi-driver-phone"
                    className="block text-xs font-bold text-slate-700"
                  >
                    {t.taxi.driver.phoneLabel}
                  </label>
                  <input
                    id="taxi-driver-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t.taxi.driver.phonePlaceholder}
                    maxLength={32}
                    disabled={isDriverLive}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-100"
                  />
                </div>

                {driverError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-900 space-y-1.5"
                  >
                    <p className="font-semibold">{driverError}</p>
                    {driverErrorInfo && (
                      <div className="rounded-lg border border-rose-200/80 bg-white/80 px-2.5 py-2 font-mono text-[11px] leading-relaxed text-rose-950 break-words space-y-0.5">
                        {driverErrorInfo.code && (
                          <div>
                            <span className="font-bold">{t.taxi.driver.rpcErrorCodeLabel}:</span>{' '}
                            {driverErrorInfo.code}
                          </div>
                        )}
                        {driverErrorInfo.message && (
                          <div>
                            <span className="font-bold">
                              {t.taxi.driver.rpcErrorMessageLabel}:
                            </span>{' '}
                            {driverErrorInfo.message}
                          </div>
                        )}
                        {driverErrorInfo.details && (
                          <div>
                            <span className="font-bold">
                              {t.taxi.driver.rpcErrorDetailsLabel}:
                            </span>{' '}
                            {driverErrorInfo.details}
                          </div>
                        )}
                        {driverErrorInfo.hint && (
                          <div>
                            <span className="font-bold">{t.taxi.driver.rpcErrorHintLabel}:</span>{' '}
                            {driverErrorInfo.hint}
                          </div>
                        )}
                        <div>
                          <span className="font-bold">{t.taxi.driver.rpcErrorHostLabel}:</span>{' '}
                          {driverErrorInfo.host}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {!isDriverLive && (
                  <button
                    type="submit"
                    disabled={isDriverBusy}
                    className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-black text-slate-950 shadow-sm transition-colors hover:bg-yellow-300 disabled:opacity-60 cursor-pointer"
                  >
                    <CarTaxiFront className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {isDriverBusy ? t.taxi.driver.activatingBtn : t.taxi.driver.activateBtn}
                  </button>
                )}
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
