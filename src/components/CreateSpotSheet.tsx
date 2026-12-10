import React, { useState } from 'react';
import { Clock, Infinity as InfinityIcon, MapPin, X } from 'lucide-react';
import type { CreateSpotPayload } from '../types/parking';

interface CreateSpotSheetProps {
  coordinates: { lat: number; lng: number };
  sourceLabel: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (payload: CreateSpotPayload) => Promise<void>;
}

const QUICK_NOTES = [
  '1 space open',
  '2+ spaces open',
  'Free after 5 PM',
  'No permit required',
];

export const CreateSpotSheet: React.FC<CreateSpotSheetProps> = ({
  coordinates,
  sourceLabel,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}) => {
  const [status, setStatus] = useState<'free_now' | 'always_free'>('free_now');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      lat: coordinates.lat,
      lng: coordinates.lng,
      status,
      title: title.trim(),
      description: description.trim(),
    });
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-[1100] sm:inset-auto sm:right-6 sm:bottom-6 sm:w-[400px]">
      <div className="rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Mark Free Parking Spot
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
            aria-label="Cancel adding spot"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Parking spot type">
            <button
              type="button"
              onClick={() => setStatus('free_now')}
              className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                status === 'free_now'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-600/20'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-1.5 text-sm font-bold">
                <Clock className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Free Now
              </span>
              <span className="mt-0.5 text-[11px] text-slate-600">Auto-expires in 45 min</span>
            </button>

            <button
              type="button"
              onClick={() => setStatus('always_free')}
              className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                status === 'always_free'
                  ? 'border-blue-600 bg-blue-50 text-blue-950 ring-2 ring-blue-600/20'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-1.5 text-sm font-bold">
                <InfinityIcon className="h-4 w-4 text-blue-600" aria-hidden="true" />
                Always Free
              </span>
              <span className="mt-0.5 text-[11px] text-slate-600">Permanent free zone</span>
            </button>
          </div>

          <div>
            <label htmlFor="spot-title" className="block text-xs font-semibold text-slate-700">
              Street or spot label (optional)
            </label>
            <input
              id="spot-title"
              type="text"
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Karađorđeva curb space"
              className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="spot-description" className="block text-xs font-semibold text-slate-700">
              Short note (optional)
            </label>
            <input
              id="spot-description"
              type="text"
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Free after 5 PM, 2 spots available"
              className="mt-1 w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_NOTES.map((preset) => (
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
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition-all hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60 cursor-pointer"
          >
            {isSubmitting ? 'Publishing Spot...' : 'Publish Free Spot'}
          </button>
        </form>
      </div>
    </div>
  );
};
