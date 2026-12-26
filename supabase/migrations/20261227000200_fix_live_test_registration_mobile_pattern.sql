alter table public.live_test_registrations drop constraint if exists live_test_registrations_mobile_check;
alter table public.live_test_registrations add constraint live_test_registrations_mobile_check
  check (mobile ~ '^\+91[6-9][0-9]{9}$');
