-- CurbFree Supabase PostgreSQL Schema
-- Matches public.parking_spots (id, lat, lng, title, description, is_free, status, confirmations, created_at, updated_at)

create extension if not exists "pgcrypto";

create table if not exists public.parking_spots (
  id uuid primary key default gen_random_uuid(),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  title text not null default '' check (char_length(title) <= 80),
  description text not null default '' check (char_length(description) <= 240),
  is_free boolean not null default true,
  status text not null default 'free_now' check (
    status in ('free_now', 'always_free', 'taken', 'do_not_park', 'no_parking', 'roadworks', 'police')
  ),
  zone text not null default 'free' check (zone in ('free', 'red', 'yellow', 'green')),
  confirmations integer not null default 1 check (confirmations >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
    and status in ('free_now', 'always_free', 'do_not_park', 'no_parking', 'roadworks', 'police')
  );

create policy "Anyone can update parking spot status"
  on public.parking_spots
  for update
  using (true)
  with check (
    status in ('free_now', 'always_free', 'taken', 'do_not_park', 'no_parking', 'roadworks', 'police')
  );

-- Enable Supabase Realtime for live pin updates
alter publication supabase_realtime add table public.parking_spots;
