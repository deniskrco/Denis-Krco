# CurbFree

An open-source, mobile-first Progressive Web App (PWA) for crowdsourced real-time free street parking spots and free parking zones using Google Maps Platform and PostgreSQL.

## Features

- **Interactive Google Map (`@vis.gl/react-google-maps`)**: Live user GPS location beacon and custom `AdvancedMarker` pins.
- **Pin Statuses & Auto-Expiration**:
  - **Free Now (Green)**: Temporary open spaces with a live 45-minute countdown that fades and expires automatically unless re-confirmed.
  - **Always Free (Blue)**: Permanent free parking streets or zones.
  - **Taken (Slate/Red)**: Occupied spots that fade out after 5 minutes.
- **One-Tap Reporting & Updates**: Tap anywhere on the map or click **Mark Free Spot Here** to drop a pin; tap an existing pin to **Confirm Still Free** or **Mark as Taken**.
- **Anti-Spam Protection**: Frictionless anonymous session tokens (`X-Session-Id`) with server-side rate limiting, per-spot confirmation cooldowns, and 15-meter duplicate proximity detection, plus optional Google Sign-In via Firebase Auth.
- **Real-Time Live Sync**: WebSocket server (`/ws`) broadcasts new and updated spots immediately across all connected drivers.
- **Installable PWA**: Configured with `vite-plugin-pwa`, Web App Manifest, offline banner, and Chromium/iOS install UI.

## Project Structure

```
├── server.ts                          # Express API + WebSocket server + Vite dev middleware
├── src/
│   ├── App.tsx                        # Root shell, Google Maps APIProvider, auth & quota handling
│   ├── main.tsx                       # Entry point & global Maps quota/auth failure handlers
│   ├── components/
│   │   ├── ParkingMapView.tsx         # Interactive Google Map, desktop sidebar, mobile controls
│   │   ├── ParkingPin.tsx             # Custom AdvancedMarker pins & GPS location beacon
│   │   ├── CreateSpotSheet.tsx        # Bottom sheet for creating free_now / always_free pins
│   │   ├── SpotDetailSheet.tsx        # Bottom sheet for confirming or marking spots taken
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
│   │   ├── firebase.ts                # Client Firebase Auth helper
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

1. Copy `.env.example` to `.env` and provide `VITE_GOOGLE_MAPS_API_KEY` plus PostgreSQL credentials (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`).
2. Install dependencies: `npm install`
3. Push the Drizzle schema to PostgreSQL: `npx drizzle-kit push --config=src/db/drizzle.config.ts`
4. Start the development server: `npm run dev`
5. For standalone Supabase deployments, run `supabase/migrations/001_initial_schema.sql` in the Supabase SQL Editor.
