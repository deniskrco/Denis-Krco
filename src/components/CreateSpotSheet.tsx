import React, { useState } from 'react';
import {
  Ban,
  Clock,
  Construction,
  Home,
  Infinity as InfinityIcon,
  KeyRound,
  MapPin,
  MessageSquare,
  Minus,
  OctagonAlert,
  Plus,
  ShieldAlert,
  Store,
  Tag,
  X,
} from 'lucide-react';
import {
  isAlertStatus,
  type CreateSpotPayload,
  type SpotStatus,
} from '../types/parking';
import type { VoiceParseResult } from '../utils/parseVoiceStatus';
import { VoiceReportButton } from './VoiceReportButton';

interface CreateSpotSheetProps {
  coordinates: { lat: number; lng: number };
  sourceLabel: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: CreateSpotPayload) => Promise<void>;
}

const PARKING_QUICK_NOTES = [
  '1 space open',
  '2+ spaces open',
  'Free after 5 PM',
  'No permit required',
];

const VENUE_QUICK_NOTES = [
  'Besplatno za goste',
  'Ulaz iz dvorišta',
  'Parking iza lokala',
  'Rampa otvorena',
];

const PRIVATE_QUICK_NOTES = [
  'Slobodno radnim danima 8–16h',
  'Dvorište iza kapije',
  'Slobodno popodne i vikendom',
  'Mesto ispred privatne kuće',
];

const ALERT_QUICK_NOTES = [
  'Privatni ulaz / kapija',
  'Ulaz u garažu',
  'Pauk zona',
  'Zatvorena traka',
];

const CAPACITY_PRESETS = [5, 10, 20, 40] as const;

