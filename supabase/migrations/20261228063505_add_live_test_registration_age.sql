alter table public.live_test_registrations
  add column if not exists age smallint;

alter table public.live_test_registrations
  add constraint live_test_registrations_age_check
  check (age is null or age between 16 and 120);
