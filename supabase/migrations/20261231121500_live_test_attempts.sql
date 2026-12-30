begin;

create table if not exists public.live_test_attempts (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.live_test_registrations(id) on delete cascade,
  live_test_id uuid not null references public.live_tests(id) on delete restrict,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (registration_id, live_test_id)
);

alter table public.live_test_attempts enable row level security;
revoke all on public.live_test_attempts from public, anon, authenticated;
grant all on public.live_test_attempts to service_role;

commit;
