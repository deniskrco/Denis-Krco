-- CurbFree Open-Source Supabase / PostgreSQL Schema
-- Includes geospatial indexing, 45-minute auto-expiration logic, anti-spam rate limiting, and Realtime support.

create extension if not exists "pgcrypto";

-- 1. Core parking spots table
create table if not exists public.parking_spots (
  id uuid primary key default gen_random_uuid(),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  status text not null default 'free_now' check (status in ('free_now', 'always_free', 'taken')),
  note text not null default '' check (char_length(note) <= 140),
  address_label text not null default '' check (char_length(address_label) <= 160),
  confirm_count integer not null default 1 check (confirm_count >= 1),
  created_by_session text not null,
  created_at timestamptz not null default now(),
  last_confirmed_at timestamptz not null default now(),
  expires_at timestamptz,
  taken_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_parking_spots_status_expires
  on public.parking_spots (status, expires_at);

create index if not exists idx_parking_spots_lat_lng
  on public.parking_spots (lat, lng);

-- 2. Audit & anti-spam event log
create table if not exists public.spot_events (
  id bigint generated always as identity primary key,
  spot_id uuid not null references public.parking_spots(id) on delete cascade,
  session_id text not null,
  action text not null check (action in ('create', 'confirm', 'mark_taken')),
  created_at timestamptz not null default now()
);

create index if not exists idx_spot_events_session_created
  on public.spot_events (session_id, created_at desc);

-- 3. Automatic 45-minute expiration & timestamp maintenance trigger
create or replace function public.handle_parking_spot_timestamps()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();

  if new.status = 'free_now' then
    if tg_op = 'INSERT' or old.status is distinct from 'free_now' or new.last_confirmed_at is distinct from old.last_confirmed_at then
      new.last_confirmed_at := coalesce(new.last_confirmed_at, now());
      new.expires_at := new.last_confirmed_at + interval '45 minutes';
      new.taken_at := null;
    end if;
  elsif new.status = 'always_free' then
    new.expires_at := null;
    new.taken_at := null;
  elsif new.status = 'taken' then
    new.taken_at := coalesce(new.taken_at, now());
    new.expires_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_parking_spot_timestamps on public.parking_spots;
create trigger trg_parking_spot_timestamps
  before insert or update on public.parking_spots
  for each row
  execute function public.handle_parking_spot_timestamps();

-- 4. Active spots view (excludes expired free_now spots & taken spots older than 5 minutes)
create or replace view public.active_parking_spots as
select *
from public.parking_spots
where
  status = 'always_free'
  or (status = 'free_now' and (expires_at is null or expires_at > now()))
  or (status = 'taken' and taken_at > now() - interval '5 minutes');

-- 5. Anti-spam rate-limit helper for RPC / RLS
create or replace function public.check_session_rate_limit(p_session_id text, p_max_events integer default 6)
returns boolean
language sql
stable
as $$
  select count(*) < p_max_events
  from public.spot_events
  where session_id = p_session_id
    and created_at > now() - interval '10 minutes';
$$;

-- 6. Enable Supabase Realtime & Row-Level Security
alter table public.parking_spots enable row level security;

create policy "Anyone can view active parking spots"
  on public.parking_spots
  for select
  using (true);

create policy "Anonymous sessions can report spots"
  on public.parking_spots
  for insert
  with check (char_length(created_by_session) >= 16 and public.check_session_rate_limit(created_by_session, 6));

create policy "Anonymous sessions can update spot status"
  on public.parking_spots
  for update
  using (true)
  with check (status in ('free_now', 'always_free', 'taken'));

-- Add table to Supabase Realtime publication
alter publication supabase_realtime add table public.parking_spots;
