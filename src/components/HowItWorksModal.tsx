import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Car,
  CheckCircle2,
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
import { DiagnosticsPanel } from './DiagnosticsPanel';

interface HowItWorksModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideTab = 'main' | 'venues' | 'private' | 'privacy';

export const HowItWorksModal: React.FC<HowItWorksModalProps> = ({ isOpen, onClose }) => {
  const { t } = useLanguage();
  const { isAdmin, logoutAdmin } = useAdmin();
  const [activeTab, setActiveTab] = useState<GuideTab>('main');
  const [showDiagnostics, setShowDiagnostics] = useState(false);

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
      <div className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200/70 bg-white/95 shadow-2xl backdrop-blur-md sm:max-w-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <AppLogo className="h-10 w-10 shrink-0" />
            <div className="min-w-0">
              <h2
                id="how-it-works-title"
                className="text-base font-extrabold tracking-tight text-slate-900"
              >
                {guide.modalTitle}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-slate-500 truncate">
                {guide.modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={guide.closeAria}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 4 Interactive Tabs */}
        <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-2.5 sm:px-5">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="tablist">
            {tabItems.map(({ id, label, Icon }) => {
              const isSelected = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(id)}
                  className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {activeTab === 'main' && (
            <div className="space-y-3.5">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {guide.tabContent.main.heading}
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">{guide.tabContent.main.intro}</p>
              </div>
              <ul className="space-y-2.5">
                {guide.tabContent.main.bullets.map((item, idx) => {
                  const Icon = mainIcons[idx] ?? MapPin;
                  const colorClass = mainColors[idx] ?? 'bg-slate-100 text-slate-700';
                  return (
                    <li
                      key={item.title}
                      className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5"
                    >
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${colorClass}`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900">{item.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                          {item.body}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <NotificationToggle variant="panel" />
              <EmergencyContactsCard tone="light" />
              <button
                type="button"
                onClick={() => setShowDiagnostics((prev) => !prev)}
                aria-expanded={showDiagnostics}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100"
              >
                <span>{showDiagnostics ? 'Sakrij dijagnostiku' : 'Dijagnostika'}</span>
              </button>
              {showDiagnostics && <DiagnosticsPanel tone="light" />}
            </div>
          )}

          {activeTab === 'venues' && (
            <div className="space-y-3.5">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {guide.tabContent.venues.heading}
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">{guide.tabContent.venues.intro}</p>
              </div>
              <ul className="space-y-2.5">
                {guide.tabContent.venues.bullets.map((item, idx) => {
                  const Icon = venueIcons[idx] ?? Store;
                  const colorClass = venueColors[idx] ?? 'bg-teal-100 text-teal-700';
                  return (
                    <li
                      key={item.title}
                      className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5"
                    >
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${colorClass}`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900">{item.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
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
            <div className="space-y-3.5">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {guide.tabContent.private.heading}
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">{guide.tabContent.private.intro}</p>
              </div>
              <ul className="space-y-2.5">
                {guide.tabContent.private.bullets.map((item, idx) => {
                  const Icon = privateIcons[idx] ?? Home;
                  const colorClass = privateColors[idx] ?? 'bg-violet-100 text-violet-700';
                  return (
                    <li
                      key={item.title}
                      className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5"
                    >
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${colorClass}`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900">{item.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                          {item.body}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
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
            <div className="space-y-3.5">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {guide.tabContent.privacy.heading}
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">{guide.tabContent.privacy.intro}</p>
              </div>
              <ul className="space-y-2.5">
                {guide.tabContent.privacy.bullets.map((item, idx) => {
                  const Icon = privacyIcons[idx] ?? Lock;
                  const colorClass = privacyColors[idx] ?? 'bg-emerald-100 text-emerald-700';
                  return (
                    <li
                      key={item.title}
                      className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5"
                    >
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${colorClass}`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900">{item.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                          {item.body}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-950">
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
        <div className="border-t border-slate-100 bg-slate-50/80 px-5 py-3">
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
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-50 cursor-pointer"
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
              className="ml-auto min-h-[40px] rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-slate-800 cursor-pointer"
            >
              {guide.gotItBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
