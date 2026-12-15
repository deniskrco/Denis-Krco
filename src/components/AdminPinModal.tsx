import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, Shield, ShieldCheck, X } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { useLanguage } from '../i18n/LanguageContext';
import { getFriendlyErrorMessage } from '../utils/networkError';

export const AdminPinModal: React.FC = () => {
  const { t } = useLanguage();
  const { isAdmin, isPinModalOpen, closePinModal, unlockAdmin, logoutAdmin } = useAdmin();
  const [pinInput, setPinInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isPinModalOpen) {
      setPinInput('');
      setError(null);
      setIsVerifying(false);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closePinModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPinModalOpen, closePinModal]);

  if (!isPinModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pinInput.trim();
    if (!trimmed) return;

    setIsVerifying(true);
    setError(null);
    try {
      const ok = await unlockAdmin(trimmed);
      if (ok) {
        setPinInput('');
        closePinModal();
      } else {
        setError(t.admin.invalidPinError);
      }
    } catch (err: unknown) {
      setError(
        getFriendlyErrorMessage(err, t.hooks.networkError, t.admin.verifyFailedError)
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleLock = () => {
    logoutAdmin();
    closePinModal();
  };

  return (
    <div
      className="fixed inset-0 z-[1280] flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-pin-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closePinModal();
      }}
    >
      <div className="w-full overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-w-md sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-amber-400 shadow-xs">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="admin-pin-modal-title"
                className="text-base font-extrabold tracking-tight text-slate-900"
              >
                {t.admin.modalTitle}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                {t.admin.modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closePinModal}
            aria-label={t.admin.closeAria}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {isAdmin ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-bold text-emerald-900">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>{t.admin.unlockedNotice}</span>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closePinModal}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.admin.cancelBtn}
                </button>
                <button
                  type="button"
                  onClick={handleLock}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-rose-700 cursor-pointer"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.admin.logoutBtn}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-modal-pin-input"
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <KeyRound className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>{t.admin.pinLabel}</span>
                </label>
                <input
                  id="admin-modal-pin-input"
                  type="password"
                  autoFocus
                  autoComplete="off"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={t.admin.pinPlaceholder}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-sm tracking-widest text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
                >
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={closePinModal}
                  className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.admin.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={isVerifying || !pinInput.trim()}
                  className="min-h-[42px] rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  {isVerifying ? t.admin.verifyingBtn : t.admin.unlockBtn}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
