import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Car,
  CheckCircle2,
  ChevronLeft,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Map,
  MapPin,
  MessageSquare,
  Shield,
  ShieldCheck,
  Siren,
  Smartphone,
  Store,
  UserX,
  X,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { useLanguage } from '../i18n/LanguageContext';
import { InstagramContactButton } from './InstagramContactButton';
import { NotificationToggle } from './NotificationToggle';
import { AppLogo } from './AppLogo';
import { EmergencyContactsCard } from './EmergencyContactsCard';

interface HowItWorksModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideTab = 'main' | 'venues' | 'private' | 'privacy';

export const HowItWorksModal: React.FC<HowItWorksModalProps> = ({ isOpen, onClose }) => {
  const { t, lang } = useLanguage();
  const { isAdmin, logoutAdmin } = useAdmin();
  const [activeTab, setActiveTab] = useState<GuideTab>('main');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAdminLogout = () => {
    void logoutAdmin();
  };

  const guide = t.howItWorks;

  const mainIcons = [MapPin, CheckCircle2, Car, Siren];
  const mainColors = [
    'bg-emerald-100 text-emerald-700',
    'bg-blue-100 text-blue-700',
    'bg-slate-900 text-amber-400',
    'bg-rose-100 text-rose-700',
  ];

  const venueIcons = [Store, KeyRound];
  const venueColors = ['bg-teal-100 text-teal-700', 'bg-amber-100 text-amber-700'];

  const privateIcons = [Home, MessageSquare];
  const privateColors = ['bg-violet-100 text-violet-700', 'bg-indigo-100 text-indigo-700'];

  const privacyIcons = [UserX, Smartphone, Lock];
  const privacyColors = [
    'bg-slate-100 text-slate-700',
    'bg-blue-100 text-blue-700',
    'bg-emerald-100 text-emerald-700',
  ];

  const tabItems: Array<{
    id: GuideTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'main', label: guide.tabs.main, Icon: Map },
    { id: 'venues', label: guide.tabs.venues, Icon: Store },
    { id: 'private', label: guide.tabs.private, Icon: Home },
    { id: 'privacy', label: guide.tabs.privacy, Icon: ShieldCheck },
  ];

  return (
    <div
      className="fixed inset-0 z-[1260] flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden rounded-none border-0 bg-white shadow-2xl sm:h-auto sm:max-h-[86dvh] sm:max-w-2xl sm:rounded-3xl sm:border sm:border-slate-200/70 sm:bg-white/95 sm:backdrop-blur-md">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-slate-100 bg-white px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:py-4 sm:pt-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={guide.closeAria}
              className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-100 sm:hidden cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              <span>{lang === 'en' ? 'Back' : 'Nazad'}</span>
            </button>
            <AppLogo className="hidden h-10 w-10 shrink-0 sm:block" />
            <div className="min-w-0">
              <h2
                id="how-it-works-title"
                className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-base"
              >
                {guide.modalTitle}
              </h2>
              <p className="mt-0.5 text-sm font-medium text-slate-500 truncate sm:text-xs">
                {guide.modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={guide.closeAria}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-900 sm:h-9 sm:w-9 sm:bg-transparent sm:text-slate-500 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 4 Interactive Tabs */}
        <div className="shrink-0 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5 sm:px-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-1.5" role="tablist">
            {tabItems.map(({ id, label, Icon }) => {
              const isSelected = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(id)}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[15px] font-bold transition-all sm:min-h-[38px] sm:px-2.5 sm:py-1.5 sm:text-xs cursor-pointer ${
                    isSelected
                      ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5 sm:py-4">
          {activeTab === 'main' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 sm:text-sm">
                  {guide.tabContent.main.heading}
                </h3>
                <p className="mt-1 text-[15px] leading-relaxed text-slate-600 sm:mt-0.5 sm:text-xs">{guide.tabContent.main.intro}</p>
              </div>
              <ul className="space-y-3 sm:space-y-2.5">
                {guide.tabContent.main.bullets.map((item, idx) => {
                  const Icon = mainIcons[idx] ?? MapPin;
                  const colorClass = mainColors[idx] ?? 'bg-slate-100 text-slate-700';
                  return (
                    <li
                      key={item.title}
                      className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:gap-3 sm:rounded-xl sm:p-3.5"
                    >
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-8 sm:w-8 ${colorClass}`}
                      >
                        <Icon className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[15px] font-extrabold text-slate-900 sm:text-xs">{item.title}</p>
                        <p className="mt-1 text-[15px] leading-relaxed text-slate-700 sm:mt-0.5 sm:text-xs sm:text-slate-600">
                          {item.body}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <NotificationToggle variant="panel" />
              <EmergencyContactsCard tone="light" />
            </div>
          )}

          {activeTab === 'venues' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 sm:text-sm">
                  {guide.tabContent.venues.heading}
                </h3>
                <p className="mt-1 text-[15px] leading-relaxed text-slate-600 sm:mt-0.5 sm:text-xs">{guide.tabContent.venues.intro}</p>
              </div>
              <ul className="space-y-3 sm:space-y-2.5">
                {guide.tabContent.venues.bullets.map((item, idx) => {
                  const Icon = venueIcons[idx] ?? Store;
                  const colorClass = venueColors[idx] ?? 'bg-teal-100 text-teal-700';
                  return (
                    <li
                      key={item.title}
                      className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:gap-3 sm:rounded-xl sm:p-3.5"
                    >
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-8 sm:w-8 ${colorClass}`}
                      >
                        <Icon className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[15px] font-extrabold text-slate-900 sm:text-xs">{item.title}</p>
                        <p className="mt-1 text-[15px] leading-relaxed text-slate-700 sm:mt-0.5 sm:text-xs sm:text-slate-600">
                          {item.body}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {activeTab === 'private' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 sm:text-sm">
                  {guide.tabContent.private.heading}
                </h3>
                <p className="mt-1 text-[15px] leading-relaxed text-slate-600 sm:mt-0.5 sm:text-xs">{guide.tabContent.private.intro}</p>
              </div>
              <ul className="space-y-3 sm:space-y-2.5">
                {guide.tabContent.private.bullets.map((item, idx) => {
                  const Icon = privateIcons[idx] ?? Home;
                  const colorClass = privateColors[idx] ?? 'bg-violet-100 text-violet-700';
                  return (
                    <li
                      key={item.title}
                      className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:gap-3 sm:rounded-xl sm:p-3.5"
                    >
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-8 sm:w-8 ${colorClass}`}
                      >
                        <Icon className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[15px] font-extrabold text-slate-900 sm:text-xs">{item.title}</p>
                        <p className="mt-1 text-[15px] leading-relaxed text-slate-700 sm:mt-0.5 sm:text-xs sm:text-slate-600">
                          {item.body}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[15px] leading-relaxed text-amber-950 sm:gap-2.5 sm:rounded-xl sm:p-3.5 sm:text-xs">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 sm:h-4 sm:w-4"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-extrabold">{guide.tabContent.private.disclaimerTitle}</p>
                  <p className="mt-0.5 leading-relaxed text-amber-900">
                    {guide.tabContent.private.disclaimerBody}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 sm:text-sm">
                  {guide.tabContent.privacy.heading}
                </h3>
                <p className="mt-1 text-[15px] leading-relaxed text-slate-600 sm:mt-0.5 sm:text-xs">{guide.tabContent.privacy.intro}</p>
              </div>
              <ul className="space-y-3 sm:space-y-2.5">
                {guide.tabContent.privacy.bullets.map((item, idx) => {
                  const Icon = privacyIcons[idx] ?? Lock;
                  const colorClass = privacyColors[idx] ?? 'bg-emerald-100 text-emerald-700';
                  return (
                    <li
                      key={item.title}
                      className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:gap-3 sm:rounded-xl sm:p-3.5"
                    >
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-8 sm:w-8 ${colorClass}`}
                      >
                        <Icon className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[15px] font-extrabold text-slate-900 sm:text-xs">{item.title}</p>
                        <p className="mt-1 text-[15px] leading-relaxed text-slate-700 sm:mt-0.5 sm:text-xs sm:text-slate-600">
                          {item.body}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-[15px] font-semibold leading-relaxed text-emerald-950 sm:gap-2.5 sm:rounded-xl sm:p-3.5 sm:text-xs">
                <ShieldCheck
                  className="h-5 w-5 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <span>{guide.tabContent.privacy.trustNote}</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer with Instagram DM contact, optional Admin trigger / lock button, and close action */}
        <div className="shrink-0 border-t border-slate-100 bg-slate-50/90 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <InstagramContactButton />
              {isAdmin && (
                <>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900">
                    <Shield className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                    {t.admin.activeBadge}
                  </span>
                  <button
                    type="button"
                    onClick={handleAdminLogout}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-50 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.admin.logoutBtn}
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="ml-auto min-h-[44px] rounded-xl bg-slate-900 px-5 py-2.5 text-[15px] font-bold text-white shadow-xs transition-colors hover:bg-slate-800 sm:min-h-[40px] sm:py-2 sm:text-xs cursor-pointer"
            >
              {guide.gotItBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
