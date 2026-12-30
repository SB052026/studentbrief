-- Shared test-engine metadata and server-owned attempts.
-- Existing test, question, registration and result rows are preserved.
begin;

alter table public.mock_tests
  add column if not exists mode text not null default 'full',
  add column if not exists exam_name text,
  add column if not exists subject_ids uuid[] not null default '{}',
  add column if not exists topic_ids uuid[] not null default '{}',
  add column if not exists languages text[] not null default array['en']::text[],
  add column if not exists instructions text not null default 'Read every question carefully. Select one answer for each question. You may change your answers before submitting. The test will submit automatically when the timer ends.',
  add column if not exists instructions_locked boolean not null default true;

update public.mock_tests
set mode = case when test_type = 'subject' then 'subject' else 'full' end
where mode = 'full' and test_type = 'subject';

alter table public.mock_tests
  drop constraint if exists mock_tests_mode_check,
  add constraint mock_tests_mode_check check (mode in ('full','subject','topic')),
  drop constraint if exists mock_tests_languages_check,
  add constraint mock_tests_languages_check
    check (cardinality(languages) between 1 and 2 and languages <@ array['en','hi']::text[]);

alter table public.mock_questions
  add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.mock_questions
  drop constraint if exists mock_questions_translations_object_check,
  add constraint mock_questions_translations_object_check check (jsonb_typeof(translations) = 'object');

create or replace view public.guest_mock_questions as
select id, mock_test_id, question, option_a, option_b, option_c, option_d,
       created_at, question_image, option_a_image, option_b_image,
       option_c_image, option_d_image, translations
from public.mock_questions;

alter view public.guest_mock_questions set (security_invoker = true);
grant select (translations) on public.mock_questions to anon, authenticated;
grant select on public.guest_mock_questions to anon, authenticated;

alter table public.live_tests
  add column if not exists exam_name text,
  add column if not exists subject_ids uuid[] not null default '{}',
  add column if not exists languages text[] not null default array['en']::text[],
  add column if not exists instructions text not null default 'Join only at the scheduled start time. Keep the test window open, do not refresh or navigate away, and submit before the server timer expires.',
  add column if not exists instructions_locked boolean not null default true;

alter table public.live_tests
  drop constraint if exists live_tests_languages_check,
  add constraint live_tests_languages_check
    check (cardinality(languages) between 1 and 2 and languages <@ array['en','hi']::text[]);

alter table public.live_questions
  add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.live_questions
  drop constraint if exists live_questions_translations_object_check,
  add constraint live_questions_translations_object_check check (jsonb_typeof(translations) = 'object');

create table if not exists public.live_test_department_map (
  live_test_id uuid not null references public.live_tests(id) on delete cascade,
  job_category_id uuid not null references public.job_categories(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (live_test_id, job_category_id)
);

create table if not exists public.live_test_subject_map (
  live_test_id uuid not null references public.live_tests(id) on delete cascade,
  subject_id uuid not null references public.mock_subjects(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (live_test_id, subject_id)
);

alter table public.live_test_department_map enable row level security;
alter table public.live_test_subject_map enable row level security;
revoke all on public.live_test_department_map, public.live_test_subject_map from public, anon, authenticated;
grant all on public.live_test_department_map, public.live_test_subject_map to service_role;

create table if not exists public.test_engine_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  test_kind text not null check (test_kind in ('mock','live')),
  mock_test_id uuid references public.mock_tests(id) on delete restrict,
  live_test_id uuid references public.live_tests(id) on delete restrict,
  status text not null default 'in_progress' check (status in ('in_progress','submitted','expired')),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  duration_seconds integer,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  total_questions integer not null default 0,
  correct_count integer not null default 0,
  wrong_count integer not null default 0,
  skipped_count integer not null default 0,
  marks_obtained numeric not null default 0,
  max_marks numeric not null default 0,
  created_at timestamptz not null default now(),
  constraint test_engine_attempts_one_test_check check (
    (test_kind = 'mock' and mock_test_id is not null and live_test_id is null)
    or (test_kind = 'live' and live_test_id is not null and mock_test_id is null)
  )
);

create index if not exists test_engine_attempts_user_created_idx
  on public.test_engine_attempts(user_id, created_at desc);
create index if not exists test_engine_attempts_test_status_idx
  on public.test_engine_attempts(test_kind, mock_test_id, live_test_id, status);

alter table public.test_engine_attempts enable row level security;
revoke all on public.test_engine_attempts from public, anon, authenticated;
grant all on public.test_engine_attempts to service_role;

commit;
