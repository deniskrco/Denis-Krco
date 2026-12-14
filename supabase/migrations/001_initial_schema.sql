-- CurbFree / Parkingsabac Supabase PostgreSQL Schema
-- Matches public.parking_spots (id, lat, lng, title, description, is_free, status, venue_name, capacity, available_spots, access_note, confirmations, created_at, updated_at)

create extension if not exists "pgcrypto";

create table if not exists public.parking_spots (
  id uuid primary key default gen_random_uuid(),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  title text not null default '' check (char_length(title) <= 80),
  description text not null default '' check (char_length(description) <= 240),
  is_free boolean not null default true,
  status text not null default 'free_now' check (
    status in ('free_now', 'always_free', 'venue_parking', 'taken', 'do_not_park', 'no_parking', 'roadworks', 'police')
  ),
  zone text,
  venue_name text,
  capacity integer check (capacity is null or capacity >= 1),
  available_spots integer check (available_spots is null or available_spots >= 0),
  access_note text,
  venue_pin text,
  daily_offer text,
  confirmations integer not null default 1 check (confirmations >= 1),
  confirmations_count integer not null default 1 check (confirmations_count >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe column additions for existing deployments
alter table public.parking_spots add column if not exists venue_name text;
alter table public.parking_spots add column if not exists capacity integer;
alter table public.parking_spots add column if not exists available_spots integer;
alter table public.parking_spots add column if not exists access_note text;
alter table public.parking_spots add column if not exists venue_pin text;
alter table public.parking_spots add column if not exists daily_offer text;
alter table public.parking_spots add column if not exists confirmations_count integer default 1;

create index if not exists idx_parking_spots_updated_at
  on public.parking_spots (updated_at desc);

create index if not exists idx_parking_spots_lat_lng
  on public.parking_spots (lat, lng);

-- Enable Row-Level Security & public policies for anonymous crowdsourced reporting
alter table public.parking_spots enable row level security;

create policy "Anyone can view parking spots"
  on public.parking_spots
  for select
  using (true);

create policy "Anyone can report parking spots"
  on public.parking_spots
  for insert
  with check (
    lat between -90 and 90
    and lng between -180 and 180
    and status in ('free_now', 'always_free', 'venue_parking', 'taken', 'do_not_park', 'no_parking', 'roadworks', 'police')
  );

create policy "Anyone can update parking spot status"
  on public.parking_spots
  for update
  using (true)
  with check (
    status in ('free_now', 'always_free', 'venue_parking', 'taken', 'do_not_park', 'no_parking', 'roadworks', 'police')
  );

-- Enable Supabase Realtime for live pin updates
alter publication supabase_realtime add table public.parking_spots;
