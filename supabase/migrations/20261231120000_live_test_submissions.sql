begin;

create table if not exists public.live_test_submissions (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.live_test_registrations(id) on delete cascade,
  live_test_id uuid not null references public.live_tests(id) on delete restrict,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  total_questions integer not null default 0 check (total_questions >= 0),
  correct_count integer not null default 0 check (correct_count >= 0),
  wrong_count integer not null default 0 check (wrong_count >= 0),
  skipped_count integer not null default 0 check (skipped_count >= 0),
  submitted_at timestamptz not null default now(),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  unique (registration_id, live_test_id)
);

alter table public.live_test_submissions enable row level security;
revoke all on public.live_test_submissions from public, anon, authenticated;
grant all on public.live_test_submissions to service_role;

create index if not exists live_test_submissions_test_submitted_idx
  on public.live_test_submissions(live_test_id, submitted_at desc);

commit;
