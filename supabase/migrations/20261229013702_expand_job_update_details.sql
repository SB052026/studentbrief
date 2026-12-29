alter table public.jobs
  add column if not exists total_posts integer,
  add column if not exists important_dates jsonb not null default '[]'::jsonb,
  add column if not exists fee_note text,
  add column if not exists age_as_on date,
  add column if not exists age_note text,
  add column if not exists education_qualifications jsonb not null default '[]'::jsonb,
  add column if not exists mode_of_selection text,
  add column if not exists how_to_fill_form text;

alter table public.jobs
  add constraint jobs_total_posts_nonnegative
  check (total_posts is null or total_posts >= 0) not valid;

alter table public.jobs validate constraint jobs_total_posts_nonnegative;
