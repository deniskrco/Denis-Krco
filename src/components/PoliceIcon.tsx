import React from 'react';

interface PoliceIconProps {
  className?: string;
}

/**
 * High-contrast red & blue police light bar (rotacija) SVG for Leaflet pins.
 * No rays or flare lines so the silhouette stays crisp at small sizes.
 */
export const POLICE_CAP_PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="14" viewBox="0 0 24 18" fill="none" aria-hidden="true"><rect x="1.5" y="11.5" width="21" height="4" rx="1.5" fill="#1e293b" stroke="#ffffff" stroke-width="1"/><path d="M4 11.5V6.5C4 4.567 5.567 3 7.5 3H12V11.5H4Z" fill="#ef4444"/><path d="M12 3H16.5C18.433 3 20 4.567 20 6.5V11.5H12V3Z" fill="#2563eb"/><rect x="11" y="2.8" width="2" height="8.9" fill="#0f172a"/><rect x="6" y="5" width="3" height="2" rx="1" fill="#fecaca"/><rect x="15" y="5" width="3" height="2" rx="1" fill="#bfdbfe"/></svg>`;

/**
 * Crisp red & blue police light bar icon for UI lists, popups, and forms.
 */
export const PoliceIcon: React.FC<PoliceIconProps> = ({ className = 'h-4 w-5' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 18"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    {/* Left red police light dome */}
    <path d="M4 11.5V6.5C4 4.567 5.567 3 7.5 3H12V11.5H4Z" fill="#ef4444" />
    {/* Right blue police light dome */}
    <path d="M12 3H16.5C18.433 3 20 4.567 20 6.5V11.5H12V3Z" fill="#2563eb" />
    {/* Center divider */}
    <rect x="11" y="2.8" width="2" height="8.9" fill="#0f172a" />
    {/* Clean inner glass highlights (no outer rays) */}
    <rect x="6" y="5" width="3" height="2" rx="1" fill="#fecaca" />
    <rect x="15" y="5" width="3" height="2" rx="1" fill="#bfdbfe" />
    {/* Dark mounting base */}
    <rect x="1.5" y="11.5" width="21" height="4.2" rx="1.6" fill="#0f172a" />
    <rect x="3.5" y="13.2" width="17" height="0.9" rx="0.45" fill="#475569" />
  </svg>
);
