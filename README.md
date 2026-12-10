# CurbFree

An open-source, mobile-first Progressive Web App (PWA) for crowdsourced real-time free street parking spots and free parking zones using **Leaflet + OpenStreetMap** (zero map API keys required) and **Supabase** (`@supabase/supabase-js` + Supabase Realtime).

## Features

- **Interactive OpenStreetMap (`leaflet` + `react-leaflet`)**: Free OpenStreetMap tiles centered by default on Šabac, Serbia (`[44.7553, 19.6923]`), live user GPS beacon, and custom `L.divIcon` pins with interactive popups.
- **Pin Statuses & Auto-Expiration**:
  - **Free Now (Green)**: Temporary open spaces with a live 45-minute countdown from `updated_at` that fades and expires automatically unless re-confirmed.
  - **Always Free (Blue)**: Permanent free parking streets or zones.
  - **Taken (Slate/Red)**: Occupied spots that fade out after 5 minutes.
- **One-Tap Reporting & Updates**: Tap anywhere on the map or click **Mark Free Spot Here** to drop a pin; tap an existing pin to open its popup and click **Confirm Free** or **Mark Taken**.
- **Anti-Spam Protection**: Client-side rate limiting, per-spot confirmation cooldowns, and 15-meter duplicate proximity detection.
- **Real-Time Live Sync**: Direct Supabase Realtime (`postgres_changes` on `public.parking_spots`) with a 30-second background polling sync.
- **Installable PWA**: Configured with `vite-plugin-pwa`, Web App Manifest, offline banner, and Chromium/iOS install UI.

## Supabase Schema (`public.parking_spots`)

`id`, `lat`, `lng`, `title`, `description`, `is_free`, `status`, `confirmations`, `created_at`, `updated_at`

## Setup

1. Run `supabase/migrations/001_initial_schema.sql` in your Supabase SQL Editor to create `public.parking_spots`, RLS policies, and Realtime publication.
2. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (plus optional `VITE_FIREBASE_*` keys for Google Sign-In).
3. Install dependencies: `npm install`
4. Start the development server: `npm run dev` or build the static bundle with `npm run build`.
