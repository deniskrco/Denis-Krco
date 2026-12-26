import React, { useState } from 'react';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  dismissInstallPrompt,
  isInstallPromptDismissed,
  usePWAInstall,
} from '../hooks/usePWAInstall';

export const InstallAppPrompt: React.FC = () => {
  const { t } = useLanguage();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [isDismissed, setIsDismissed] = useState<boolean>(() => isInstallPromptDismissed());
  const [showIOSTooltip, setShowIOSTooltip] = useState(false);

  if (isInstalled || isDismissed) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleDismiss = () => {
    dismissInstallPrompt();
    setIsDismissed(true);
    setShowIOSTooltip(false);
  };

  return (
    <div
      role="region"
      aria-label={t.pwa.bannerTitle}
      className="pointer-events-none fixed inset-x-3 bottom-20 z-[1050] flex justify-center lg:bottom-5 lg:inset-x-auto lg:left-1/2 lg:-translate-x-1/2"
    >
      <div className="pointer-events-auto w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-3 p-3">
          <img
            src="/icons/icon-192.png"
            alt="Saobraćaj Šabac Uživo"
            width={40}
            height={40}
            className="h-10 w-10 shrink-0 rounded-xl shadow-xs"
          />

          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold text-slate-900 truncate">
              {t.pwa.bannerTitle}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-600 line-clamp-2">
              {t.pwa.bannerSubtitle}
            </p>
          </div>

          {isInstallable ? (
            <button
              type="button"
              onClick={() => void install()}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-blue-700 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t.pwa.installAppFull}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowIOSTooltip((prev) => !prev)}
              aria-expanded={showIOSTooltip}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-blue-700 cursor-pointer whitespace-nowrap"
            >
              <Share className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t.pwa.addToScreenBtn}
            </button>
          )}

          <button
            type="button"
            onClick={handleDismiss}
            aria-label={t.pwa.dismissAria}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isIOS && showIOSTooltip && (
          <div className="border-t border-blue-100 bg-blue-50/90 px-3.5 py-2.5 text-xs text-slate-800">
            <div className="flex items-start gap-2">
              <div className="mt-0.5 flex items-center gap-1 text-blue-600 shrink-0">
                <Share className="h-4 w-4" aria-hidden="true" />
                <PlusSquare className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="font-medium leading-relaxed">{t.pwa.iosTooltipSteps}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
