# CurbFree

An open-source, mobile-first Progressive Web App (PWA) for crowdsourced real-time free street parking spots and free parking zones using **Leaflet + OpenStreetMap** (zero map API keys required) and PostgreSQL.

## Features

- **Interactive OpenStreetMap (`leaflet` + `react-leaflet`)**: Free OpenStreetMap tiles centered by default on Šabac, Serbia (`[44.7553, 19.6923]`), live user GPS beacon, and custom `L.divIcon` pins with interactive popups.
- **Pin Statuses & Auto-Expiration**:
  - **Free Now (Green)**: Temporary open spaces with a live 45-minute countdown that fades and expires automatically unless re-confirmed.
  - **Always Free (Blue)**: Permanent free parking streets or zones.
  - **Taken (Slate/Red)**: Occupied spots that fade out after 5 minutes.
- **One-Tap Reporting & Updates**: Tap anywhere on the map or click **Mark Free Spot Here** to drop a pin; tap an existing pin to open its popup and click **Confirm Free** or **Mark Taken**.
- **Anti-Spam Protection**: Frictionless anonymous session tokens (`X-Session-Id`) with server-side rate limiting, per-spot confirmation cooldowns, and 15-meter duplicate proximity detection, plus optional Google Sign-In via Firebase Auth.
- **Real-Time Live Sync**: WebSocket server (`/ws`) broadcasts new and updated spots immediately across all connected drivers.
- **Installable PWA**: Configured with `vite-plugin-pwa`, Web App Manifest, offline banner, and Chromium/iOS install UI.

## Project Structure

```
├── server.ts                          # Express API + WebSocket server + Vite dev middleware
├── src/
│   ├── App.tsx                        # Root shell, navigation header, auth & PWA prompt
│   ├── main.tsx                       # Entry point & Leaflet CSS import
│   ├── components/
│   │   ├── ParkingMapView.tsx         # Interactive Leaflet map, desktop sidebar, mobile controls
│   │   ├── ParkingPin.tsx             # Custom L.divIcon pins, GPS beacon, draft pin & popups
│   │   ├── CreateSpotSheet.tsx        # Bottom sheet for creating free_now / always_free pins
│   │   ├── PWAInstallButton.tsx       # Chromium & iOS home-screen install UI
│   │   └── OfflineIndicator.tsx       # Connectivity state banner
│   ├── db/
│   │   ├── schema.ts                  # Drizzle PostgreSQL schema (users, parking_spots, spot_events)
│   │   ├── index.ts                   # pg.Pool connection setup
│   │   ├── drizzle.config.ts          # Drizzle Kit config
│   │   ├── spots.ts                   # Spot queries, 45m TTL filtering, and rate limiting
│   │   └── users.ts                   # Atomic user upsert & contributor stats
│   ├── hooks/
│   │   ├── useParkingSpots.ts         # REST hydration + WebSocket live sync + TTL ticker
│   │   ├── usePWAInstall.ts           # beforeinstallprompt & standalone detection
│   │   └── useOnlineStatus.ts         # Network connectivity state
│   ├── lib/
│   │   ├── firebase.ts                # Client Firebase Auth helper (env-based)
│   │   └── firebase-admin.ts          # Server Firebase ID token verification
│   ├── middleware/
│   │   └── auth.ts                    # Optional & required Bearer token middleware
│   ├── types/
│   │   └── parking.ts                 # Shared TypeScript interfaces
│   └── utils/
│       └── session.ts                 # Anonymous session token & Haversine distance helpers
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql     # Standalone Supabase PostgreSQL + Realtime + RLS migration
└── public/                            # PWA icons (SVG + 192/512/maskable/Apple touch PNGs)
```

## Setup

1. Copy `.env.example` to `.env` and configure PostgreSQL credentials (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`) and optional `VITE_FIREBASE_*` keys for Google Sign-In. No map API keys are needed.
2. Install dependencies: `npm install`
3. Push the Drizzle schema to PostgreSQL: `npx drizzle-kit push --config=src/db/drizzle.config.ts`
4. Start the development server: `npm run dev`
5. For standalone Supabase deployments, run `supabase/migrations/001_initial_schema.sql` in the Supabase SQL Editor.
