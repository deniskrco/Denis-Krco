-- Database-level anti-spam protection: 30-minute cooldown per normalized plate_hash
-- Safe to run once in Supabase SQL Editor (does not create any new tables or change RLS).

create index if not exists idx_sos_alerts_plate_hash_created_at
  on public.sos_alerts (plate_hash, created_at desc);

create or replace function public.enforce_sos_plate_cooldown()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last_created timestamptz;
  v_remaining_mins integer;
begin
  select created_at
    into v_last_created
  from public.sos_alerts
  where plate_hash = new.plate_hash
    and created_at >= (now() - interval '30 minutes')
  order by created_at desc
  limit 1;

  if v_last_created is not null then
    v_remaining_mins := greatest(
      1,
      ceil(extract(epoch from ((v_last_created + interval '30 minutes') - now())) / 60.0)::integer
    );
    raise exception using
      errcode = 'P0001',
      message = format(
        'SOS_PLATE_COOLDOWN:%s:Za ovu tablicu je već poslato SOS obaveštenje. Pokušajte ponovo za %s min.',
        v_remaining_mins,
        v_remaining_mins
      );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_sos_plate_cooldown on public.sos_alerts;

create trigger trg_enforce_sos_plate_cooldown
  before insert on public.sos_alerts
  for each row
  execute function public.enforce_sos_plate_cooldown();

notify pgrst, 'reload schema';
