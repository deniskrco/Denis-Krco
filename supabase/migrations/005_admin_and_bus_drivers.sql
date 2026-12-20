-- Parkingsabac Admin Mode & Bus Drivers Management
-- Paste into Supabase Dashboard -> SQL Editor and run once.
-- Keeps all public parking, SOS viewing, and live bus viewing 100% open without login.
-- Admin access is granted strictly to authenticated users whose auth.uid() is in public.app_admins.

-- 1. app_admins table (allowlist of Supabase Auth user UUIDs)
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

alter table public.app_admins enable row level security;

-- Self-check policy (non-recursive): authenticated users can only check if THEIR own uid is an admin
drop policy if exists "Users can check own admin status" on public.app_admins;
create policy "Users can check own admin status"
  on public.app_admins
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Prevent any client-side self-promotion into app_admins (manage rows only via SQL Editor / service_role)
revoke insert, update, delete on public.app_admins from anon, authenticated;
grant select on public.app_admins to authenticated;

-- Helper function used safely by RLS policies on other tables
create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.app_admins
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_app_admin() from public;
grant execute on function public.is_app_admin() to anon, authenticated;

-- 2. sos_alerts RLS policies (preserves public read/create while granting verified admins DELETE)
alter table public.sos_alerts enable row level security;

drop policy if exists "Admins can view all SOS alerts" on public.sos_alerts;
create policy "Admins can view all SOS alerts"
  on public.sos_alerts
  for select
  to authenticated
  using (public.is_app_admin());

drop policy if exists "Admins can delete SOS alerts" on public.sos_alerts;
create policy "Admins can delete SOS alerts"
  on public.sos_alerts
  for delete
  to authenticated
  using (public.is_app_admin());

grant delete on public.sos_alerts to authenticated;

-- 3. bus_drivers table (admin-managed shift PINs with instant Active/Disabled toggle)
create table if not exists public.bus_drivers (
  id uuid primary key default gen_random_uuid(),
  driver_name text not null,
  operator text not null check (operator in ('Duga', 'Mačva Express')),
  pin_code text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bus_drivers_operator_active
  on public.bus_drivers (operator, is_active);

alter table public.bus_drivers enable row level security;

-- Lock down direct table access strictly to verified admins (never expose PINs publicly)
revoke all on public.bus_drivers from anon;
grant select, insert, update, delete on public.bus_drivers to authenticated;

drop policy if exists "Admins can manage bus drivers" on public.bus_drivers;
create policy "Admins can manage bus drivers"
  on public.bus_drivers
  for all
  to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());

-- Safe RPC for drivers to check a PIN without exposing the bus_drivers table publicly.
-- Returns TRUE only when the PIN exists and is_active = true.
create or replace function public.verify_bus_driver_pin(
  p_pin text,
  p_operator text default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.bus_drivers
    where is_active = true
      and pin_code = btrim(coalesce(p_pin, ''))
      and (p_operator is null or operator = p_operator)
  );
$$;

revoke all on function public.verify_bus_driver_pin(text, text) from public;
grant execute on function public.verify_bus_driver_pin(text, text) to anon, authenticated;

-- Reload PostgREST schema cache
notify pgrst, 'reload schema';

-- AFTER RUNNING THIS:
-- 1. Create an admin user in Supabase Dashboard -> Authentication -> Users (email + password).
-- 2. Copy that user's UUID and run:
--    insert into public.app_admins (user_id, email)
--    values ('YOUR-AUTH-USER-UUID', 'your-email@example.com')
--    on conflict (user_id) do nothing;
