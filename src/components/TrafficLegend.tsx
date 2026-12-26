import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { ParkingSpot } from '../types/parking';
import {
  GOOGLE_MAPS_LIVE_TRAFFIC_URL,
  TRAFFIC_COLORS,
  getTrafficLevelFromSpot,
  type ActiveTrafficSegment,
  type TrafficLevel,
} from '../utils/trafficLines';

interface TrafficLegendProps {
  segments: ActiveTrafficSegment[];
  trafficSpots: ParkingSpot[];
}

interface TrafficItem {
  level: TrafficLevel;
  color: string;
  labelSr: string;
  labelEn: string;
}

const TRAFFIC_ITEMS: TrafficItem[] = [
  {
    level: 'free',
    color: TRAFFIC_COLORS.free,
    labelSr: 'Slobodno',
    labelEn: 'Free',
  },
  {
    level: 'slow',
    color: TRAFFIC_COLORS.slow,
    labelSr: 'Usporeno',
    labelEn: 'Slow',
  },
  {
    level: 'jam',
    color: TRAFFIC_COLORS.jam,
    labelSr: 'Zastoj',
    labelEn: 'Standstill',
  },
];

export const TrafficLegend: React.FC<TrafficLegendProps> = ({
  segments,
  trafficSpots,
}) => {
  const { lang } = useLanguage();
  const [isOpen, setIsOpen] = useState(true);

  const isEn = lang === 'en';
  const hasActiveEntries = segments.length > 0 || trafficSpots.length > 0;
  const gmapsLabel = isEn
    ? 'Open live traffic (Google Maps)'
    : 'Otvori gužve uživo (Google Maps)';

  // Hide the colored line legend when there are no active user reports,
  // keeping only the compact external Google Maps live traffic link pill.
  if (!hasActiveEntries) {
    return (
      <a
        href={GOOGLE_MAPS_LIVE_TRAFFIC_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-slate-300/90 bg-[rgba(255,255,255,0.92)] px-2.5 py-1 text-[10.5px] font-bold text-slate-800 shadow-sm backdrop-blur-xs transition-colors hover:bg-white hover:text-sky-700"
      >
        <ExternalLink className="h-3 w-3 shrink-0 text-sky-600" aria-hidden="true" />
        <span className="whitespace-nowrap">{gmapsLabel}</span>
      </a>
    );
  }

  const counts: Record<TrafficLevel, number> = {
    free: 0,
    slow: 0,
    jam: 0,
  };
  for (const seg of segments) {
    counts[seg.level] += 1;
  }
  // Ensure explicit traffic dots placed off main corridors are also represented in the legend
  for (const spot of trafficSpots) {
    const level = getTrafficLevelFromSpot(spot);
    if (level && counts[level] === 0) {
      counts[level] = 1;
    }
  }
  const totalBadge = Math.max(segments.length, trafficSpots.length);

  const title = isEn ? 'Road traffic' : 'Gužva na putevima';
  const subtitle = isEn ? 'Based on user reports' : 'Prema prijavama korisnika';
  const toggleAria = isOpen
    ? isEn
      ? 'Hide traffic legend'
      : 'Sakrij legendu gužve'
    : isEn
      ? 'Show traffic legend'
      : 'Prikaži legendu gužve';

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-expanded={false}
        aria-label={toggleAria}
        className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-300/90 bg-[rgba(255,255,255,0.92)] px-2.5 py-1 text-[11px] font-bold text-slate-800 shadow-sm backdrop-blur-xs transition-colors hover:bg-white"
      >
        <span className="inline-flex items-center gap-0.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-[#16a34a]" />
          <span className="h-2 w-2 rounded-full bg-[#f97316]" />
          <span className="h-2 w-2 rounded-full bg-[#dc2626]" />
        </span>
        <span>
          {isEn ? 'Traffic' : 'Gužva'} ({totalBadge})
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div
      role="region"
      aria-label={title}
      className="pointer-events-auto w-fit max-w-[calc(100vw-24px)] rounded-xl border border-slate-300/90 bg-[rgba(255,255,255,0.92)] px-2.5 py-1.5 text-slate-800 shadow-sm backdrop-blur-xs sm:px-3 sm:py-2"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-[10px] font-bold tracking-wide text-slate-700 uppercase">
            {title}
          </span>
          <span className="block text-[9.5px] font-medium text-slate-500">
            {subtitle}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-expanded={true}
          aria-label={toggleAria}
          className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900"
        >
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <ul className="mt-1.5 space-y-0.5 sm:space-y-1">
        {TRAFFIC_ITEMS.map((item) => {
          const count = counts[item.level];
          return (
            <li
              key={item.level}
              className={`flex items-center justify-between gap-2.5 text-[10.5px] font-semibold leading-tight sm:text-[11px] ${
                count > 0 ? 'text-slate-900' : 'text-slate-400'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-flex shrink-0 items-center" aria-hidden="true">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: item.color, opacity: count > 0 ? 1 : 0.45 }}
                  />
                  <span
                    className="-ml-0.5 h-[3px] w-3 rounded-r-full"
                    style={{ backgroundColor: item.color, opacity: count > 0 ? 1 : 0.45 }}
                  />
                </span>
                <span className="whitespace-nowrap">{isEn ? item.labelEn : item.labelSr}</span>
              </span>
              {count > 0 && (
                <span className="font-mono text-[10px] font-bold tabular-nums text-slate-600">
                  {count}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-1.5 border-t border-slate-200/90 pt-1.5">
        <a
          href={GOOGLE_MAPS_LIVE_TRAFFIC_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-slate-900/5 px-2 py-1 text-[10px] font-bold text-sky-700 transition-colors hover:bg-sky-50 hover:text-sky-800 whitespace-nowrap"
        >
          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{gmapsLabel}</span>
        </a>
      </div>
    </div>
  );
};
