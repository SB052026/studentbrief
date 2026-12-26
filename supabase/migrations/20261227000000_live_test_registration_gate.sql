create table if not exists public.live_test_registrations (
 id uuid primary key default gen_random_uuid(),
 name text not null check (char_length(btrim(name)) between 2 and 100),
 mobile text not null check (mobile ~ '^\\+91[6-9][0-9]{9}$'),
 age_verified boolean not null default false check (age_verified is true),
 device_token_hash text not null unique check (device_token_hash ~ '^[a-f0-9]{64}$'),
 test_start_at timestamptz not null,
 registered_at timestamptz not null default now(),
 constraint live_test_registrations_mobile_per_test unique (mobile,test_start_at)
);
alter table public.live_test_registrations enable row level security;
revoke all on table public.live_test_registrations from anon, authenticated;
grant select, insert on table public.live_test_registrations to anon, authenticated;
create policy live_test_registrations_insert_before_start on public.live_test_registrations for insert to anon,authenticated with check (
 char_length(btrim(name)) between 2 and 100 and mobile ~ '^\\+91[6-9][0-9]{9}$' and age_verified is true
 and exists(select 1 from public.live_test_schedule s where s.id=1 and s.is_enabled is true and s.start_at=live_test_registrations.test_start_at and now()<s.start_at)
);
create policy live_test_registrations_select_own_device on public.live_test_registrations for select to anon,authenticated using (
 device_token_hash=(select coalesce(current_setting('request.headers',true)::json->>'x-live-test-registration-hash',''))
);
create policy live_test_registrations_admin_read on public.live_test_registrations for select to authenticated using ((select private.is_admin()));
