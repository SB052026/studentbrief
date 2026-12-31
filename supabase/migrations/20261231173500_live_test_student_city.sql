-- Store the city supplied during Live Test registration.
-- Existing registrations are preserved; their city remains NULL when it was never collected.
alter table public.live_test_registrations
  add column if not exists city text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'live_test_registrations_city_check'
      and conrelid = 'public.live_test_registrations'::regclass
  ) then
    alter table public.live_test_registrations
      add constraint live_test_registrations_city_check
      check (city is null or char_length(btrim(city)) between 2 and 100);
  end if;
end
$$;
