-- Fix HTTP 401 (42501: permission denied for table sos_alerts) on GET /rest/v1/active_sos_alerts_public
-- Preserves owner_proof_hash privacy by granting column-level SELECT only on the 7 public columns.

alter table public.sos_alerts enable row level security;

-- Keep SELECT policy compatible with both active_sos_alerts_public and sender status tracking (fetchSosAlertsByIds)
drop policy if exists "Anyone can view active SOS alerts" on public.sos_alerts;
create policy "Anyone can view active SOS alerts"
  on public.sos_alerts
  for select
  to anon, authenticated
  using (true);

-- Explicitly restore column-level SELECT on non-sensitive columns only (never owner_proof_hash)
revoke select on public.sos_alerts from anon, authenticated;
grant select (id, plate_hash, message_text, location_hint, status, created_at, expires_at)
  on public.sos_alerts to anon, authenticated;

-- Recreate public view with security_invoker = true (compatible with column-level SELECT grants above)
-- Filters strictly to active/acknowledged unexpired rows and excludes owner_proof_hash.
create or replace view public.active_sos_alerts_public
with (security_invoker = true) as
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

-- Reload PostgREST schema cache immediately
notify pgrst, 'reload schema';
