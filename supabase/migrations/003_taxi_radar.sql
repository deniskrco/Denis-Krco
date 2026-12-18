-- Parkingsabac: Live Taxi Radar ("Taksi na mapi")
-- Zero movement history: only overwrites the latest coordinates and updated_at per driver_code.
-- No user accounts or paid APIs required.

create extension if not exists "pgcrypto";

-- Owner-only config table storing hashed driver PIN (never readable by anon/authenticated clients)
create table if not exists public.taxi_radar_config (
  id integer primary key check (id = 1),
  driver_pin_hash text not null,
  updated_at timestamptz not null default now()
);

alter table public.taxi_radar_config enable row level security;
revoke all on public.taxi_radar_config from anon, authenticated;

-- Example setup (run in Supabase SQL Editor and replace CHANGE_ME_TAXI_PIN with your private driver PIN):
-- insert into public.taxi_radar_config (id, driver_pin_hash)
-- values (1, crypt('CHANGE_ME_TAXI_PIN', gen_salt('bf')))
-- on conflict (id) do update
--   set driver_pin_hash = excluded.driver_pin_hash,
--       updated_at = now();

-- Single-row-per-driver table (strictly overwrites latest position, never stores location history)
create table if not exists public.taxi_locations (
  driver_code text primary key check (char_length(trim(driver_code)) between 1 and 32),
  association text check (association is null or char_length(association) <= 60),
  phone text not null check (char_length(trim(phone)) between 5 and 32),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create index if not exists idx_taxi_locations_active_updated
  on public.taxi_locations (is_active, updated_at desc);

alter table public.taxi_locations enable row level security;

drop policy if exists "Anyone can view active recent taxis" on public.taxi_locations;

-- Public read access ONLY for active taxis updated within the last 30 minutes
create policy "Anyone can view active recent taxis"
  on public.taxi_locations
  for select
  using (
    is_active = true
    and updated_at > (now() - interval '30 minutes')
  );

-- Direct client writes are blocked; updates go strictly through upsert_taxi_location RPC
revoke insert, update, delete on public.taxi_locations from anon, authenticated;
grant select on public.taxi_locations to anon, authenticated;

-- Secure RPC to activate, refresh (every ~25s), or deactivate ("Van mreže") a taxi driver's position
create or replace function public.upsert_taxi_location(
  p_driver_pin text,
  p_driver_code text,
  p_association text default null,
  p_phone text default '',
  p_lat double precision default null,
  p_lng double precision default null,
  p_is_active boolean default true
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pin_hash text;
  v_clean_code text;
  v_clean_assoc text;
  v_clean_phone text;
begin
  if p_driver_pin is null or char_length(trim(p_driver_pin)) = 0 then
    return false;
  end if;

  select driver_pin_hash
    into v_pin_hash
    from public.taxi_radar_config
   where id = 1;

  if v_pin_hash is null or crypt(trim(p_driver_pin), v_pin_hash) <> v_pin_hash then
    return false;
  end if;

  v_clean_code := upper(left(trim(coalesce(p_driver_code, '')), 32));
  v_clean_assoc := nullif(left(trim(coalesce(p_association, '')), 60), '');
  v_clean_phone := left(trim(coalesce(p_phone, '')), 32);

  if char_length(v_clean_code) < 1 then
    raise exception 'Driver code is required.';
  end if;

  if not coalesce(p_is_active, true) then
    update public.taxi_locations
       set is_active = false,
           updated_at = now()
     where driver_code = v_clean_code;
    return true;
  end if;

  if char_length(v_clean_phone) < 5 then
    raise exception 'Valid phone number is required.';
  end if;

  if p_lat is null or p_lng is null or p_lat < -90 or p_lat > 90 or p_lng < -180 or p_lng > 180 then
    raise exception 'Valid GPS coordinates are required.';
  end if;

  insert into public.taxi_locations (
    driver_code,
    association,
    phone,
    lat,
    lng,
    is_active,
    updated_at
  )
  values (
    v_clean_code,
    v_clean_assoc,
    v_clean_phone,
    p_lat,
    p_lng,
    true,
    now()
  )
  on conflict (driver_code) do update
    set association = excluded.association,
        phone = excluded.phone,
        lat = excluded.lat,
        lng = excluded.lng,
        is_active = true,
        updated_at = now();

  return true;
end;
$$;

grant execute on function public.upsert_taxi_location(text, text, text, text, double precision, double precision, boolean) to anon, authenticated;

-- Enable Supabase Realtime for live taxi radar marker updates
alter publication supabase_realtime add table public.taxi_locations;
