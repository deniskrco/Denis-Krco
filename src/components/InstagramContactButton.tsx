import React from 'react';

export const INSTAGRAM_DM_URL = 'https://ig.me/m/saobracajsabacuzivo';
export const INSTAGRAM_CONTACT_LABEL = 'Kontakt / PIN na Instagram DM';

interface InstagramContactButtonProps {
  className?: string;
}

export const InstagramContactButton: React.FC<InstagramContactButtonProps> = ({
  className = '',
}) => {
  return (
    <a
      href={INSTAGRAM_DM_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${INSTAGRAM_CONTACT_LABEL} (@saobracajsabacuzivo)`}
      className={`inline-flex min-h-[36px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-slate-900/75 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-slate-950/25 backdrop-blur-md transition-all hover:border-white/40 hover:bg-slate-900/90 active:scale-[0.98] whitespace-nowrap ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4 shrink-0 text-white"
        aria-hidden="true"
      >
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
      <span>{INSTAGRAM_CONTACT_LABEL}</span>
    </a>
  );
};
