import React from 'react';
import { Bus, Car, CarTaxiFront, Layers, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface MapLayerLegendProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  showParkingLayer: boolean;
  showBusLayer: boolean;
  showTaxiLayer: boolean;
  isBusTrackingDisabled: boolean;
  parkingCount: number;
  busCount: number;
  taxiCount: number;
  onToggleParking: () => void;
  onToggleBus: () => void;
  onToggleTaxi: () => void;
}

export const MapLayerLegend: React.FC<MapLayerLegendProps> = ({
  isOpen,
  onToggleOpen,
  showParkingLayer,
  showBusLayer,
  showTaxiLayer,
  isBusTrackingDisabled,
  parkingCount,
  busCount,
  taxiCount,
  onToggleParking,
  onToggleBus,
  onToggleTaxi,
}) => {
  const { t } = useLanguage();
  const l = t.map.layerLegend;

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        aria-label={l.ariaLabel}
        className="pointer-events-auto inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/92 px-3 text-xs font-extrabold text-slate-800 shadow-lg backdrop-blur-md transition-all duration-200 hover:bg-white active:scale-[0.97]"
      >
        <Layers className="h-4 w-4 text-slate-700" aria-hidden="true" />
        <span className="hidden sm:inline">{l.openBtn}</span>
        <span className="font-mono text-[11px] tabular-nums text-slate-600">
          {parkingCount + (isBusTrackingDisabled ? 0 : busCount) + taxiCount}
        </span>
      </button>
    );
  }

  return (
    <div
      role="region"
      aria-label={l.ariaLabel}
      className="pointer-events-auto flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/92 p-1 shadow-lg backdrop-blur-md"
    >
      <button
        type="button"
        onClick={onToggleParking}
        aria-pressed={showParkingLayer}
        aria-label={l.toggleAria(l.parkingLabel, showParkingLayer)}
        title={l.parkingLabel}
        className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border px-2 text-[11px] font-extrabold transition-all duration-200 active:scale-[0.96] sm:px-2.5 ${
          showParkingLayer
            ? 'border-emerald-300/90 bg-emerald-50/95 text-emerald-900 shadow-2xs'
            : 'border-transparent bg-slate-100/80 text-slate-400 opacity-75 hover:text-slate-600'
        }`}
      >
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${
            showParkingLayer ? 'bg-emerald-500' : 'bg-slate-300'
          }`}
          aria-hidden="true"
        />
        <Car className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">{l.parkingLabel}</span>
        <span className="font-mono text-[11px] tabular-nums">{parkingCount}</span>
      </button>

      {!isBusTrackingDisabled && (
        <button
          type="button"
          onClick={onToggleBus}
          aria-pressed={showBusLayer}
          aria-label={l.toggleAria(l.busesLabel, showBusLayer)}
          title={l.busesLabel}
          className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border px-2 text-[11px] font-extrabold transition-all duration-200 active:scale-[0.96] sm:px-2.5 ${
            showBusLayer
              ? 'border-sky-300/90 bg-sky-50/95 text-sky-900 shadow-2xs'
              : 'border-transparent bg-slate-100/80 text-slate-400 opacity-75 hover:text-slate-600'
          }`}
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              showBusLayer ? 'bg-sky-500' : 'bg-slate-300'
            }`}
            aria-hidden="true"
          />
          <Bus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">{l.busesLabel}</span>
          <span className="font-mono text-[11px] tabular-nums">{busCount}</span>
        </button>
      )}

      <button
        type="button"
        onClick={onToggleTaxi}
        aria-pressed={showTaxiLayer}
        aria-label={l.toggleAria(l.taxisLabel, showTaxiLayer)}
        title={l.taxisLabel}
        className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border px-2 text-[11px] font-extrabold transition-all duration-200 active:scale-[0.96] sm:px-2.5 ${
          showTaxiLayer
            ? 'border-amber-400/90 bg-amber-50/95 text-slate-900 shadow-2xs'
            : 'border-transparent bg-slate-100/80 text-slate-400 opacity-75 hover:text-slate-600'
        }`}
      >
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${
            showTaxiLayer ? 'bg-amber-500' : 'bg-slate-300'
          }`}
          aria-hidden="true"
        />
        <CarTaxiFront className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">{l.taxisLabel}</span>
        <span className="font-mono text-[11px] tabular-nums">{taxiCount}</span>
      </button>

      <button
        type="button"
        onClick={onToggleOpen}
        aria-label={l.closeAria}
        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};
