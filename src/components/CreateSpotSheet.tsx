import React, { useEffect, useState } from 'react';
import {
  Ban,
  Clock,
  Construction,
  Infinity as InfinityIcon,
  MapPin,
  OctagonAlert,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  isAlertStatus,
  type CreatableSpotStatus,
  type CreateSpotPayload,
} from '../types/parking';
import { SABAC_ZONES, type ParkingZoneId } from '../utils/sabacZones';

interface CreateSpotSheetProps {
  coordinates: { lat: number; lng: number };
  initialZone: ParkingZoneId;
  sourceLabel: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: CreateSpotPayload) => Promise<void>;
}

const ZONE_OPTIONS: readonly ParkingZoneId[] = ['free', 'red', 'yellow', 'green'] as const;

const PARKING_QUICK_NOTES = [
  '1 space open',
  '2+ spaces open',
  'Free after 5 PM',
  'No permit required',
];

const ALERT_QUICK_NOTES = [
  'Privatni ulaz / kapija',
  'Ulaz u garažu',
  'Pauk zona',
  'Zatvorena traka',
];

export const CreateSpotSheet: React.FC<CreateSpotSheetProps> = ({
  coordinates,
  initialZone,
  sourceLabel,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}) => {
  const [status, setStatus] = useState<CreatableSpotStatus>('free_now');
  const [zone, setZone] = useState<ParkingZoneId>(initialZone);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    setZone(initialZone);
  }, [initialZone, coordinates.lat, coordinates.lng]);

  const alertSelected = isAlertStatus(status);
  const quickNotes = alertSelected ? ALERT_QUICK_NOTES : PARKING_QUICK_NOTES;
  const activeZoneConfig = SABAC_ZONES[zone];

  const submitButtonClass =
    status === 'do_not_park'
      ? 'bg-red-600 hover:bg-red-700'
      : status === 'no_parking'
        ? 'bg-orange-500 hover:bg-orange-600'
        : status === 'roadworks'
          ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
          : status === 'police'
            ? 'bg-indigo-600 hover:bg-indigo-700'
            : status === 'always_free'
              ? 'bg-blue-600 hover:bg-blue-700'
              : 'bg-emerald-600 hover:bg-emerald-700';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      lat: coordinates.lat,
      lng: coordinates.lng,
      status,
      zone: alertSelected ? 'free' : zone,
      title: title.trim(),
      description: description.trim(),
    });
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-[1100] sm:inset-auto sm:right-6 sm:bottom-6 sm:w-[420px]">
      <div className="max-h-[86dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              {alertSelected ? 'Prijavi zabranu ili upozorenje' : 'Mark Free Parking Spot'}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span>{sourceLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {coordinates.lat.toFixed(5)}, {coordinates.lng.toFixed(5)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel adding pin"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Group 1: Parking */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Parking
            </p>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Parking options">
              <button
                type="button"
                role="radio"
                aria-checked={status === 'free_now'}
                onClick={() => setStatus('free_now')}
                className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                  status === 'free_now'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  <Clock className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  Free Now
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">Auto-expires in 45 min</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={status === 'always_free'}
                onClick={() => setStatus('always_free')}
                className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                  status === 'always_free'
                    ? 'border-blue-600 bg-blue-50 text-blue-950 ring-2 ring-blue-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  <InfinityIcon className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
                  Always Free
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">Permanent free zone</span>
              </button>
            </div>
          </div>

          {/* Šabac Parking Zone Selector (auto-detected, manual override) */}
          {!alertSelected && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">Zona naplate (Šabac)</span>
                <span className="text-[11px] text-slate-500">
                  {zone === initialZone ? 'Auto-detektovano' : 'Ručno izabrano'}
                </span>
              </div>

              <div
                className="mt-2 grid grid-cols-4 gap-1.5"
                role="radiogroup"
                aria-label="Zona naplate u Šapcu"
              >
                {ZONE_OPTIONS.map((zId) => {
                  const cfg = SABAC_ZONES[zId];
                  const isSelected = zone === zId;
                  return (
                    <button
                      key={zId}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setZone(zId)}
                      className={`min-h-[34px] rounded-full border px-2 py-1 text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? `${cfg.badgeClass} ring-2 ring-slate-900/15 shadow-xs`
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                      }`}
                    >
                      {cfg.shortLabel}
                    </button>
                  );
                })}
              </div>

              <p className="mt-2 text-[11px] text-slate-600">
                {activeZoneConfig.maxDurationNote}
                {activeZoneConfig.smsNumber ? ` · SMS ${activeZoneConfig.smsNumber}` : ''}
              </p>
            </div>
          )}

          {/* Group 2: Zabrane i upozorenja */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Zabrane i upozorenja
            </p>
            <div
              className="grid grid-cols-2 gap-2"
              role="radiogroup"
              aria-label="Zabrane i upozorenja"
            >
              <button
                type="button"
                role="radio"
                aria-checked={status === 'do_not_park'}
                onClick={() => setStatus('do_not_park')}
                className={`flex min-h-[58px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                  status === 'do_not_park'
                    ? 'border-red-600 bg-red-50 text-red-950 ring-2 ring-red-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold leading-snug">
                  <OctagonAlert className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
                  <span>Ne parkiraj / Privatni ulaz</span>
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">Stalno · Kapija / ulaz</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={status === 'no_parking'}
                onClick={() => setStatus('no_parking')}
                className={`flex min-h-[58px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                  status === 'no_parking'
                    ? 'border-orange-500 bg-orange-50 text-orange-950 ring-2 ring-orange-500/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold leading-snug">
                  <Ban className="h-4 w-4 text-orange-500 shrink-0" aria-hidden="true" />
                  <span>Zabranjeno parkiranje</span>
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">Stalno</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={status === 'roadworks'}
                onClick={() => setStatus('roadworks')}
                className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                  status === 'roadworks'
                    ? 'border-amber-500 bg-amber-50 text-amber-950 ring-2 ring-amber-500/25'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  <Construction className="h-4 w-4 text-amber-500 shrink-0" aria-hidden="true" />
                  <span>Radovi</span>
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">Ističe za 24h</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={status === 'police'}
                onClick={() => setStatus('police')}
                className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                  status === 'police'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-950 ring-2 ring-indigo-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  <ShieldAlert className="h-4 w-4 text-indigo-600 shrink-0" aria-hidden="true" />
                  <span>Policija</span>
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">Ističe za 60 min</span>
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="spot-title" className="block text-xs font-semibold text-slate-700">
              {alertSelected ? 'Lokacija / ulica (opcionalno)' : 'Street or spot label (optional)'}
            </label>
            <input
              id="spot-title"
              type="text"
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                alertSelected ? 'npr. Ulaz kod broja 14, Karađorđeva' : 'e.g., Karađorđeva curb space'
              }
              className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="spot-description" className="block text-xs font-semibold text-slate-700">
              {alertSelected ? 'Napomena / opis (opcionalno)' : 'Short note (optional)'}
            </label>
            <input
              id="spot-description"
              type="text"
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                alertSelected
                  ? 'npr. Privatni prilaz, blokira se ulaz u dvorište'
                  : 'e.g., Free after 5 PM, 2 spots available'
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

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className={`w-full min-h-[48px] rounded-xl px-5 py-3 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer ${submitButtonClass}`}
          >
            {isSubmitting
              ? 'Publishing...'
              : alertSelected
                ? 'Publish Warning / Restriction'
                : 'Publish Free Spot'}
          </button>
        </form>
      </div>
    </div>
  );
};
