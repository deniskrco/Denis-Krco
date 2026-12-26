import React from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  TRAFFIC_COLORS,
  getTrafficLabel,
  type TrafficLevel,
} from '../utils/trafficLines';

interface ReportTrafficPanelProps {
  selectedLevel: TrafficLevel | null;
  locationNote: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onSelectLevel: (level: TrafficLevel) => void;
  onChangeNote: (value: string) => void;
  onClose: () => void;
}

const LEVELS: TrafficLevel[] = ['free', 'slow', 'jam'];

export const ReportTrafficPanel: React.FC<ReportTrafficPanelProps> = ({
  selectedLevel,
  locationNote,
  isSubmitting,
  errorMessage,
  onSelectLevel,
  onChangeNote,
  onClose,
}) => {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const title = isEn ? 'Report traffic' : 'Prijavi gužvu';
  const hint = isEn
    ? 'Pick a status and tap the street on the map'
    : 'Izaberi status i dodirni ulicu na mapi';
  const tapReadyHint = selectedLevel
    ? isEn
      ? `Tap the map to mark: ${getTrafficLabel(selectedLevel, 'en')}`
      : `Dodirni mapu da označiš: ${getTrafficLabel(selectedLevel, 'sr')}`
    : hint;
  const notePlaceholder = isEn
    ? 'Street / spot (optional, e.g. Post office)'
    : 'Ulica / lokacija (opciono, npr. Kod Pošte)';

  return (
    <div
      role="dialog"
      aria-label={title}
      className="pointer-events-auto w-[272px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-300 bg-[rgba(255,255,255,0.96)] p-3 text-slate-900 shadow-xl backdrop-blur-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold tracking-tight text-slate-900">
          {title}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? 'Close' : 'Zatvori'}
          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-1 text-[11px] font-medium leading-snug text-slate-600">
        {hint}
      </p>

      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
        {LEVELS.map((level) => {
          const isSelected = selectedLevel === level;
          const color = TRAFFIC_COLORS[level];
          const label = getTrafficLabel(level, lang);
          return (
            <button
              key={level}
              type="button"
              disabled={isSubmitting}
              onClick={() => onSelectLevel(level)}
              aria-pressed={isSelected}
              className="flex min-h-[38px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 py-1.5 text-[11px] font-extrabold transition-all active:scale-95 disabled:opacity-60"
              style={{
                backgroundColor: isSelected ? color : '#ffffff',
                borderColor: color,
                color: isSelected ? '#ffffff' : color,
                boxShadow: isSelected ? '0 2px 6px rgba(15,23,42,0.18)' : 'none',
              }}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor: isSelected ? '#ffffff' : color,
                }}
                aria-hidden="true"
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <input
        type="text"
        maxLength={50}
        value={locationNote}
        onChange={(e) => onChangeNote(e.target.value)}
        placeholder={notePlaceholder}
        aria-label={notePlaceholder}
        className="mt-2.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-[11.5px] font-medium text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
      />

      {selectedLevel && !errorMessage && (
        <div
          role="status"
          className="mt-2 flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-800"
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: TRAFFIC_COLORS[selectedLevel] }}
            aria-hidden="true"
          />
          <span className="truncate">
            {isSubmitting ? (isEn ? 'Saving…' : 'Čuvanje…') : tapReadyHint}
          </span>
        </div>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
};
