import React from 'react';
import { Accessibility, Bus, Car, CarTaxiFront, Layers, MessageSquare, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { PoliceIcon } from './PoliceIcon';

interface MapLayerLegendProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  showParkingLayer: boolean;
  showBusLayer: boolean;
  showTaxiLayer: boolean;
  showPoliceLayer: boolean;
  showOsiLayer: boolean;
  showZonesLayer: boolean;
  isBusTrackingDisabled: boolean;
  parkingCount: number;
  busCount: number;
  taxiCount: number;
  policeCount: number;
  osiCount: number;
  osiTotalSpaces: number;
  zonesCount: number;
  onToggleParking: () => void;
  onToggleBus: () => void;
  onToggleTaxi: () => void;
  onTogglePolice: () => void;
  onToggleOsi: () => void;
  onOpenZones: () => void;
}

export const MapLayerLegend: React.FC<MapLayerLegendProps> = ({
  isOpen,
  onToggleOpen,
  showParkingLayer,
  showBusLayer,
  showTaxiLayer,
  showPoliceLayer,
  showOsiLayer,
  showZonesLayer,
  isBusTrackingDisabled,
  parkingCount,
  busCount,
  taxiCount,
  policeCount,
  osiCount,
  osiTotalSpaces,
  zonesCount,
  onToggleParking,
  onToggleBus,
  onToggleTaxi,
  onTogglePolice,
  onToggleOsi,
  onOpenZones,
}) => {
  const { lang, t } = useLanguage();
  const l = t.map.layerLegend;
  const osiLabel = 'OSI';
  const osiTitle =
    lang === 'en'
      ? `Accessible parking (${osiCount} locations · ${osiTotalSpaces} spaces)`
      : `OSI parking (${osiCount} lokacije · ${osiTotalSpaces} mesta)`;
  const zonesLabel = lang === 'en' ? 'Zones / SMS' : 'Zone / SMS';
  const zonesTitle =
    lang === 'en'
      ? `Parking zones & SMS (${zonesCount} streets)`
      : `Parking zone i SMS (${zonesCount} ulica)`;

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        aria-label={l.ariaLabel}
        className="pointer-events-auto inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white/95 px-2.5 text-xs font-bold text-slate-900 shadow-md transition-colors hover:bg-slate-50"
      >
        <Layers className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
        <span className="hidden sm:inline">{l.openBtn}</span>
        <span className="font-mono text-[11px] tabular-nums text-slate-600">
          {parkingCount +
            (isBusTrackingDisabled ? 0 : busCount) +
            taxiCount +
            policeCount +
            osiCount}
        </span>
      </button>
    );
  }

  return (
    <div
      role="region"
      aria-label={l.ariaLabel}
      className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-slate-300 bg-white/95 p-1 shadow-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-1.5"
    >
      <button
        type="button"
        onClick={onToggleParking}
        aria-pressed={showParkingLayer}
        aria-label={l.toggleAria(l.parkingLabel, showParkingLayer)}
        title={l.parkingLabel}
        className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-1.5 text-[10px] font-bold whitespace-nowrap transition-colors sm:h-8 sm:px-2.5 sm:text-[11px] ${
          showParkingLayer
            ? 'border-green-600 bg-green-600 text-white'
            : 'border-transparent bg-slate-100 text-slate-500 hover:text-slate-800'
        }`}
      >
        <Car className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
        <span className="hidden min-w-0 truncate sm:inline">{l.parkingLabel}</span>
        <span className="font-mono text-[10px] tabular-nums sm:text-[11px]">{parkingCount}</span>
      </button>

      <button
        type="button"
        onClick={onToggleOsi}
        aria-pressed={showOsiLayer}
        aria-label={l.toggleAria(osiTitle, showOsiLayer)}
        title={osiTitle}
        className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-1.5 text-[10px] font-bold whitespace-nowrap transition-colors sm:h-8 sm:px-2.5 sm:text-[11px] ${
          showOsiLayer
            ? 'border-blue-600 bg-blue-600 text-white'
            : 'border-transparent bg-slate-100 text-slate-500 hover:text-slate-800'
        }`}
      >
        <Accessibility className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
        <span className="hidden min-w-0 truncate sm:inline">{osiLabel}</span>
        <span className="font-mono text-[10px] tabular-nums sm:text-[11px]">{osiCount}</span>
      </button>

      <button
        type="button"
        onClick={onOpenZones}
        aria-label={zonesTitle}
        title={zonesTitle}
        className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2 text-[10px] font-bold whitespace-nowrap transition-colors sm:h-8 sm:px-2.5 sm:text-[11px] ${
          showZonesLayer
            ? 'border-red-600 bg-red-600 text-white'
            : 'border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200'
        }`}
      >
        <MessageSquare className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
        <span className="min-w-0 truncate">{zonesLabel}</span>
      </button>

      {!isBusTrackingDisabled && (
        <button
          type="button"
          onClick={onToggleBus}
          aria-pressed={showBusLayer}
          aria-label={l.toggleAria(l.busesLabel, showBusLayer)}
          title={l.busesLabel}
          className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-1.5 text-[10px] font-bold whitespace-nowrap transition-colors sm:h-8 sm:px-2.5 sm:text-[11px] ${
            showBusLayer
              ? 'border-sky-600 bg-sky-600 text-white'
              : 'border-transparent bg-slate-100 text-slate-500 hover:text-slate-800'
          }`}
        >
          <Bus className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          <span className="hidden min-w-0 truncate sm:inline">{l.busesLabel}</span>
          <span className="font-mono text-[10px] tabular-nums sm:text-[11px]">{busCount}</span>
        </button>
      )}

      <button
        type="button"
        onClick={onToggleTaxi}
        aria-pressed={showTaxiLayer}
        aria-label={l.toggleAria(l.taxisLabel, showTaxiLayer)}
        title={l.taxisLabel}
        className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-1.5 text-[10px] font-bold whitespace-nowrap transition-colors sm:h-8 sm:px-2.5 sm:text-[11px] ${
          showTaxiLayer
            ? 'border-slate-900 bg-yellow-400 text-slate-950'
            : 'border-transparent bg-slate-100 text-slate-500 hover:text-slate-800'
        }`}
      >
        <CarTaxiFront className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
        <span className="hidden min-w-0 truncate sm:inline">{l.taxisLabel}</span>
        <span className="font-mono text-[10px] tabular-nums sm:text-[11px]">{taxiCount}</span>
      </button>

      <button
        type="button"
        onClick={onTogglePolice}
        aria-pressed={showPoliceLayer}
        aria-label={l.toggleAria(l.policeLabel, showPoliceLayer)}
        title={l.policeLabel}
        className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-1.5 text-[10px] font-bold whitespace-nowrap transition-colors sm:h-8 sm:px-2.5 sm:text-[11px] ${
          showPoliceLayer
            ? 'border-blue-900 bg-blue-900 text-white'
            : 'border-transparent bg-slate-100 text-slate-500 hover:text-slate-800'
        }`}
      >
        <PoliceIcon className="h-3 w-3.5 shrink-0 sm:h-3.5 sm:w-4" />
        <span className="hidden min-w-0 truncate sm:inline">{l.policeLabel}</span>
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
