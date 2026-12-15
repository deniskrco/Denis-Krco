-- Privacy-first SOS / License Plate Alert table (hardened with owner_proof_hash)
-- Raw license plates are NEVER stored; only 64-character lowercase SHA-256 hex hashes.

create extension if not exists "pgcrypto";

create table if not exists public.sos_alerts (
  id uuid primary key default gen_random_uuid(),
  plate_hash text not null check (plate_hash ~ '^[a-f0-9]{64}$'),
  owner_proof_hash text not null check (owner_proof_hash ~ '^[a-f0-9]{64}$'),
  message_text text not null check (char_length(message_text) between 1 and 160),
  location_hint text check (location_hint is null or char_length(location_hint) <= 120),
  status text not null default 'active' check (status in ('active', 'acknowledged', 'resolved')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '4 hours')
);

alter table public.sos_alerts
  add column if not exists owner_proof_hash text;

create index if not exists idx_sos_alerts_active_expires
  on public.sos_alerts (expires_at desc, created_at desc);

create index if not exists idx_sos_alerts_plate_hash
  on public.sos_alerts (plate_hash);

alter table public.sos_alerts enable row level security;

-- Drop legacy overly permissive policies if upgrading
drop policy if exists "Anyone can view active SOS alerts" on public.sos_alerts;
drop policy if exists "Anyone can create hashed SOS alerts" on public.sos_alerts;
drop policy if exists "Anyone can update SOS alert status" on public.sos_alerts;

-- Public read policy (column-restricted below so owner_proof_hash is never exposed)
create policy "Anyone can view active SOS alerts"
  on public.sos_alerts
  for select
  using (true);

create policy "Anyone can create hashed SOS alerts"
  on public.sos_alerts
  for insert
  with check (
    plate_hash ~ '^[a-f0-9]{64}$'
    and owner_proof_hash ~ '^[a-f0-9]{64}$'
    and char_length(message_text) between 1 and 160
    and (location_hint is null or char_length(location_hint) <= 120)
  );

-- Restrict column-level SELECT so owner_proof_hash is never readable by anon/authenticated clients
revoke select on public.sos_alerts from anon, authenticated;
grant select (id, plate_hash, message_text, location_hint, status, created_at, expires_at)
  on public.sos_alerts to anon, authenticated;

-- Public view exposing only active, non-sensitive alert fields (never owner_proof_hash)
create or replace view public.active_sos_alerts_public as
select
  id,
  plate_hash,
  message_text,
  location_hint,
  status,
  created_at,
  expires_at
from public.sos_alerts
where status in ('active', 'acknowledged')
  and expires_at > now();

grant select on public.active_sos_alerts_public to anon, authenticated;

-- Verified owner-only RPC to acknowledge or resolve an SOS alert
create or replace function public.respond_to_sos_alert(
  p_alert_id uuid,
  p_owner_proof_hash text,
  p_new_status text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated_id uuid;
begin
  if p_new_status not in ('acknowledged', 'resolved') then
    return false;
  end if;

  if p_owner_proof_hash is null or p_owner_proof_hash !~ '^[a-f0-9]{64}$' then
    return false;
  end if;

  update public.sos_alerts
  set status = p_new_status
  where id = p_alert_id
    and owner_proof_hash = lower(p_owner_proof_hash)
    and expires_at > now()
    and status <> 'resolved'
  returning id into v_updated_id;

  return v_updated_id is not null;
end;
$$;

grant execute on function public.respond_to_sos_alert(uuid, text, text) to anon, authenticated;

alter publication supabase_realtime add table public.sos_alerts;
