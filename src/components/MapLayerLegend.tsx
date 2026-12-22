import React from 'react';
import { Bus, Car, CarTaxiFront, Layers, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { PoliceIcon } from './PoliceIcon';

interface MapLayerLegendProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  showParkingLayer: boolean;
  showBusLayer: boolean;
  showTaxiLayer: boolean;
  showPoliceLayer: boolean;
  isBusTrackingDisabled: boolean;
  parkingCount: number;
  busCount: number;
  taxiCount: number;
  policeCount: number;
  onToggleParking: () => void;
  onToggleBus: () => void;
  onToggleTaxi: () => void;
  onTogglePolice: () => void;
}

export const MapLayerLegend: React.FC<MapLayerLegendProps> = ({
  isOpen,
  onToggleOpen,
  showParkingLayer,
  showBusLayer,
  showTaxiLayer,
  showPoliceLayer,
  isBusTrackingDisabled,
  parkingCount,
  busCount,
  taxiCount,
  policeCount,
  onToggleParking,
  onToggleBus,
  onToggleTaxi,
  onTogglePolice,
}) => {
  const { t } = useLanguage();
  const l = t.map.layerLegend;

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        aria-label={l.ariaLabel}
        className="pointer-events-auto inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/92 px-2.5 text-xs font-extrabold text-slate-800 shadow-lg backdrop-blur-md transition-all duration-200 hover:bg-white active:scale-[0.97]"
      >
        <Layers className="h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
        <span className="hidden sm:inline">{l.openBtn}</span>
        <span className="font-mono text-[11px] tabular-nums text-slate-600">
          {parkingCount + (isBusTrackingDisabled ? 0 : busCount) + taxiCount + policeCount}
        </span>
      </button>
    );
  }

  return (
    <div
      role="region"
      aria-label={l.ariaLabel}
      className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-slate-200/80 bg-white/92 p-1 shadow-lg backdrop-blur-md sm:gap-1"
    >
      <button
        type="button"
        onClick={onToggleParking}
        aria-pressed={showParkingLayer}
        aria-label={l.toggleAria(l.parkingLabel, showParkingLayer)}
        title={l.parkingLabel}
        className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border px-1.5 text-[10px] font-extrabold transition-all duration-200 active:scale-[0.96] sm:h-8 sm:px-2.5 sm:text-[11px] ${
          showParkingLayer
            ? 'border-emerald-300/90 bg-emerald-50/95 text-emerald-900 shadow-2xs'
            : 'border-transparent bg-slate-100/80 text-slate-400 opacity-75 hover:text-slate-600'
        }`}
      >
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full sm:h-2 sm:w-2 ${
            showParkingLayer ? 'bg-emerald-500' : 'bg-slate-300'
          }`}
          aria-hidden="true"
        />
        <Car className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">{l.parkingLabel}</span>
        <span className="font-mono text-[10px] tabular-nums sm:text-[11px]">{parkingCount}</span>
      </button>

      {!isBusTrackingDisabled && (
        <button
          type="button"
          onClick={onToggleBus}
          aria-pressed={showBusLayer}
          aria-label={l.toggleAria(l.busesLabel, showBusLayer)}
          title={l.busesLabel}
          className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border px-1.5 text-[10px] font-extrabold transition-all duration-200 active:scale-[0.96] sm:h-8 sm:px-2.5 sm:text-[11px] ${
            showBusLayer
              ? 'border-sky-300/90 bg-sky-50/95 text-sky-900 shadow-2xs'
              : 'border-transparent bg-slate-100/80 text-slate-400 opacity-75 hover:text-slate-600'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full sm:h-2 sm:w-2 ${
              showBusLayer ? 'bg-sky-500' : 'bg-slate-300'
            }`}
            aria-hidden="true"
          />
          <Bus className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{l.busesLabel}</span>
          <span className="font-mono text-[10px] tabular-nums sm:text-[11px]">{busCount}</span>
        </button>
      )}

      <button
        type="button"
        onClick={onToggleTaxi}
        aria-pressed={showTaxiLayer}
        aria-label={l.toggleAria(l.taxisLabel, showTaxiLayer)}
        title={l.taxisLabel}
        className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border px-1.5 text-[10px] font-extrabold transition-all duration-200 active:scale-[0.96] sm:h-8 sm:px-2.5 sm:text-[11px] ${
          showTaxiLayer
            ? 'border-amber-400/90 bg-amber-50/95 text-slate-900 shadow-2xs'
            : 'border-transparent bg-slate-100/80 text-slate-400 opacity-75 hover:text-slate-600'
        }`}
      >
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full sm:h-2 sm:w-2 ${
            showTaxiLayer ? 'bg-amber-500' : 'bg-slate-300'
          }`}
          aria-hidden="true"
        />
        <CarTaxiFront className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">{l.taxisLabel}</span>
        <span className="font-mono text-[10px] tabular-nums sm:text-[11px]">{taxiCount}</span>
      </button>

      <button
        type="button"
        onClick={onTogglePolice}
        aria-pressed={showPoliceLayer}
        aria-label={l.toggleAria(l.policeLabel, showPoliceLayer)}
        title={l.policeLabel}
        className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border px-1.5 text-[10px] font-extrabold transition-all duration-200 active:scale-[0.96] sm:h-8 sm:px-2.5 sm:text-[11px] ${
          showPoliceLayer
            ? 'border-slate-900/25 bg-slate-900 text-white shadow-2xs'
            : 'border-transparent bg-slate-100/80 text-slate-400 opacity-75 hover:text-slate-600'
        }`}
      >
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full sm:h-2 sm:w-2 ${
            showPoliceLayer
              ? 'bg-[linear-gradient(90deg,#ef4444_50%,#2563eb_50%)]'
              : 'bg-slate-300'
          }`}
          aria-hidden="true"
        />
        <PoliceIcon className="h-3 w-3.5 shrink-0 sm:h-3.5 sm:w-4" />
        <span className="hidden sm:inline">{l.policeLabel}</span>
        <span className="font-mono text-[10px] tabular-nums sm:text-[11px]">{policeCount}</span>
      </button>

      <button
        type="button"
        onClick={onToggleOpen}
        aria-label={l.closeAria}
        className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:h-7 sm:w-7"
      >
        <X className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};
