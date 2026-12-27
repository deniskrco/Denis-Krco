import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ExternalLink, Search, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { INSTAGRAM_DM_URL } from './InstagramContactButton';
import { AppLogo } from './AppLogo';
import { EmergencyContactsCard } from './EmergencyContactsCard';

interface QuickFaqModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FaqItem {
  id: number;
  question: string;
  answer: string;
  keywords: string[];
  hasInstagramLink?: boolean;
}

const FAQ_ITEMS_SR: FaqItem[] = [
  {
    id: 1,
    question: 'Kako radi ova aplikacija?',
    answer:
      'Saobraćaj Šabac Uživo je informativni vodič zajednice za Šabac koji objedinjuje slobodan parking, parkinge lokala, autobuse, taksi i lokalni SOS za tablice — bez kamera i bez nadzora korisnika.',
    keywords: ['kako radi', 'aplikacija', 'sabac', 'vodic', 'zajednica', 'parking', 'lokali', 'bus', 'taksi', 'sos', 'kamere', 'nadzor'],
  },
  {
    id: 2,
    question: 'Kako da dobijem PIN?',
    answer:
      'PIN kod za lokale, privatna mesta ili vozače dobijaš direktno preko Instagram DM poruke na nalogu @saobracajsabacuzivo. Iskoristi dugme ispod za direktan ulazak u DM.',
    keywords: ['pin', 'sifra', 'kod', 'kontakt', 'instagram', 'dm', 'lokal', 'vozac'],
    hasInstagramLink: true,
  },
  {
    id: 3,
    question: 'Kako radi SOS za tablice?',
    answer:
      'SOS radi lokalno i anonimno: jasno odvoj „moja tablica“ (sačuvana samo na tvom uređaju radi prijema upozorenja) od „tablica vozila koje smeta“ (unos kada šalješ poruku vozaču koji te je blokirao).',
    keywords: ['sos', 'tablice', 'tablica', 'blokiran', 'moja tablica', 'smeta', 'anonimno', 'lokalno'],
  },
  {
    id: 4,
    question: 'Da li mi stižu spam notifikacije?',
    answer:
      'Ne. Samo je SOS za tvoju tablicu obavezan za obaveštenja; informacije o parkingu, autobusima i taksiju vidiš isključivo dok si u aplikaciji.',
    keywords: ['spam', 'notifikacije', 'obavestenja', 'sos', 'parking', 'bus', 'taksi'],
  },
  {
    id: 5,
    question: 'Da li su podaci o parkingu i lokalima uživo?',
    answer:
      'Podaci su informativni i zavise od unosa samih korisnika i lokala, pa se stvarno stanje na terenu može promeniti u međuvremenu.',
    keywords: ['parking', 'lokali', 'uzivo', 'podaci', 'tacnost', 'informativno', 'korisnici'],
  },
  {
    id: 6,
    question: 'Kako funkcionišu autobusi i taksi?',
    answer:
      'Na mapi se prikazuje informativni pregled aktivnih linija i vozila sa štedljivim osvežavanjem na oko 15 sekundi, kako bi se čuvala baterija i internet.',
    keywords: ['bus', 'autobus', 'autobusi', 'linije', 'taksi', 'taxi', 'osvezavanje', '15s', 'vozila'],
  },
  {
    id: 7,
    question: 'Zašto mi iPhone sporo pronalazi lokaciju?',
    answer:
      'Proveri podešavanja za preciznu lokaciju na iPhone uređaju: Settings -> Privacy & Security -> Location Services -> Safari Websites -> Precise Location (uključi).',
    keywords: ['iphone', 'ios', 'safari', 'lokacija', 'gps', 'sporo', 'precise location', 'settings'],
  },
  {
    id: 8,
    question: 'Da li moram da pravim nalog?',
    answer:
      'Ne, aplikacija radi odmah i potpuno bez registracije ili pravljenja naloga.',
    keywords: ['nalog', 'registracija', 'prijava', 'login', 'bez naloga', 'besplatno'],
  },
  {
    id: 9,
    question: 'Kako da dodam aplikaciju na početni ekran (PWA)?',
    answer:
      'Na iPhone-u (Safari): tapni Share -> Add to Home Screen. Na Androidu (Chrome): otvori meni ili dugme Install app i potvrdi dodavanje.',
    keywords: ['pwa', 'instalacija', 'install', 'pocetni ekran', 'home screen', 'safari', 'chrome', 'ikonica'],
  },
  {
    id: 10,
    question: 'Gde da prijavim grešku ili dam predlog?',
    answer:
      'Sve greške, ispravke i predloge za poboljšanje možeš poslati direktno u Instagram DM naloga @saobracajsabacuzivo putem linka ispod.',
    keywords: ['greska', 'bug', 'predlog', 'kontakt', 'podrska', 'instagram', 'dm', 'prijava'],
    hasInstagramLink: true,
  },
  {
    id: 11,
    question: 'Zašto postoji ograničenje od 100 m za prijave?',
    answer:
      'Da bi mapa ostala pouzdana, prijave su ograničene na 100 m od tvoje lokacije kako bi se izbegle lažne ili slučajne informacije.',
    keywords: ['100m', '100', 'metara', 'ogranicenje', 'blizina', 'udaljenost', 'gps', 'prijava', 'lazne', 'tacnost'],
  },
];

