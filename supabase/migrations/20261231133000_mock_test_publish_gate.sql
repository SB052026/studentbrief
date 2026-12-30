begin;

alter table public.mock_tests
  add column if not exists is_published boolean not null default false;

commit;
