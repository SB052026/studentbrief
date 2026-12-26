create table if not exists public.result_category_exam_category_map (
  result_category_id uuid not null references public.result_categories(id) on delete restrict,
  job_category_id uuid not null references public.job_categories(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (result_category_id, job_category_id)
);

create index if not exists result_category_exam_category_map_job_idx
  on public.result_category_exam_category_map (job_category_id);

alter table public.result_category_exam_category_map enable row level security;

revoke all on table public.result_category_exam_category_map from anon, authenticated;
grant select, insert, update, delete on table public.result_category_exam_category_map to authenticated;

create policy "Admins can manage result exam category mappings"
  on public.result_category_exam_category_map
  for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

insert into public.result_category_exam_category_map (result_category_id, job_category_id)
select rc.id, jc.id
from (values
  ('armed-forces-(indian-army,-navy,-air-force)-results', 'armed-forces-jobs'),
  ('financial-regulators-results', 'financial-regulators-jobs'),
  ('higher-education-&-colleges-results', 'higher-education-&-colleges-jobs'),
  ('indian-railways-(rrb-/-rrc)-results', 'indian-railways-(rrb-/-rrc)-jobs'),
  ('insurance-sector-results', 'insurance-sector-jobs'),
  ('maharatna-&-navratna-psus-results', 'maharatna-&-navratna-psus-jobs'),
  ('metro-rail-corporations-results', 'metro-rail-corporations-jobs'),
  ('paramilitary-&-capfs-(central-armed-police-forces)-results', 'paramilitary-&-capfs-jobs'),
  ('public-healthcare-&-medical-services-results', 'public-healthcare-&-medical-services-jobs'),
  ('public-sector-banks-results', 'public-sector-banks-jobs'),
  ('school-education-results', 'school-education-jobs'),
  ('scientific-&-space-agencies-results', 'scientific-&-space-agencies-jobs'),
  ('ssc-(staff-selection-commission)-results', 'ssc-jobs'),
  ('state-pscs-(public-service-commissions)-results', 'state-pscs-jobs'),
  ('upsc-(union-public-service-commission)-results', 'upsc-jobs')
) as mapping(result_slug, job_slug)
join public.result_categories rc on rc.slug = mapping.result_slug
join public.job_categories jc on jc.slug = mapping.job_slug
on conflict (result_category_id, job_category_id) do nothing;