const FAQ_ITEMS_EN: FaqItem[] = [
  {
    id: 1,
    question: 'How does this app work?',
    answer:
      'Traffic Šabac Live is a community informational guide for Šabac combining parking, venue lots, buses, taxis, and local license-plate SOS — with no cameras and no user surveillance.',
    keywords: ['how', 'app', 'sabac', 'guide', 'community', 'parking', 'venues', 'bus', 'taxi', 'sos', 'cameras'],
  },
  {
    id: 2,
    question: 'How do I get a PIN?',
    answer:
      'You can request a PIN for venues, private spots, or drivers directly via Instagram DM at @saobracajsabacuzivo using the button below.',
    keywords: ['pin', 'code', 'password', 'contact', 'instagram', 'dm', 'venue', 'driver'],
    hasInstagramLink: true,
  },
  {
    id: 3,
    question: 'How does license-plate SOS work?',
    answer:
      'SOS works locally and anonymously: keep "my plate" (saved only on your device to receive alerts) separate from "blocking vehicle plate" (entered when alerting a driver blocking you).',
    keywords: ['sos', 'plate', 'license', 'blocked', 'anonymous', 'local'],
  },
  {
    id: 4,
    question: 'Will I receive spam notifications?',
    answer:
      'No. Only SOS alerts for your own plate require notifications; parking, bus, and taxi updates are only shown while you are using the app.',
    keywords: ['spam', 'notifications', 'alerts', 'sos', 'parking', 'bus', 'taxi'],
  },
  {
    id: 5,
    question: 'Are parking and venue statuses live?',
    answer:
      'All parking and venue entries are informational and rely on community and venue updates, so real-world availability may change.',
    keywords: ['parking', 'venues', 'live', 'data', 'accuracy', 'informational'],
  },
  {
    id: 6,
    question: 'How do buses and taxis work?',
    answer:
      'The map shows an informational overview of active routes and vehicles with lightweight refreshing roughly every 15 seconds to save battery and mobile data.',
    keywords: ['bus', 'buses', 'routes', 'taxi', 'taksi', 'refresh', '15s', 'vehicles'],
  },
  {
    id: 7,
    question: 'Why is my iPhone slow to find my location?',
    answer:
      'Check your iPhone settings: Settings -> Privacy & Security -> Location Services -> Safari Websites -> Precise Location (turn it on).',
    keywords: ['iphone', 'ios', 'safari', 'location', 'gps', 'slow', 'precise location', 'settings'],
  },
  {
    id: 8,
    question: 'Do I need to create an account?',
    answer:
      'No, the app works immediately without any registration or account.',
    keywords: ['account', 'register', 'signup', 'login', 'free'],
  },
  {
    id: 9,
    question: 'How do I add the app to my home screen (PWA)?',
    answer:
      'On iPhone (Safari): tap Share -> Add to Home Screen. On Android (Chrome): tap Install app from the browser menu and confirm.',
    keywords: ['pwa', 'install', 'home screen', 'safari', 'chrome', 'icon'],
  },
  {
    id: 10,
    question: 'Where can I report a bug or send a suggestion?',
    answer:
      'Send bug reports, corrections, or suggestions directly via Instagram DM to @saobracajsabacuzivo using the link below.',
    keywords: ['bug', 'error', 'suggestion', 'feedback', 'contact', 'support', 'instagram', 'dm'],
    hasInstagramLink: true,
  },
  {
    id: 11,
    question: 'Why is there a 100 m limit for reports?',
    answer:
      'To keep the map reliable, reports are limited to within 100 m of your location to avoid false or accidental entries.',
    keywords: ['100m', '100', 'meters', 'limit', 'distance', 'proximity', 'gps', 'report', 'accuracy'],
  },
];

const QUICK_FILTER_KEYWORDS = ['pin', 'sos', 'bus', 'taksi', 'parking', 'iphone', 'pwa'] as const;

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .replace(/[čć]/g, 'c')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .trim();
}

