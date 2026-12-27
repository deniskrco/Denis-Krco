import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ExternalLink,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  X,
} from 'lucide-react';
import {
  PARKING_ZONES_INFO,
  ZONE_1_COUNT,
  ZONE_2_COUNT,
  parkingZonesSabac,
  type ParkingZoneStreet,
} from '../data/parkingZonesSabac';
import { useLanguage } from '../i18n/LanguageContext';

interface ParkingZonesDrawerProps {
  isOpen: boolean;
  showZonesLayer: boolean;
  onToggleZonesLayer: () => void;
  onSelectStreet: (street: ParkingZoneStreet) => void;
  onClose: () => void;
}

type ZoneFilter = 'all' | 1 | 2;

export const ParkingZonesDrawer: React.FC<ParkingZonesDrawerProps> = ({
  isOpen,
  showZonesLayer,
  onToggleZonesLayer,
  onSelectStreet,
  onClose,
}) => {
  const { lang } = useLanguage();
  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredStreets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return parkingZonesSabac.filter((street) => {
      if (zoneFilter !== 'all' && street.zone !== zoneFilter) return false;
      if (q && !street.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [searchQuery, zoneFilter]);

  if (!isOpen) return null;

  const info = PARKING_ZONES_INFO.infoCenter;

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-end justify-center bg-slate-950/35 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'en' ? 'Parking zones and SMS numbers' : 'Parking zone i SMS brojevi'}
      onClick={onClose}
    >
      <div
        className="flex h-[100dvh] w-full flex-col overflow-hidden rounded-none border-0 bg-white shadow-2xl sm:h-auto sm:max-h-[82dvh] sm:max-w-md sm:rounded-2xl sm:border sm:border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-slate-100 bg-white px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4 sm:py-3.5 sm:pt-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'en' ? 'Close' : 'Zatvori'}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-100 sm:hidden cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              <span>{lang === 'en' ? 'Back' : 'Nazad'}</span>
            </button>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-sm truncate">
                {lang === 'en' ? 'Parking Zones & SMS · Šabac' : 'Parking zone i SMS · Šabac'}
              </h2>
              <p className="text-xs font-medium text-slate-500 truncate sm:text-[11px]">
                {lang === 'en'
                  ? 'Static local guide · tap a street to open on map'
                  : 'Statični lokalni vodič · dodirni ulicu za prikaz na mapi'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'en' ? 'Close' : 'Zatvori'}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900 sm:h-8 sm:w-8 sm:bg-transparent sm:text-slate-500"
          >
            <X className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Quick SMS Numbers */}
        <div className="grid shrink-0 grid-cols-3 gap-2 border-b border-slate-100 bg-slate-50/70 p-3.5 sm:p-3">
          <a
            href={`sms:${PARKING_ZONES_INFO.zone1.smsNumber}`}
            className="flex min-h-[58px] flex-col items-center justify-center rounded-xl border border-red-200 bg-red-600 px-2 py-2.5 text-center text-white no-underline transition-colors hover:bg-red-700 sm:min-h-0 sm:py-2"
          >
            <span className="text-xs font-bold opacity-95 sm:text-[10px]">
              {lang === 'en' ? 'Zone I' : 'I zona'}
            </span>
            <span className="font-mono text-lg font-black leading-tight tracking-wide tabular-nums sm:text-base">
              {PARKING_ZONES_INFO.zone1.smsNumber}
            </span>
          </a>

          <a
            href={`sms:${PARKING_ZONES_INFO.zone2.smsNumber}`}
            className="flex min-h-[58px] flex-col items-center justify-center rounded-xl border border-blue-200 bg-blue-600 px-2 py-2.5 text-center text-white no-underline transition-colors hover:bg-blue-700 sm:min-h-0 sm:py-2"
          >
            <span className="text-xs font-bold opacity-95 sm:text-[10px]">
              {lang === 'en' ? 'Zone II' : 'II zona'}
            </span>
            <span className="font-mono text-lg font-black leading-tight tracking-wide tabular-nums sm:text-base">
              {PARKING_ZONES_INFO.zone2.smsNumber}
            </span>
          </a>

          <a
            href={`sms:${PARKING_ZONES_INFO.dailyTicket.smsNumber}`}
            className="flex min-h-[58px] flex-col items-center justify-center rounded-xl border border-slate-300 bg-slate-900 px-2 py-2.5 text-center text-white no-underline transition-colors hover:bg-slate-800 sm:min-h-0 sm:py-2"
          >
            <span className="text-xs font-bold opacity-95 sm:text-[10px]">
              {lang === 'en' ? 'Daily / 24h' : 'Dnevna / 24h'}
            </span>
            <span className="font-mono text-lg font-black leading-tight tracking-wide tabular-nums sm:text-base">
              {PARKING_ZONES_INFO.dailyTicket.smsNumber}
            </span>
          </a>
        </div>

        {/* Map Layer Toggle + Filter Tabs + Search */}
        <div className="shrink-0 space-y-3 border-b border-slate-100 p-4 sm:space-y-2.5 sm:p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 sm:rounded-lg sm:p-0.5">
              <button
                type="button"
                onClick={() => setZoneFilter('all')}
                className={`min-h-[38px] cursor-pointer rounded-lg px-3 py-1.5 text-sm font-bold transition-colors sm:min-h-0 sm:rounded-md sm:px-2.5 sm:py-1 sm:text-[11px] ${
                  zoneFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'en' ? 'All' : 'Sve'} ({parkingZonesSabac.length})
              </button>
              <button
                type="button"
                onClick={() => setZoneFilter(1)}
                className={`min-h-[38px] cursor-pointer rounded-lg px-3 py-1.5 text-sm font-bold transition-colors sm:min-h-0 sm:rounded-md sm:px-2.5 sm:py-1 sm:text-[11px] ${
                  zoneFilter === 1
                    ? 'bg-red-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                I ({ZONE_1_COUNT})
              </button>
              <button
                type="button"
                onClick={() => setZoneFilter(2)}
                className={`min-h-[38px] cursor-pointer rounded-lg px-3 py-1.5 text-sm font-bold transition-colors sm:min-h-0 sm:rounded-md sm:px-2.5 sm:py-1 sm:text-[11px] ${
                  zoneFilter === 2
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                II ({ZONE_2_COUNT})
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleZonesLayer}
              aria-pressed={showZonesLayer}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-bold transition-colors sm:min-h-0 sm:rounded-lg sm:px-2.5 sm:py-1 sm:text-[11px] ${
                showZonesLayer
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <MapPin className="h-4 w-4 shrink-0 sm:h-3 sm:w-3" aria-hidden="true" />
              {showZonesLayer
                ? lang === 'en'
                  ? 'On map'
                  : 'Na mapi'
                : lang === 'en'
                  ? 'Show map'
                  : 'Prikaži'}
            </button>
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400 sm:left-2.5 sm:h-3.5 sm:w-3.5"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'en' ? 'Filter street name...' : 'Pretraži ulicu...'}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-3 pl-9 text-[15px] font-medium text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none sm:rounded-lg sm:py-1.5 sm:pl-8 sm:text-xs"
            />
          </div>
        </div>

        {/* Streets List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filteredStreets.length === 0 ? (
            <p className="p-6 text-center text-[15px] font-medium text-slate-500 sm:text-xs">
              {lang === 'en' ? 'No matching streets found.' : 'Nema pronađenih ulica.'}
            </p>
          ) : (
            filteredStreets.map((street) => {
              const isZone1 = street.zone === 1;
              return (
                <div
                  key={street.id}
                  className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50 sm:min-h-0 sm:gap-2 sm:py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectStreet(street)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left sm:gap-2.5"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black text-white sm:h-6 sm:w-6 sm:text-[10px] ${
                        isZone1 ? 'bg-red-600' : 'bg-blue-600'
                      }`}
                    >
                      {isZone1 ? 'I' : 'II'}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-bold text-slate-900 sm:text-xs">{street.name}</p>
                      <p className="text-xs font-medium text-slate-500 sm:text-[10px]">
                        {isZone1
                          ? lang === 'en'
                            ? 'Zone I (red)'
                            : 'I zona (crvena)'
                          : lang === 'en'
                            ? 'Zone II (blue)'
                            : 'II zona (plava)'}
                      </p>
                    </div>
                  </button>

                  <a
                    href={`sms:${street.smsNumber}`}
                    className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 font-mono text-sm font-bold text-white no-underline transition-colors sm:min-h-0 sm:gap-1 sm:rounded-lg sm:px-2.5 sm:py-1.5 sm:text-[11px] ${
                      isZone1
                        ? 'bg-red-600 hover:bg-red-700'
                        : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                    aria-label={`SMS ${street.smsNumber} (${street.name})`}
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 sm:h-3 sm:w-3" aria-hidden="true" />
                    {street.smsNumber}
                  </a>
                </div>
              );
            })
          )}
        </div>

        {/* Info Center Footer */}
        <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-sm text-slate-700 sm:py-3 sm:text-[11px]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-extrabold text-slate-900">{info.name}</p>
              <p className="text-xs text-slate-500 sm:text-[10px]">{info.address}, Šabac</p>
            </div>
            <a
              href={info.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 no-underline hover:bg-slate-100 sm:min-h-0 sm:rounded-md sm:px-2 sm:py-1 sm:text-[10px]"
            >
              {info.websiteLabel}
              <ExternalLink className="h-3 w-3 shrink-0 sm:h-2.5 sm:w-2.5" aria-hidden="true" />
            </a>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {info.phones.map((phone) => (
              <a
                key={phone}
                href={`tel:${phone.replace(/[^0-9+]/g, '')}`}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-slate-900 no-underline hover:bg-slate-100 sm:min-h-0 sm:gap-1 sm:rounded-md sm:px-2 sm:py-1 sm:text-[11px]"
              >
                <Phone className="h-3.5 w-3.5 text-emerald-600 shrink-0 sm:h-3 sm:w-3" aria-hidden="true" />
                {phone}
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