export const CreateSpotSheet: React.FC<CreateSpotSheetProps> = ({
  coordinates,
  sourceLabel,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}) => {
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
  const [localError, setLocalError] = useState<string | null>(null);

  const alertSelected = isAlertStatus(status);
  const isTakenSelected = status === 'taken';
  const isVenueSelected = status === 'venue_parking';
  const isPrivateSelected = status === 'private_parking';
  const quickNotes = alertSelected
    ? ALERT_QUICK_NOTES
    : isVenueSelected
      ? VENUE_QUICK_NOTES
      : isPrivateSelected
        ? PRIVATE_QUICK_NOTES
        : PARKING_QUICK_NOTES;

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (isVenueSelected) {
      const trimmedVenue = venueName.trim();
      if (!trimmedVenue) {
        setLocalError('Unesite naziv lokala (npr. restoran, kafić ili firma).');
        return;
      }

      const trimmedPin = venuePin.trim();
      if (trimmedPin.length > 0 && !/^\d{4}$/.test(trimmedPin)) {
        setLocalError('PIN za lokal mora imati tačno 4 cifre (npr. 1234).');
        return;
      }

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
        setLocalError('Unesite kratak opis privatnog mesta (npr. vreme i prilaz).');
        return;
      }

      const trimmedPin = venuePin.trim();
      if (!/^\d{4}$/.test(trimmedPin)) {
        setLocalError('Unesite 4-cifreni PIN za vlasnika (npr. 1234).');
        return;
      }

      await onSubmit({
        lat: coordinates.lat,
        lng: coordinates.lng,
        status: 'private_parking',
        title: title.trim() || 'Privatno mesto',
        description: trimmedAccessNote,
        access_note: trimmedAccessNote,
        venue_pin: trimmedPin,
        is_private_host: true,
      });
      return;
    }

    await onSubmit({
      lat: coordinates.lat,
      lng: coordinates.lng,
      status,
      title: title.trim(),
      description: description.trim(),
    });
  };

  const displayedError = localError || errorMessage;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[1100] sm:inset-auto sm:right-6 sm:bottom-6 sm:w-[430px]">
      <div className="max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              {alertSelected
                ? 'Prijavi zabranu ili upozorenje'
                : isVenueSelected
                  ? 'Dodaj parking lokala'
                  : isPrivateSelected
                    ? 'Ponudi privatno mesto'
                    : isTakenSelected
                      ? 'Prijavi zauzeto mesto'
                      : 'Mark Free Parking Spot'}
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
          <VoiceReportButton onVoiceParsed={handleVoiceParsed} />

          {isTakenSelected && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-800">
              <span className="font-semibold">Glasom izabran status: Zauzeto</span>
              <button
                type="button"
                onClick={() => setStatus('free_now')}
                className="font-semibold text-emerald-700 hover:underline cursor-pointer"
              >
                Vrati na slobodno
              </button>
            </div>
          )}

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
                  Free Now
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">Auto-expires in 45 min</span>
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
                  Always Free
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">Stalno slobodno mesto</span>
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
                    Parking lokala (restoran, kafić, firma)
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-600">
                    Podesite ukupan kapacitet i koliko mesta je trenutno slobodno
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
                    Privatno mesto (dvorište / prilaz)
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-600">
                    Anonimne poruke na sajtu uz 4-cifreni PIN · bez broja telefona
                  </span>
                </div>
                <span className="shrink-0 rounded-lg bg-violet-100 px-2 py-1 text-[11px] font-bold text-violet-800">
                  Chat
                </span>
              </button>
            </div>
          </div>

          {/* Private Parking Host fields */}
          {isPrivateSelected && (
            <div className="space-y-3.5 rounded-2xl border border-violet-200 bg-violet-50/50 p-3.5">
              <div className="flex items-start gap-2 rounded-xl border border-violet-200/80 bg-white px-3 py-2 text-[11px] text-violet-950">
                <MessageSquare className="h-3.5 w-3.5 text-violet-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Vozači vam pišu direktno na sajtu. Telefon, Viber i WhatsApp nisu potrebni.
                </span>
              </div>

              <div>
                <label
                  htmlFor="private-title"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Naziv ili ulica (opcionalno)
                </label>
                <input
                  id="private-title"
                  type="text"
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="npr. Dvorište · Karađorđeva 18"
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-700 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="private-access-note"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Kratak opis parkinga <span className="text-rose-600">*</span>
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
                  placeholder="npr. Slobodno radnim danima 8–16h, dvorište iza kapije"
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
                  PIN za vlasnika (4 cifre) <span className="text-rose-600">*</span>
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
                  placeholder="npr. 1234"
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-violet-200 bg-white px-3.5 py-2 font-mono text-sm tracking-widest text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:border-violet-700 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Samo vi pomoću ovog PIN-a čitate poruke, odgovarate i brišete objavu
                </p>
              </div>
            </div>
          )}

          {/* Venue-specific fields */}
          {isVenueSelected ? (
            <div className="space-y-3.5 rounded-2xl border border-teal-200 bg-teal-50/50 p-3.5">
              <div>
                <label htmlFor="venue-name" className="block text-xs font-semibold text-slate-800">
                  Naziv lokala <span className="text-rose-600">*</span>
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
                  placeholder="npr. Restoran Mali Hlad / Kafić Centar"
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="venue-capacity"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    Ukupno mesta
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
                    Trenutno slobodno
                  </label>
                  <div className="mt-1 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAvailableChange(availableSpots - 1)}
                      disabled={availableSpots <= 0}
                      aria-label="Smanji broj slobodnih mesta"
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
                      aria-label="Povećaj broj slobodnih mesta"
                      className="flex h-[42px] w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
                  <span>Brzo podešavanje kapaciteta:</span>
                  <span
                    className={`font-mono font-bold ${
                      availableSpots === 0 ? 'text-rose-700' : 'text-teal-800'
                    }`}
                  >
                    {availableSpots === 0 ? 'Popunjeno (0)' : `${availableSpots}/${capacity} slobodno`}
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
                      {preset} mesta
                    </button>
                  ))}
                </div>

                <input
                  type="range"
                  min={0}
                  max={capacity}
                  value={availableSpots}
                  onChange={(e) => handleAvailableChange(Number(e.target.value))}
                  aria-label="Trenutno slobodnih mesta"
                  className="mt-2.5 w-full accent-teal-600 cursor-pointer"
                />
              </div>

              <div>
                <label
                  htmlFor="venue-access-note"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Napomena za prilaz (opcionalno)
                </label>
                <input
                  id="venue-access-note"
                  type="text"
                  maxLength={240}
                  value={accessNote}
                  onChange={(e) => setAccessNote(e.target.value)}
                  placeholder="npr. Ulaz iz dvorišta, besplatno za goste"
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
                    PIN za lokal (4 cifre)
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
                    placeholder="npr. 1234"
                    className="mt-1 w-full min-h-[42px] rounded-xl border border-teal-200 bg-white px-3.5 py-2 font-mono text-sm tracking-widest text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Štiti izmene broja mesta i ponude
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="venue-daily-offer"
                    className="flex items-center gap-1 text-xs font-semibold text-slate-800"
                  >
                    <Tag className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                    Dnevna ponuda / pogodnost
                  </label>
                  <input
                    id="venue-daily-offer"
                    type="text"
                    maxLength={140}
                    value={dailyOffer}
                    onChange={(e) => setDailyOffer(e.target.value)}
                    placeholder="npr. Besplatna kafa uz ručak"
                    className="mt-1 w-full min-h-[42px] rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Opcionalno · Prikazuje se vozačima
                  </p>
                </div>
              </div>
            </div>
          ) : null}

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
                  <span>Ne parkiraj / Privatni ulaz</span>
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">Stalno · Kapija / ulaz</span>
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
                  <span>Zabranjeno parkiranje</span>
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">Stalno</span>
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
                  <span>Radovi</span>
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">Ističe za 24h</span>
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
                  <ShieldAlert className="h-4 w-4 text-indigo-600 shrink-0" aria-hidden="true" />
                  <span>Policija</span>
                </span>
                <span className="mt-0.5 text-[11px] text-slate-600">Ističe za 60 min</span>
              </button>
            </div>
          </div>

          {/* Standard spot / alert fields when not venue_parking and not private_parking */}
          {!isVenueSelected && !isPrivateSelected && (
            <>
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
                    alertSelected
                      ? 'npr. Ulaz kod broja 14, Karađorđeva'
                      : 'e.g., Karađorđeva curb space'
                  }
                  className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="spot-description"
                  className="block text-xs font-semibold text-slate-700"
                >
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
            </>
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
            disabled={isSubmitting}
            className={`w-full min-h-[48px] rounded-xl px-5 py-3 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer ${submitButtonClass}`}
          >
            {isSubmitting
              ? 'Publishing...'
              : isVenueSelected
                ? 'Objavi parking lokala'
                : isPrivateSelected
                  ? 'Objavi privatno mesto'
                  : alertSelected
                    ? 'Publish Warning / Restriction'
                    : isTakenSelected
                      ? 'Publish Taken Status'
                      : 'Publish Free Spot'}
          </button>
        </form>
      </div>
    </div>
  );
};