export const QuickFaqModal: React.FC<QuickFaqModalProps> = ({ isOpen, onClose }) => {
  const { lang } = useLanguage();
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<number | null>(1);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const items = lang === 'en' ? FAQ_ITEMS_EN : FAQ_ITEMS_SR;

  const filteredItems = useMemo(() => {
    const normalizedQuery = normalizeText(query);
    if (!normalizedQuery) return items;
    return items.filter((item) => {
      const haystack = normalizeText(
        `${item.question} ${item.answer} ${item.keywords.join(' ')}`
      );
      return haystack.includes(normalizedQuery);
    });
  }, [items, query]);

  if (!isOpen) return null;

  const isSearching = normalizeText(query).length > 0;
  const title = lang === 'en' ? 'Quick FAQ' : 'Brza pitanja';
  const subtitle =
    lang === 'en'
      ? 'Local Šabac guide · 11 answers · works offline'
      : 'Lokalni vodič za Šabac · 11 odgovora · radi lokalno';
  const searchPlaceholder =
    lang === 'en'
      ? 'Search: pin, sos, bus, taxi, parking, iphone, pwa...'
      : 'Pretraži: pin, sos, bus, taksi, parking, iphone, pwa...';
  const emptyText =
    lang === 'en'
      ? 'No matching questions found. Try another keyword.'
      : 'Nema rezultata za unetu reč. Probaj drugu ključnu reč.';
  const dmButtonLabel =
    lang === 'en'
      ? 'Contact / PIN on Instagram DM'
      : 'Kontakt / PIN na Instagram DM';
  const closeLabel = lang === 'en' ? 'Close' : 'Zatvori';

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-faq-title"
      onClick={onClose}
    >
      <div
        className="flex h-[100dvh] w-full flex-col overflow-hidden rounded-none border-0 bg-slate-950 text-white shadow-2xl shadow-slate-950/60 sm:h-auto sm:max-h-[84dvh] sm:max-w-lg sm:rounded-2xl sm:border sm:border-white/20 sm:bg-slate-950/92 sm:backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-white/15 bg-slate-950 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:py-4 sm:pt-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 text-sm font-bold text-white transition-colors hover:bg-white/20 sm:hidden cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              <span>{lang === 'en' ? 'Back' : 'Nazad'}</span>
            </button>
            <AppLogo className="hidden h-9 w-9 shrink-0 sm:block" />
            <div className="min-w-0">
              <h2 id="quick-faq-title" className="text-lg font-bold tracking-tight text-white sm:text-base">
                {title}
              </h2>
              <p className="text-xs text-slate-300 truncate sm:text-[11px]">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-slate-200 transition-colors hover:border-white/30 hover:bg-white/20 hover:text-white sm:h-8 sm:w-8 sm:rounded-lg sm:bg-white/5 sm:text-slate-300 cursor-pointer"
          >
            <X className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Local Keyword Search */}
        <div className="shrink-0 space-y-2.5 border-b border-white/10 px-4 py-3 sm:px-5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full rounded-xl border border-white/20 bg-white/10 py-2.5 pl-9 pr-9 text-[15px] text-white placeholder:text-slate-400 focus:border-white/45 focus:bg-white/15 focus:outline-none sm:py-2 sm:text-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={lang === 'en' ? 'Clear search' : 'Obriši pretragu'}
                className="absolute right-2 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md text-slate-300 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_FILTER_KEYWORDS.map((kw) => {
              const isActive = normalizeText(query) === kw;
              return (
                <button
                  key={kw}
                  type="button"
                  onClick={() => setQuery(isActive ? '' : kw)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wide transition-colors sm:px-2 sm:py-1 sm:text-[10px] cursor-pointer ${
                    isActive
                      ? 'border-white/50 bg-white text-slate-950'
                      : 'border-white/15 bg-white/5 text-slate-200 hover:border-white/30 hover:bg-white/15'
                  }`}
                >
                  {kw}
                </button>
              );
            })}
          </div>
        </div>

        {/* FAQ List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3.5 sm:space-y-2 sm:px-5 sm:py-3">
          {filteredItems.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-6 text-center text-[15px] text-slate-300 sm:text-xs">
              {emptyText}
            </p>
          ) : (
            filteredItems.map((item) => {
              const isExpanded = isSearching || openId === item.id;
              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-white/15 bg-white/[0.06] transition-colors hover:border-white/25 sm:rounded-xl"
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setOpenId(isExpanded && !isSearching ? null : item.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-3.5 sm:py-2.5 cursor-pointer"
                  >
                    <span className="flex items-start gap-2.5 min-w-0">
                      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/10 font-mono text-xs font-bold text-slate-200 tabular-nums sm:h-5 sm:w-5 sm:text-[10px]">
                        {item.id}
                      </span>
                      <span className="text-[15px] font-semibold leading-snug text-white sm:text-xs">
                        {item.question}
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-slate-300 transition-transform duration-150 sm:h-4 sm:w-4 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isExpanded && (
                    <div className="border-t border-white/10 px-4 py-3.5 text-[15px] leading-relaxed text-slate-100 space-y-3 sm:px-3.5 sm:py-2.5 sm:text-xs sm:text-slate-200 sm:space-y-2.5">
                      <p>{item.answer}</p>
                      {item.hasInstagramLink && (
                        <a
                          href={INSTAGRAM_DM_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Pošalji poruku na Instagram DM"
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:border-white/45 hover:bg-white/20 sm:min-h-[34px] sm:gap-1.5 sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-[11px]"
                        >
                          <ExternalLink className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                          <span>{dmButtonLabel}</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}

          <div className="pt-2">
            <EmergencyContactsCard tone="dark" />
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/15 bg-slate-950/90 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3">
          <span className="text-sm text-slate-400 sm:text-[11px]">
            {filteredItems.length}/{items.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-white/25 bg-white/10 px-5 py-2 text-[15px] font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/20 sm:min-h-[36px] sm:px-4 sm:py-1.5 sm:text-xs cursor-pointer"
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
