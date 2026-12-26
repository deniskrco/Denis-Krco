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
          ? 'rounded-xl border border-white/15 bg-white/[0.06] p-3.5 text-white'
          : 'rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-slate-900'
      }
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold tracking-tight">
          {lang === 'en' ? 'Emergency & City Contacts' : 'Hitni i gradski kontakti'}
        </h3>
        <span
          className={`text-[10px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}
        >
          Šabac
        </span>
      </div>

      {/* Urgent 3-column quick call grid */}
      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
        {urgent.map((item) => (
          <a
            key={item.number}
            href={item.href}
            className="flex flex-col items-center justify-center rounded-lg border border-rose-500/40 bg-rose-600/90 px-2 py-1.5 text-center text-white no-underline transition-colors hover:bg-rose-600"
          >
            <span className="font-mono text-sm font-black leading-none tabular-nums">
              {item.number}
            </span>
            <span className="mt-0.5 text-[10px] font-semibold opacity-95">
              {lang === 'en' ? item.labelEn : item.labelSr}
            </span>
          </a>
        ))}
      </div>

      {/* City service numbers */}
      <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {city.map((item) => (
          <a
            key={item.number}
            href={item.href}
            className={
              isDark
                ? 'flex items-center justify-between gap-2 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-100 no-underline transition-colors hover:border-white/30 hover:bg-white/15'
                : 'flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-800 no-underline transition-colors hover:bg-slate-100'
            }
          >
            <span className="min-w-0 truncate text-[10px] font-medium">
              {lang === 'en' ? item.labelEn : item.labelSr}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold tabular-nums">
              <Phone
                className={`h-3 w-3 shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}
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
