-- Parkingsabac: Live City Bus Locations (Supabase persistence + Realtime + 10s polling)
-- Overwrites only the latest position per active bus_id (no movement history stored).
-- Public visitors (anon + authenticated) can read active buses updated within the last 3 minutes.
-- Writes are strictly gated through public.upsert_bus_location(...) which verifies the driver's active PIN in public.bus_drivers.

create table if not exists public.bus_locations (
  bus_id text primary key check (char_length(btrim(bus_id)) between 1 and 64),
  operator text not null check (operator in ('Duga', 'Mačva Express')),
  line_id text not null check (char_length(btrim(line_id)) between 1 and 64),
  line_code text not null check (char_length(btrim(line_code)) between 1 and 24),
  line_name text not null check (char_length(btrim(line_name)) between 1 and 120),
  direction text not null default 'outbound' check (direction in ('outbound', 'departure', 'return')),
  lat double precision not null check (lat between 44.65 and 44.85),
  lng double precision not null check (lng between 19.55 and 19.85),
  heading double precision not null default 0,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create index if not exists idx_bus_locations_active_updated
  on public.bus_locations (is_active, updated_at desc);

alter table public.bus_locations enable row level security;

-- Public read access for all visitors (anon + authenticated) for active buses updated in the last 3 minutes
drop policy if exists "Anyone can view active recent buses" on public.bus_locations;
create policy "Anyone can view active recent buses"
  on public.bus_locations
  for select
  to anon, authenticated
  using (
    is_active = true
    and updated_at > (now() - interval '3 minutes')
  );

-- Optional admin cleanup policy
drop policy if exists "Admins can delete bus locations" on public.bus_locations;
create policy "Admins can delete bus locations"
  on public.bus_locations
  for delete
  to authenticated
  using (public.is_app_admin());

-- Direct client writes are blocked; driver GPS updates go through upsert_bus_location RPC
revoke insert, update, delete on public.bus_locations from anon, authenticated;
grant select on public.bus_locations to anon, authenticated;
grant delete on public.bus_locations to authenticated;

-- Secure RPC to start, update, or stop a bus driver's live location using their active PIN in public.bus_drivers
create or replace function public.upsert_bus_location(
  p_driver_pin text,
  p_bus_id text,
  p_operator text default null,
  p_line_id text default '',
  p_line_code text default '',
  p_line_name text default '',
  p_direction text default 'outbound',
  p_lat double precision default null,
  p_lng double precision default null,
  p_heading double precision default 0,
  p_is_active boolean default true
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_pin text;
  v_clean_bus_id text;
  v_driver_operator text;
  v_clean_direction text;
  v_clean_line_id text;
  v_clean_line_code text;
  v_clean_line_name text;
begin
  v_clean_pin := btrim(coalesce(p_driver_pin, ''));
  if char_length(v_clean_pin) = 0 then
    return false;
  end if;

  select operator
    into v_driver_operator
    from public.bus_drivers
   where is_active = true
     and pin_code = v_clean_pin
     and (p_operator is null or operator = p_operator)
   limit 1;

  if v_driver_operator is null then
    return false;
  end if;

  v_clean_bus_id := left(btrim(coalesce(p_bus_id, '')), 64);
  if char_length(v_clean_bus_id) = 0 then
    raise exception 'bus_id is required.';
  end if;

  -- Mark shift as stopped
  if not coalesce(p_is_active, true) then
    update public.bus_locations
       set is_active = false,
           updated_at = now()
     where bus_id = v_clean_bus_id
       and operator = v_driver_operator;
    return true;
  end if;

  if p_lat is null or p_lng is null
     or p_lat < 44.65 or p_lat > 44.85
     or p_lng < 19.55 or p_lng > 19.85 then
    raise exception 'GPS coordinates must be within Šabac bounds.';
  end if;

  v_clean_line_id := left(btrim(coalesce(p_line_id, '')), 64);
  v_clean_line_code := left(btrim(coalesce(p_line_code, '')), 24);
  v_clean_line_name := left(btrim(coalesce(p_line_name, '')), 120);
  if char_length(v_clean_line_id) = 0 or char_length(v_clean_line_code) = 0 then
    raise exception 'Line metadata is required.';
  end if;

  v_clean_direction := case
    when p_direction in ('outbound', 'departure', 'return') then p_direction
    else 'outbound'
  end;

  insert into public.bus_locations (
    bus_id,
    operator,
    line_id,
    line_code,
    line_name,
    direction,
    lat,
    lng,
    heading,
    is_active,
    updated_at
  )
  values (
    v_clean_bus_id,
    v_driver_operator,
    v_clean_line_id,
    v_clean_line_code,
    case when char_length(v_clean_line_name) > 0 then v_clean_line_name else v_clean_line_code end,
    v_clean_direction,
    p_lat,
    p_lng,
    coalesce(p_heading, 0),
    true,
    now()
  )
  on conflict (bus_id) do update
    set operator = excluded.operator,
        line_id = excluded.line_id,
        line_code = excluded.line_code,
        line_name = excluded.line_name,
        direction = excluded.direction,
        lat = excluded.lat,
        lng = excluded.lng,
        heading = excluded.heading,
        is_active = true,
        updated_at = now();

  return true;
end;
$$;

revoke all on function public.upsert_bus_location(
  text, text, text, text, text, text, text, double precision, double precision, double precision, boolean
) from public;
grant execute on function public.upsert_bus_location(
  text, text, text, text, text, text, text, double precision, double precision, double precision, boolean
) to anon, authenticated;

-- Enable Supabase Realtime for live cross-window bus updates (idempotent)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'bus_locations'
     ) then
    alter publication supabase_realtime add table public.bus_locations;
  end if;
end $$;

notify pgrst, 'reload schema';
