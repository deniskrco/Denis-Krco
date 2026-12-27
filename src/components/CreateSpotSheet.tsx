import React, { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Construction,
  Eye,
  Home,
  Infinity as InfinityIcon,
  KeyRound,
  LocateFixed,
  MapPin,
  MessageSquare,
  Minus,
  OctagonAlert,
  Plus,
  RefreshCw,
  Store,
  Tag,
  X,
} from 'lucide-react';
import { PoliceIcon } from './PoliceIcon';
import { useLanguage } from '../i18n/LanguageContext';
import {
  isAlertStatus,
  type CreateSpotPayload,
  type SpotStatus,
} from '../types/parking';
import {
  GeoProximityError,
  MAX_PARKING_REPORT_DISTANCE_METERS,
  verifyParkingReportProximity,
} from '../utils/geoProximity';
import type { VoiceParseResult } from '../utils/parseVoiceStatus';
import { VoiceReportButton } from './VoiceReportButton';
import { buildStreetViewUrl, getStreetViewLabels } from '../utils/streetView';

interface CreateSpotSheetProps {
  coordinates: { lat: number; lng: number };
  sourceLabel: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: CreateSpotPayload) => Promise<void>;
}

const CAPACITY_PRESETS = [5, 10, 20, 40] as const;

export const CreateSpotSheet: React.FC<CreateSpotSheetProps> = ({
  coordinates,
  sourceLabel,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}) => {
  const { lang, t } = useLanguage();
  const [status, setStatus] = useState<SpotStatus>('free_now');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  // Venue & private host parking state
  const [venueName, setVenueName] = useState('');
  const [capacity, setCapacity] = useState<number>(10);
  const [availableSpots, setAvailableSpots] = useState<number>(5);
  const [accessNote, setAccessNote] = useState('');
  const [venuePin, setVenuePin] = useState('');
  const [dailyOffer, setDailyOffer] = useState('');
  const [geofenceState, setGeofenceState] = useState<
    | { phase: 'idle' }
    | { phase: 'checking' }
    | { phase: 'allowed'; distanceMeters: number }
    | { phase: 'too_far'; distanceMeters: number }
    | { phase: 'error'; code: 'unsupported' | 'denied' | 'unavailable' | 'timeout' }
  >({ phase: 'idle' });
  const [geofenceRetryTick, setGeofenceRetryTick] = useState(0);
  const [isCheckingGps, setIsCheckingGps] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const alertSelected = isAlertStatus(status);
  const isTakenSelected = status === 'taken';
  const isVenueSelected = status === 'venue_parking';
  const isPrivateSelected = status === 'private_parking';
  const requiresParkingGeofence = !alertSelected && !isTakenSelected;

  useEffect(() => {
    if (!requiresParkingGeofence) {
      setGeofenceState({ phase: 'idle' });
      return;
    }

    let cancelled = false;
    setGeofenceState({ phase: 'checking' });

    void verifyParkingReportProximity(coordinates, MAX_PARKING_REPORT_DISTANCE_METERS)
      .then((check) => {
        if (cancelled) return;
        const dist = Math.round(check.distanceMeters ?? 0);
        if (check.allowed) {
          setGeofenceState({ phase: 'allowed', distanceMeters: dist });
        } else {
          setGeofenceState({ phase: 'too_far', distanceMeters: dist });
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof GeoProximityError) {
          setGeofenceState({ phase: 'error', code: err.code });
        } else {
          setGeofenceState({ phase: 'error', code: 'unavailable' });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [coordinates.lat, coordinates.lng, geofenceRetryTick, requiresParkingGeofence]);

  const quickNotes = alertSelected
    ? t.createSheet.quickNotes.alert
    : isVenueSelected
      ? t.createSheet.quickNotes.venue
      : isPrivateSelected
        ? t.createSheet.quickNotes.private
        : t.createSheet.quickNotes.parking;

  const handleCapacityChange = (nextRaw: number) => {
    const safeCap = Math.max(1, Math.min(200, Number.isFinite(nextRaw) ? Math.round(nextRaw) : 1));
    setCapacity(safeCap);
    setAvailableSpots((prev) => Math.max(0, Math.min(safeCap, prev)));
  };

  const handleAvailableChange = (nextRaw: number) => {
    const safeAvail = Math.max(
      0,
      Math.min(capacity, Number.isFinite(nextRaw) ? Math.round(nextRaw) : 0)
    );
    setAvailableSpots(safeAvail);
  };

  const handleVoiceParsed = (result: VoiceParseResult) => {
    setLocalError(null);
    setStatus(result.status);
    setDescription(result.cleanedNote);
  };

  const submitButtonClass =
    status === 'do_not_park'
      ? 'bg-red-600 hover:bg-red-700'
      : status === 'no_parking'
        ? 'bg-orange-500 hover:bg-orange-600'
        : status === 'roadworks'
          ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
          : status === 'police'
            ? 'bg-indigo-600 hover:bg-indigo-700'
            : status === 'taken'
              ? 'bg-slate-700 hover:bg-slate-800'
              : status === 'venue_parking'
                ? 'bg-teal-600 hover:bg-teal-700'
                : status === 'private_parking'
                  ? 'bg-violet-600 hover:bg-violet-700'
                  : status === 'always_free'
                    ? 'bg-blue-600 hover:bg-blue-700'
                    : 'bg-emerald-600 hover:bg-emerald-700';

  const mapGeoErrorToMessage = (
    code: 'unsupported' | 'denied' | 'unavailable' | 'timeout'
  ): string => {
    if (code === 'denied') return t.createSheet.geofence.requiredDenied;
    if (code === 'timeout') return t.createSheet.geofence.requiredTimeout;
    if (code === 'unsupported') return t.createSheet.geofence.requiredUnsupported;
    return t.createSheet.geofence.requiredUnavailable;
  };

  const ensureParkingGeofence = async (): Promise<boolean> => {
    if (!requiresParkingGeofence) return true;
    setIsCheckingGps(true);
    setGeofenceState({ phase: 'checking' });
    try {
      const check = await verifyParkingReportProximity(
        coordinates,
        MAX_PARKING_REPORT_DISTANCE_METERS
      );
      const dist = Math.round(check.distanceMeters ?? 0);
      if (!check.allowed) {
        setGeofenceState({ phase: 'too_far', distanceMeters: dist });
        setLocalError(
          t.createSheet.geofence.tooFar(dist, MAX_PARKING_REPORT_DISTANCE_METERS)
        );
        return false;
      }
      setGeofenceState({ phase: 'allowed', distanceMeters: dist });
      return true;
    } catch (err: unknown) {
      const code = err instanceof GeoProximityError ? err.code : 'unavailable';
      setGeofenceState({ phase: 'error', code });
      setLocalError(mapGeoErrorToMessage(code));
      return false;
    } finally {
      setIsCheckingGps(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (isVenueSelected) {
      const trimmedVenue = venueName.trim();
      if (!trimmedVenue) {
        setLocalError(t.createSheet.validation.venueNameRequired);
        return;
      }

      const trimmedPin = venuePin.trim();
      if (trimmedPin.length > 0 && !/^\d{4}$/.test(trimmedPin)) {
        setLocalError(t.createSheet.validation.venuePinInvalid);
        return;
      }

      const ok = await ensureParkingGeofence();
      if (!ok) return;

      const safeCap = Math.max(1, Math.min(200, capacity));
      const safeAvail = Math.max(0, Math.min(safeCap, availableSpots));
      const trimmedAccessNote = accessNote.trim();
      const trimmedOffer = dailyOffer.trim();

      await onSubmit({
        lat: coordinates.lat,
        lng: coordinates.lng,
        status: 'venue_parking',
        title: trimmedVenue,
        description: trimmedAccessNote,
        venue_name: trimmedVenue,
        capacity: safeCap,
        available_spots: safeAvail,
        access_note: trimmedAccessNote || null,
        venue_pin: trimmedPin || null,
        daily_offer: trimmedOffer || null,
      });
      return;
    }

    if (isPrivateSelected) {
      const trimmedAccessNote = accessNote.trim();
      if (!trimmedAccessNote) {
        setLocalError(t.createSheet.validation.privateDescRequired);
        return;
      }

      const trimmedPin = venuePin.trim();
      if (!/^\d{4}$/.test(trimmedPin)) {
        setLocalError(t.createSheet.validation.privatePinRequired);
        return;
      }

      const ok = await ensureParkingGeofence();
      if (!ok) return;

      await onSubmit({
        lat: coordinates.lat,
        lng: coordinates.lng,
        status: 'private_parking',
        title: title.trim(),
        description: trimmedAccessNote,
        access_note: trimmedAccessNote,
        venue_pin: trimmedPin,
        is_private_host: true,
      });
      return;
    }

    if (requiresParkingGeofence) {
      const ok = await ensureParkingGeofence();
      if (!ok) return;
    }

    await onSubmit({
      lat: coordinates.lat,
      lng: coordinates.lng,
      status,
      title: title.trim(),
      description: description.trim(),
    });
  };

  const isGeofenceBlocking =
    requiresParkingGeofence &&
    (geofenceState.phase === 'checking' ||
      geofenceState.phase === 'too_far' ||
      geofenceState.phase === 'error');

  const displayedError = localError || errorMessage;

  return (
    <div className="fixed inset-0 z-[1260] flex flex-col bg-white sm:inset-auto sm:right-6 sm:bottom-6 sm:z-[1100] sm:block sm:w-[430px] sm:bg-transparent">
      <div className="flex h-[100dvh] flex-col overflow-hidden bg-white sm:block sm:h-auto sm:max-h-[86dvh] sm:overflow-y-auto sm:rounded-3xl sm:border sm:border-slate-200/70 sm:bg-white/95 sm:p-5 sm:shadow-2xl sm:backdrop-blur-md">
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-slate-100 bg-white px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:border-0 sm:bg-transparent sm:p-0">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label={t.createSheet.closeAria}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-100 sm:hidden cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              <span>{lang === 'en' ? 'Back' : 'Nazad'}</span>
            </button>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold tracking-tight text-slate-900">
                {alertSelected
                  ? t.createSheet.titleAlert
                  : isVenueSelected
                    ? t.createSheet.titleVenue
                    : isPrivateSelected
                      ? t.createSheet.titlePrivate
                      : isTakenSelected
                        ? t.createSheet.titleTaken
                        : t.createSheet.titleFree}
              </h2>
              <p className="mt-0.5 hidden items-center gap-1.5 text-xs text-slate-500 sm:flex">
                <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span>{sourceLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {coordinates.lat.toFixed(5)}, {coordinates.lng.toFixed(5)}
                </span>
              </p>
              <a
                href={buildStreetViewUrl(coordinates.lat, coordinates.lng)}
                target="_blank"
                rel="noopener noreferrer"
                title={getStreetViewLabels(lang).tooltip}
                aria-label={getStreetViewLabels(lang).tooltip}
                className="mt-1.5 hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 sm:inline-flex"
              >
                <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {getStreetViewLabels(lang).label}
              </a>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.createSheet.closeAria}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 sm:bg-transparent sm:text-slate-500 sm:hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:overflow-visible sm:p-0">
          <div className="mb-3 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:hidden">
            <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <MapPin className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
              <span>{sourceLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs tabular-nums">
                {coordinates.lat.toFixed(5)}, {coordinates.lng.toFixed(5)}
              </span>
            </p>
            <a
              href={buildStreetViewUrl(coordinates.lat, coordinates.lng)}
              target="_blank"
              rel="noopener noreferrer"
              title={getStreetViewLabels(lang).tooltip}
              aria-label={getStreetViewLabels(lang).tooltip}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100"
            >
              <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
              {getStreetViewLabels(lang).label}
            </a>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 sm:mt-4">
          <VoiceReportButton onVoiceParsed={handleVoiceParsed} />

          {isTakenSelected && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-800">
              <span className="font-semibold">{t.createSheet.voiceTakenNotice}</span>
              <button
                type="button"
                onClick={() => setStatus('free_now')}
                className="font-semibold text-emerald-700 hover:underline cursor-pointer"
              >
                {t.createSheet.voiceBackToFree}
              </button>
            </div>
          )}

          {/* Group 1: Parking */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t.createSheet.groupParking}
            </p>
            <div
              className="grid grid-cols-2 gap-2"
              role="radiogroup"
              aria-label={t.createSheet.groupParking}
            >
              <button
                type="button"
                role="radio"
                aria-checked={status === 'free_now'}
                onClick={() => {
                  setLocalError(null);
                  setStatus('free_now');
                }}
                className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                  status === 'free_now'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  <Clock className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  {t.createSheet.options.freeNowTitle}
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">
                  {t.createSheet.options.freeNowDesc}
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={status === 'always_free'}
                onClick={() => {
                  setLocalError(null);
                  setStatus('always_free');
                }}
                className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                  status === 'always_free'
                    ? 'border-blue-600 bg-blue-50 text-blue-950 ring-2 ring-blue-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  <InfinityIcon className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
                  {t.createSheet.options.alwaysFreeTitle}
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">
                  {t.createSheet.options.alwaysFreeDesc}
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={isVenueSelected}
                onClick={() => {
                  setLocalError(null);
                  setStatus('venue_parking');
                }}
                className={`col-span-2 flex min-h-[56px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                  isVenueSelected
                    ? 'border-teal-600 bg-teal-50 text-teal-950 ring-2 ring-teal-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-bold">
                    <Store className="h-4 w-4 text-teal-600 shrink-0" aria-hidden="true" />
                    {t.createSheet.options.venueTitle}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-600">
                    {t.createSheet.options.venueDesc}
                  </span>
                </div>
                <span className="shrink-0 rounded-lg bg-teal-100 px-2 py-1 font-mono text-[11px] font-bold text-teal-800">
                  {availableSpots}/{capacity}
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={isPrivateSelected}
                onClick={() => {
                  setLocalError(null);
                  setStatus('private_parking');
                }}
                className={`col-span-2 flex min-h-[56px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                  isPrivateSelected
                    ? 'border-violet-600 bg-violet-50 text-violet-950 ring-2 ring-violet-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-bold">
                    <Home className="h-4 w-4 text-violet-600 shrink-0" aria-hidden="true" />
                    {t.createSheet.options.privateTitle}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-600">
                    {t.createSheet.options.privateDesc}
                  </span>
                </div>
                <span className="shrink-0 rounded-lg bg-violet-100 px-2 py-1 text-[11px] font-bold text-violet-800">
                  {t.createSheet.options.privateBadge}
                </span>
              </button>
            </div>
          </div>

          {/* Private Parking Host fields */}
          {isPrivateSelected && (
            <div className="space-y-3.5 rounded-2xl border border-violet-200 bg-violet-50/50 p-3.5">
              <div className="flex items-start gap-2 rounded-xl border border-violet-200/80 bg-white px-3 py-2 text-[11px] text-violet-950">
                <MessageSquare className="h-3.5 w-3.5 text-violet-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{t.createSheet.privateInfoBanner}</span>
              </div>

              <div>
                <label
                  htmlFor="private-title"
                  className="block text-xs font-semibold text-slate-800"
                >
                  {t.createSheet.privateTitleLabel}
                </label>
                <input
                  id="private-title"
                  type="text"
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.createSheet.privateTitlePlaceholder}
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-700 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="private-access-note"
                  className="block text-xs font-semibold text-slate-800"
                >
                  {t.createSheet.privateDescLabel} <span className="text-rose-600">*</span>
                </label>
                <input
                  id="private-access-note"
                  type="text"
                  maxLength={240}
                  value={accessNote}
                  onChange={(e) => {
                    setAccessNote(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder={t.createSheet.privateDescPlaceholder}
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-700 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {quickNotes.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setAccessNote(preset);
                        if (localError) setLocalError(null);
                      }}
                      className="min-h-[30px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-violet-400 hover:text-slate-900 cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="private-owner-pin"
                  className="flex items-center gap-1 text-xs font-semibold text-slate-800"
                >
                  <KeyRound className="h-3.5 w-3.5 text-violet-700 shrink-0" aria-hidden="true" />
                  {t.createSheet.privatePinLabel} <span className="text-rose-600">*</span>
                </label>
                <input
                  id="private-owner-pin"
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  value={venuePin}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                    setVenuePin(digits);
                    if (localError) setLocalError(null);
                  }}
                  placeholder={t.createSheet.privatePinPlaceholder}
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-violet-200 bg-white px-3.5 py-2 font-mono text-sm tracking-widest text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:border-violet-700 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">{t.createSheet.privatePinHint}</p>
              </div>
            </div>
          )}

          {/* Venue-specific fields */}
          {isVenueSelected ? (
            <div className="space-y-3.5 rounded-2xl border border-teal-200 bg-teal-50/50 p-3.5">
              <div>
                <label htmlFor="venue-name" className="block text-xs font-semibold text-slate-800">
                  {t.createSheet.venueNameLabel} <span className="text-rose-600">*</span>
                </label>
                <input
                  id="venue-name"
                  type="text"
                  maxLength={80}
                  value={venueName}
                  onChange={(e) => {
                    setVenueName(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder={t.createSheet.venueNamePlaceholder}
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="venue-capacity"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    {t.createSheet.venueCapacityLabel}
                  </label>
                  <div className="mt-1 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCapacityChange(capacity - 1)}
                      disabled={capacity <= 1}
                      aria-label="Smanji ukupan kapacitet"
                      className="flex h-[42px] w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      id="venue-capacity"
                      type="number"
                      min={1}
                      max={200}
                      value={capacity}
                      onChange={(e) => handleCapacityChange(Number(e.target.value))}
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-2 py-2 text-center font-mono text-sm font-bold text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleCapacityChange(capacity + 1)}
                      disabled={capacity >= 200}
                      aria-label="Povećaj ukupan kapacitet"
                      className="flex h-[42px] w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="venue-available"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    {t.createSheet.venueAvailableLabel}
                  </label>
                  <div className="mt-1 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAvailableChange(availableSpots - 1)}
                      disabled={availableSpots <= 0}
                      aria-label="-1"
                      className="flex h-[42px] w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      id="venue-available"
                      type="number"
                      min={0}
                      max={capacity}
                      value={availableSpots}
                      onChange={(e) => handleAvailableChange(Number(e.target.value))}
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-2 py-2 text-center font-mono text-sm font-bold text-teal-800 focus:border-teal-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleAvailableChange(availableSpots + 1)}
                      disabled={availableSpots >= capacity}
                      aria-label="+1"
                      className="flex h-[42px] w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
                  <span>{t.createSheet.venueQuickLabel}</span>
                  <span
                    className={`font-mono font-bold ${
                      availableSpots === 0 ? 'text-rose-700' : 'text-teal-800'
                    }`}
                  >
                    {availableSpots === 0
                      ? t.createSheet.venueAvailableFull
                      : t.createSheet.venueAvailableSummary(availableSpots, capacity)}
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {CAPACITY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleCapacityChange(preset)}
                      className={`min-h-[30px] rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                        capacity === preset
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
                      }`}
                    >
                      {preset} {t.createSheet.venueQuickPresetUnit}
                    </button>
                  ))}
                </div>

                <input
                  type="range"
                  min={0}
                  max={capacity}
                  value={availableSpots}
                  onChange={(e) => handleAvailableChange(Number(e.target.value))}
                  aria-label={t.createSheet.venueAvailableLabel}
                  className="mt-2.5 w-full accent-teal-600 cursor-pointer"
                />
              </div>

              <div>
                <label
                  htmlFor="venue-access-note"
                  className="block text-xs font-semibold text-slate-800"
                >
                  {t.createSheet.venueAccessLabel}
                </label>
                <input
                  id="venue-access-note"
                  type="text"
                  maxLength={240}
                  value={accessNote}
                  onChange={(e) => setAccessNote(e.target.value)}
                  placeholder={t.createSheet.venueAccessPlaceholder}
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {quickNotes.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAccessNote(preset)}
                      className="min-h-[30px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-teal-400 hover:text-slate-900 cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label
                    htmlFor="venue-pin"
                    className="flex items-center gap-1 text-xs font-semibold text-slate-800"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                    {t.createSheet.venuePinLabel}
                  </label>
                  <input
                    id="venue-pin"
                    type="password"
                    inputMode="numeric"
                    pattern="\d{4}"
                    maxLength={4}
                    value={venuePin}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setVenuePin(digits);
                      if (localError) setLocalError(null);
                    }}
                    placeholder={t.createSheet.venuePinPlaceholder}
                    className="mt-1 w-full min-h-[42px] rounded-xl border border-teal-200 bg-white px-3.5 py-2 font-mono text-sm tracking-widest text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">{t.createSheet.venuePinHint}</p>
                </div>

                <div>
                  <label
                    htmlFor="venue-daily-offer"
                    className="flex items-center gap-1 text-xs font-semibold text-slate-800"
                  >
                    <Tag className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                    {t.createSheet.venueOfferLabel}
                  </label>
                  <input
                    id="venue-daily-offer"
                    type="text"
                    maxLength={140}
                    value={dailyOffer}
                    onChange={(e) => setDailyOffer(e.target.value)}
                    placeholder={t.createSheet.venueOfferPlaceholder}
                    className="mt-1 w-full min-h-[42px] rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">{t.createSheet.venueOfferHint}</p>
                </div>
              </div>
            </div>
          ) : null}

          {/* Group 2: Zabrane i upozorenja */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t.createSheet.groupAlerts}
            </p>
            <div
              className="grid grid-cols-2 gap-2"
              role="radiogroup"
              aria-label={t.createSheet.groupAlerts}
            >
              <button
                type="button"
                role="radio"
                aria-checked={status === 'do_not_park'}
                onClick={() => {
                  setLocalError(null);
                  setStatus('do_not_park');
                }}
                className={`flex min-h-[58px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                  status === 'do_not_park'
                    ? 'border-red-600 bg-red-50 text-red-950 ring-2 ring-red-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold leading-snug">
                  <OctagonAlert className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
                  <span>{t.createSheet.options.doNotParkTitle}</span>
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">
                  {t.createSheet.options.doNotParkDesc}
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={status === 'no_parking'}
                onClick={() => {
                  setLocalError(null);
                  setStatus('no_parking');
                }}
                className={`flex min-h-[58px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                  status === 'no_parking'
                    ? 'border-orange-500 bg-orange-50 text-orange-950 ring-2 ring-orange-500/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold leading-snug">
                  <Ban className="h-4 w-4 text-orange-500 shrink-0" aria-hidden="true" />
                  <span>{t.createSheet.options.noParkingTitle}</span>
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">
                  {t.createSheet.options.noParkingDesc}
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={status === 'roadworks'}
                onClick={() => {
                  setLocalError(null);
                  setStatus('roadworks');
                }}
                className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                  status === 'roadworks'
                    ? 'border-amber-500 bg-amber-50 text-amber-950 ring-2 ring-amber-500/25'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  <Construction className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
                  <span>{t.createSheet.options.roadworksTitle}</span>
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">
                  {t.createSheet.options.roadworksDesc}
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={status === 'police'}
                onClick={() => {
                  setLocalError(null);
                  setStatus('police');
                }}
                className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                  status === 'police'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-950 ring-2 ring-indigo-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  <PoliceIcon className="h-[18px] w-[18px] text-indigo-600 shrink-0" />
                  <span>{t.createSheet.options.policeTitle}</span>
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">
                  {t.createSheet.options.policeDesc}
                </span>
              </button>
            </div>
          </div>

          {/* Standard spot / alert fields when not venue_parking and not private_parking */}
          {!isVenueSelected && !isPrivateSelected && (
            <>
              <div>
                <label htmlFor="spot-title" className="block text-xs font-semibold text-slate-700">
                  {alertSelected
                    ? t.createSheet.standardTitleLabelAlert
                    : t.createSheet.standardTitleLabelSpot}
                </label>
                <input
                  id="spot-title"
                  type="text"
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    alertSelected
                      ? t.createSheet.standardTitlePlaceholderAlert
                      : t.createSheet.standardTitlePlaceholderSpot
                  }
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="spot-description"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {alertSelected
                    ? t.createSheet.standardDescLabelAlert
                    : t.createSheet.standardDescLabelSpot}
                </label>
                <input
                  id="spot-description"
                  type="text"
                  maxLength={240}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    alertSelected
                      ? t.createSheet.standardDescPlaceholderAlert
                      : t.createSheet.standardDescPlaceholderSpot
                  }
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {quickNotes.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDescription(preset)}
                      className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {requiresParkingGeofence && (
            <div className="space-y-2">
              <p className="rounded-xl border border-sky-200/80 bg-sky-50/85 px-3.5 py-2 text-[11px] font-medium leading-snug text-sky-950">
                {lang === 'en'
                  ? 'Reporting is allowed only within 100 m of the location — to keep the map accurate and prevent false reports.'
                  : 'Prijava je dozvoljena samo u krugu od 100 m od lokacije — radi tačnosti mape i sprečavanja lažnih informacija.'}
              </p>
              <div
                role={
                  geofenceState.phase === 'too_far' || geofenceState.phase === 'error'
                    ? 'alert'
                    : 'status'
                }
                className={`flex items-start justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs backdrop-blur-sm ${
                  geofenceState.phase === 'allowed'
                    ? 'border-emerald-200/90 bg-emerald-50/90 text-emerald-950'
                    : geofenceState.phase === 'too_far' || geofenceState.phase === 'error'
                      ? 'border-rose-200/90 bg-rose-50/95 text-rose-900'
                      : 'border-slate-200/80 bg-slate-50/90 text-slate-700'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  {geofenceState.phase === 'allowed' ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                  ) : (
                    <LocateFixed
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        geofenceState.phase === 'checking'
                          ? 'animate-pulse text-sky-600'
                          : 'text-rose-600'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <p className="leading-snug font-medium">
                    {geofenceState.phase === 'allowed'
                      ? t.createSheet.geofence.allowed(
                          geofenceState.distanceMeters,
                          MAX_PARKING_REPORT_DISTANCE_METERS
                        )
                      : geofenceState.phase === 'too_far'
                        ? t.createSheet.geofence.tooFar(
                            geofenceState.distanceMeters,
                            MAX_PARKING_REPORT_DISTANCE_METERS
                          )
                        : geofenceState.phase === 'error'
                          ? mapGeoErrorToMessage(geofenceState.code)
                          : t.createSheet.geofence.checking}
                  </p>
                </div>

                {(geofenceState.phase === 'too_far' || geofenceState.phase === 'error') && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalError(null);
                      setGeofenceRetryTick((tick) => tick + 1);
                    }}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-800 transition-all hover:bg-rose-50 active:scale-[0.97]"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    {t.createSheet.geofence.retryBtn}
                  </button>
                )}
              </div>
            </div>
          )}

          {displayedError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              {displayedError}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || isCheckingGps || isGeofenceBlocking}
            className={`w-full min-h-[48px] rounded-xl px-5 py-3 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer ${submitButtonClass}`}
          >
            {isCheckingGps
              ? t.createSheet.verifyingGpsBtn
              : isSubmitting
                ? t.createSheet.submit.submitting
                : isVenueSelected
                  ? t.createSheet.submit.venue
                  : isPrivateSelected
                    ? t.createSheet.submit.private
                    : alertSelected
                      ? t.createSheet.submit.alert
                      : isTakenSelected
                        ? t.createSheet.submit.taken
                        : status === 'always_free'
                          ? t.createSheet.submit.freeParking
                          : t.createSheet.submit.free}
          </button>
        </form>
        </div>
      </div>
    </div>
  );
};
