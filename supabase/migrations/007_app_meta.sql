-- Parkingsabac: public.app_meta table for data freshness verification & global live bus toggle
-- Uses public.app_admins directly in RLS policies (no is_app_admin() helper dependency).

create table if not exists public.app_meta (
  key text primary key,
  value text,
  verified_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Ensure columns exist if app_meta was created earlier without value or updated_at
alter table public.app_meta add column if not exists value text;
alter table public.app_meta add column if not exists verified_at timestamptz;
alter table public.app_meta add column if not exists updated_at timestamptz not null default now();

-- Seed default keys safely (idempotent)
insert into public.app_meta (key, value)
values
  ('bus_tracking_disabled', 'false'),
  ('bus_schedule', null),
  ('taxi_list', null)
on conflict (key) do nothing;

alter table public.app_meta enable row level security;

-- Public read access for all visitors (anon + authenticated)
drop policy if exists "Anyone can read app_meta" on public.app_meta;
create policy "Anyone can read app_meta"
  on public.app_meta
  for select
  to anon, authenticated
  using (true);

-- Write access strictly limited to users listed in public.app_admins
drop policy if exists "Admins can insert app_meta" on public.app_meta;
create policy "Admins can insert app_meta"
  on public.app_meta
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.app_admins a
      where a.user_id = auth.uid()
    )
  );

drop policy if exists "Admins can update app_meta" on public.app_meta;
create policy "Admins can update app_meta"
  on public.app_meta
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.app_admins a
      where a.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.app_admins a
      where a.user_id = auth.uid()
    )
  );

revoke all on public.app_meta from anon;
grant select on public.app_meta to anon, authenticated;
grant insert, update on public.app_meta to authenticated;

notify pgrst, 'reload schema';
