import React, { useMemo, useState } from 'react';
import {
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
        className="flex max-h-[50dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-h-[82dvh] sm:max-w-md sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
        {/* Header */}
        <div className="flex items-center justify-between gap-2.5 border-b border-slate-100 px-3 py-2.5 sm:px-4 sm:py-3.5">
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold tracking-tight text-slate-900">
              {lang === 'en' ? 'Parking Zones & SMS · Šabac' : 'Parking zone i SMS · Šabac'}
            </h2>
            <p className="text-[11px] font-medium text-slate-500">
              {lang === 'en'
                ? 'Static local guide · tap a street to open on map'
                : 'Statični lokalni vodič · dodirni ulicu za prikaz na mapi'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'en' ? 'Close' : 'Zatvori'}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Quick SMS Numbers */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-slate-100 bg-slate-50/70 p-2.5 sm:gap-2 sm:p-3">
          <a
            href={`sms:${PARKING_ZONES_INFO.zone1.smsNumber}`}
            className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-600 px-2 py-2 text-center text-white no-underline transition-colors hover:bg-red-700"
          >
            <span className="text-[10px] font-bold opacity-90">
              {lang === 'en' ? 'Zone I' : 'I zona'}
            </span>
            <span className="font-mono text-base font-black leading-tight tracking-wide tabular-nums">
              {PARKING_ZONES_INFO.zone1.smsNumber}
            </span>
          </a>

          <a
            href={`sms:${PARKING_ZONES_INFO.zone2.smsNumber}`}
            className="flex flex-col items-center justify-center rounded-xl border border-blue-200 bg-blue-600 px-2 py-2 text-center text-white no-underline transition-colors hover:bg-blue-700"
          >
            <span className="text-[10px] font-bold opacity-90">
              {lang === 'en' ? 'Zone II' : 'II zona'}
            </span>
            <span className="font-mono text-base font-black leading-tight tracking-wide tabular-nums">
              {PARKING_ZONES_INFO.zone2.smsNumber}
            </span>
          </a>

          <a
            href={`sms:${PARKING_ZONES_INFO.dailyTicket.smsNumber}`}
            className="flex flex-col items-center justify-center rounded-xl border border-slate-300 bg-slate-900 px-2 py-2 text-center text-white no-underline transition-colors hover:bg-slate-800"
          >
            <span className="text-[10px] font-bold opacity-90">
              {lang === 'en' ? 'Daily / 24h' : 'Dnevna / 24h'}
            </span>
            <span className="font-mono text-base font-black leading-tight tracking-wide tabular-nums">
              {PARKING_ZONES_INFO.dailyTicket.smsNumber}
            </span>
          </a>
        </div>

        {/* Map Layer Toggle + Filter Tabs + Search */}
        <div className="space-y-2.5 border-b border-slate-100 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setZoneFilter('all')}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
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
                className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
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
                className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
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
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                showZonesLayer
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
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
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'en' ? 'Filter street name...' : 'Pretraži ulicu...'}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Streets List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filteredStreets.length === 0 ? (
            <p className="p-6 text-center text-xs font-medium text-slate-500">
              {lang === 'en' ? 'No matching streets found.' : 'Nema pronađenih ulica.'}
            </p>
          ) : (
            filteredStreets.map((street) => {
              const isZone1 = street.zone === 1;
              return (
                <div
                  key={street.id}
                  className="flex items-center justify-between gap-2 px-4 py-2.5 transition-colors hover:bg-slate-50"
                >
                  <button
                    type="button"
                    onClick={() => onSelectStreet(street)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-white ${
                        isZone1 ? 'bg-red-600' : 'bg-blue-600'
                      }`}
                    >
                      {isZone1 ? 'I' : 'II'}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">{street.name}</p>
                      <p className="text-[10px] font-medium text-slate-500">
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
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-bold text-white no-underline transition-colors ${
                      isZone1
                        ? 'bg-red-600 hover:bg-red-700'
                        : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                    aria-label={`SMS ${street.smsNumber} (${street.name})`}
                  >
                    <MessageSquare className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {street.smsNumber}
                  </a>
                </div>
              );
            })
          )}
        </div>

        {/* Info Center Footer */}
        <div className="border-t border-slate-200 bg-slate-50 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] text-[11px] text-slate-700 sm:px-4 sm:py-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-extrabold text-slate-900">{info.name}</p>
              <p className="text-[10px] text-slate-500">{info.address}, Šabac</p>
            </div>
            <a
              href={info.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-800 no-underline hover:bg-slate-100"
            >
              {info.websiteLabel}
              <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {info.phones.map((phone) => (
              <a
                key={phone}
                href={`tel:${phone.replace(/[^0-9+]/g, '')}`}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] font-bold text-slate-900 no-underline hover:bg-slate-100"
              >
                <Phone className="h-3 w-3 text-emerald-600 shrink-0" aria-hidden="true" />
                {phone}
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
