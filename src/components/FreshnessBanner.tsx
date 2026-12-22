import React, { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type AppMetaKey = 'bus_schedule' | 'taxi_list';

export const APP_META_UPDATED_EVENT = 'parkingsabac:app-meta-updated';

export function formatVerifiedDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (!Number.isFinite(parsed.getTime())) return null;
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const yyyy = parsed.getFullYear();
  return `${dd}.${mm}.${yyyy}.`;
}

export function notifyAppMetaUpdated(key: AppMetaKey, verifiedAt: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent<{ key: AppMetaKey; verifiedAt: string }>(APP_META_UPDATED_EVENT, {
        detail: { key, verifiedAt },
      })
    );
  } catch {
    // Ignore event dispatch errors
  }
}

interface FreshnessBannerProps {
  metaKey: AppMetaKey;
  className?: string;
}

export const FreshnessBanner: React.FC<FreshnessBannerProps> = ({ metaKey, className = '' }) => {
  const { t } = useLanguage();
  const [verifiedAt, setVerifiedAt] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const client = supabase;

    const load = async () => {
      if (!isSupabaseConfigured || !client) return;
      try {
        const { data, error } = await client
          .from('app_meta')
          .select('verified_at')
          .eq('key', metaKey)
          .maybeSingle();

        if (cancelled || error || !data) return;
        const val = typeof data.verified_at === 'string' ? data.verified_at : null;
        setVerifiedAt(val);
      } catch {
        // Non-fatal: keep banner informational even if app_meta is not yet provisioned
      }
    };

    void load();

    const handleUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ key: AppMetaKey; verifiedAt: string }>).detail;
      if (detail && detail.key === metaKey) {
        setVerifiedAt(detail.verifiedAt);
      }
    };

    window.addEventListener(APP_META_UPDATED_EVENT, handleUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(APP_META_UPDATED_EVENT, handleUpdated);
    };
  }, [metaKey]);

  const formattedDate = formatVerifiedDate(verifiedAt);

  return (
    <div
      role="status"
      className={`flex items-start gap-2.5 rounded-2xl border border-amber-200/70 bg-amber-50/85 px-4 py-3 text-xs text-amber-950 shadow-2xs backdrop-blur-sm ${className}`}
    >
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
      <p className="leading-snug font-medium">
        {metaKey === 'bus_schedule'
          ? t.freshness.busBannerText(formattedDate ?? '—')
          : t.freshness.taxiBannerText(formattedDate ?? '—')}
      </p>
    </div>
  );
};
