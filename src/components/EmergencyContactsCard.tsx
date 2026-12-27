import React from 'react';
import { Phone } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface ContactItem {
  labelSr: string;
  labelEn: string;
  number: string;
  href: string;
  isUrgent?: boolean;
}

const EMERGENCY_AND_CITY_CONTACTS: readonly ContactItem[] = [
  { labelSr: 'Policija', labelEn: 'Police', number: '192', href: 'tel:192', isUrgent: true },
  { labelSr: 'Vatrogasci', labelEn: 'Firefighters', number: '193', href: 'tel:193', isUrgent: true },
  { labelSr: 'Hitna pomoć', labelEn: 'Ambulance', number: '194', href: 'tel:194', isUrgent: true },
  {
    labelSr: 'Komunalna milicija / Inspekcija',
    labelEn: 'Municipal Police / Inspection',
    number: '015/345-700',
    href: 'tel:015345700',
  },
  {
    labelSr: 'Saobraćajna inspekcija',
    labelEn: 'Traffic Inspection',
    number: '064/877-1738',
    href: 'tel:0648771738',
  },
  {
    labelSr: 'Policijska uprava Šabac',
    labelEn: 'Šabac Police Directorate',
    number: '015/220-200',
    href: 'tel:015220200',
  },
  {
    labelSr: 'JP Infrastruktura Šabac',
    labelEn: 'JP Infrastruktura Šabac',
    number: '015/354-884',
    href: 'tel:015354884',
  },
];

interface EmergencyContactsCardProps {
  tone?: 'dark' | 'light';
}

export const EmergencyContactsCard: React.FC<EmergencyContactsCardProps> = ({ tone = 'dark' }) => {
  const { lang } = useLanguage();
  const isDark = tone === 'dark';

  const urgent = EMERGENCY_AND_CITY_CONTACTS.filter((c) => c.isUrgent);
  const city = EMERGENCY_AND_CITY_CONTACTS.filter((c) => !c.isUrgent);

  return (
    <section
      aria-label={lang === 'en' ? 'Emergency and city contacts' : 'Hitni i gradski kontakti'}
      className={
        isDark
          ? 'rounded-2xl border border-white/15 bg-white/[0.06] p-4 text-white sm:rounded-xl sm:p-3.5'
          : 'rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-900 sm:rounded-xl sm:p-3.5'
      }
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-extrabold tracking-tight sm:text-xs">
          {lang === 'en' ? 'Emergency & City Contacts' : 'Hitni i gradski kontakti'}
        </h3>
        <span
          className={`text-xs font-medium sm:text-[10px] ${isDark ? 'text-slate-300' : 'text-slate-500'}`}
        >
          Šabac
        </span>
      </div>

      {/* Urgent 3-column quick call grid */}
      <div className="mt-3 grid grid-cols-3 gap-2 sm:mt-2.5 sm:gap-1.5">
        {urgent.map((item) => (
          <a
            key={item.number}
            href={item.href}
            className="flex min-h-[56px] flex-col items-center justify-center rounded-xl border border-rose-500/40 bg-rose-600/90 px-2 py-2.5 text-center text-white no-underline transition-colors hover:bg-rose-600 sm:min-h-0 sm:rounded-lg sm:py-1.5"
          >
            <span className="font-mono text-base font-black leading-none tabular-nums sm:text-sm">
              {item.number}
            </span>
            <span className="mt-1 text-xs font-semibold opacity-95 sm:mt-0.5 sm:text-[10px]">
              {lang === 'en' ? item.labelEn : item.labelSr}
            </span>
          </a>
        ))}
      </div>

      {/* City service numbers */}
      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:mt-2 sm:grid-cols-2 sm:gap-1.5">
        {city.map((item) => (
          <a
            key={item.number}
            href={item.href}
            className={
              isDark
                ? 'flex min-h-[46px] items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[15px] text-slate-100 no-underline transition-colors hover:border-white/30 hover:bg-white/15 sm:min-h-0 sm:rounded-lg sm:px-2.5 sm:py-1.5 sm:text-[11px]'
                : 'flex min-h-[46px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[15px] text-slate-800 no-underline transition-colors hover:bg-slate-100 sm:min-h-0 sm:rounded-lg sm:px-2.5 sm:py-1.5 sm:text-[11px]'
            }
          >
            <span className="min-w-0 truncate text-sm font-medium sm:text-[10px]">
              {lang === 'en' ? item.labelEn : item.labelSr}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[15px] font-bold tabular-nums sm:gap-1 sm:text-[11px]">
              <Phone
                className={`h-3.5 w-3.5 shrink-0 sm:h-3 sm:w-3 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}
                aria-hidden="true"
              />
              {item.number}
            </span>
          </a>
        ))}
      </div>
    </section>
  );
};
