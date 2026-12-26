import React from 'react';

// Pure inline SVG shield logo for "Saobraćaj Šabac Uživo":
// Dark-navy shield with Šabac fortress battlements, Sava river wave, and perspective road.
// 0 external PNG dependencies.
export const APP_LOGO_SVG_MARKUP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" role="img" aria-label="Saobraćaj Šabac Uživo"><defs><linearGradient id="ssu-shield" x1="10" y1="4" x2="54" y2="60" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1e3a8a"/><stop offset="1" stop-color="#0f172a"/></linearGradient><clipPath id="ssu-clip"><path d="M32 5.5 53 13v16.2c0 14.3-9 24.4-21 29.3-12-4.9-21-15-21-29.3V13L32 5.5Z"/></clipPath></defs><path d="M32 3 56 11.5v17.8C56 45 45.8 56.2 32 61.5 18.2 56.2 8 45 8 29.3V11.5L32 3Z" fill="url(#ssu-shield)" stroke="#38bdf8" stroke-width="2.2" stroke-linejoin="round"/><g clip-path="url(#ssu-clip)"><rect x="17" y="19" width="30" height="16" fill="#e2e8f0"/><path d="M17 19v-5h4.5v2.5h3V14h4v2.5h7V14h4v2.5h3V14H47v5H17Z" fill="#f8fafc"/><path d="M27.5 34v-7a4.5 4.5 0 0 1 9 0v7h-9Z" fill="#0f172a"/><rect x="20.5" y="22.5" width="3.5" height="5" rx="1.75" fill="#1e3a8a"/><rect x="40" y="22.5" width="3.5" height="5" rx="1.75" fill="#1e3a8a"/><path d="M7 36.5c8-4.2 16 4.2 25 0s17-4.2 25 0V45H7v-8.5Z" fill="#0284c7"/><path d="M7 34.5c8-3.8 16 3.8 25 0s17-3.8 25 0v4.2c-8-3.8-17 3.8-25 0s-17-3.8-25 0v-4.2Z" fill="#38bdf8"/><path d="M27.5 39.2 10 61h44L36.5 39.2h-9Z" fill="#0f172a"/><path d="M27.5 39.2 14.5 61M36.5 39.2 49.5 61" stroke="#f8fafc" stroke-width="2.2" stroke-linecap="round"/><path d="M32 42v3.5M32 49v4M32 56.5V61" stroke="#facc15" stroke-width="2.4" stroke-linecap="round"/></g></svg>`;

export const APP_LOGO_SVG_DATA_URI = `data:image/svg+xml,${encodeURIComponent(APP_LOGO_SVG_MARKUP)}`;

interface AppLogoProps {
  className?: string;
  title?: string;
}

export const AppLogo: React.FC<AppLogoProps> = ({
  className = 'h-9 w-9 shrink-0',
  title = 'Saobraćaj Šabac Uživo',
}) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label={title}
  >
    <defs>
      <linearGradient id="ssu-shield-ui" x1="10" y1="4" x2="54" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#1e3a8a" />
        <stop offset="1" stopColor="#0f172a" />
      </linearGradient>
      <clipPath id="ssu-clip-ui">
        <path d="M32 5.5 53 13v16.2c0 14.3-9 24.4-21 29.3-12-4.9-21-15-21-29.3V13L32 5.5Z" />
      </clipPath>
    </defs>
    <path
      d="M32 3 56 11.5v17.8C56 45 45.8 56.2 32 61.5 18.2 56.2 8 45 8 29.3V11.5L32 3Z"
      fill="url(#ssu-shield-ui)"
      stroke="#38bdf8"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <g clipPath="url(#ssu-clip-ui)">
      {/* Fortress silhouette */}
      <rect x="17" y="19" width="30" height="16" fill="#e2e8f0" />
      <path d="M17 19v-5h4.5v2.5h3V14h4v2.5h7V14h4v2.5h3V14H47v5H17Z" fill="#f8fafc" />
      <path d="M27.5 34v-7a4.5 4.5 0 0 1 9 0v7h-9Z" fill="#0f172a" />
      <rect x="20.5" y="22.5" width="3.5" height="5" rx="1.75" fill="#1e3a8a" />
      <rect x="40" y="22.5" width="3.5" height="5" rx="1.75" fill="#1e3a8a" />
      {/* Sava river wave */}
      <path d="M7 36.5c8-4.2 16 4.2 25 0s17-4.2 25 0V45H7v-8.5Z" fill="#0284c7" />
      <path
        d="M7 34.5c8-3.8 16 3.8 25 0s17-3.8 25 0v4.2c-8-3.8-17 3.8-25 0s-17-3.8-25 0v-4.2Z"
        fill="#38bdf8"
      />
      {/* Perspective road */}
      <path d="M27.5 39.2 10 61h44L36.5 39.2h-9Z" fill="#0f172a" />
      <path
        d="M27.5 39.2 14.5 61M36.5 39.2 49.5 61"
        stroke="#f8fafc"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M32 42v3.5M32 49v4M32 56.5V61"
        stroke="#facc15"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>
  </svg>
);
