alter table public.careers
  add column if not exists company_name text,
  add column if not exists work_items text[] not null default '{}',
  add column if not exists eligibility text[] not null default '{}',
  add column if not exists education text[] not null default '{}';
create table if not exists public.career_settings (
  id boolean primary key default true check (id),
  company_info text not null default '',
  company_info_locked boolean not null default false,
  company_info_visible boolean not null default true,
  work_options jsonb not null default '["Content writing","Research","Social media management","Teaching","Sales","Customer support"]'::jsonb,
  eligibility_options jsonb not null default '["Age 18+","Men","Women"]'::jsonb,
  education_options jsonb not null default '["8th Pass","10th Pass","12th Pass","Graduation","Diploma"]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.career_settings enable row level security;
insert into public.career_settings (id) values (true) on conflict (id) do nothing;
create table if not exists public.career_applications (
  id uuid primary key default gen_random_uuid(),
  career_id uuid not null references public.careers(id) on delete cascade,
  applicant_name text not null check (char_length(btrim(applicant_name)) between 2 and 100),
  mobile text not null check (mobile ~ '^[+]?[0-9]{10,15}$'),
  email text not null check (char_length(email) <= 254),
  skills text not null default '' check (char_length(skills) <= 2000),
  city text not null check (char_length(city) between 1 and 120),
  experience text not null default '' check (char_length(experience) <= 200),
  resume_path text,
  status text not null default 'Pending' check (status in ('Pending','Shortlisted','Rejected')),
  created_at timestamptz not null default now()
);
create index if not exists career_applications_career_created_idx on public.career_applications (career_id, created_at desc);
alter table public.career_applications enable row level security;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('career-resumes', 'career-resumes', false, 5242880, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['application/pdf'];