
create table if not exists public.admitcard_category_exam_category_map (
  admitcard_category_id uuid not null references public.admitcard_categories(id) on delete restrict,
  job_category_id uuid not null references public.job_categories(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (admitcard_category_id, job_category_id)
);

create index if not exists admitcard_category_exam_category_map_job_idx
  on public.admitcard_category_exam_category_map (job_category_id);

alter table public.admitcard_category_exam_category_map enable row level security;
revoke all on table public.admitcard_category_exam_category_map from anon, authenticated;
grant select, insert, update, delete on table public.admitcard_category_exam_category_map to authenticated;

create policy "Admins can manage admitcard exam category mappings"
  on public.admitcard_category_exam_category_map
  for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create table if not exists public.answerkey_category_exam_category_map (
  answerkey_category_id uuid not null references public.answerkey_categories(id) on delete restrict,
  job_category_id uuid not null references public.job_categories(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (answerkey_category_id, job_category_id)
);

create index if not exists answerkey_category_exam_category_map_job_idx
  on public.answerkey_category_exam_category_map (job_category_id);

alter table public.answerkey_category_exam_category_map enable row level security;
revoke all on table public.answerkey_category_exam_category_map from anon, authenticated;
grant select, insert, update, delete on table public.answerkey_category_exam_category_map to authenticated;

create policy "Admins can manage answerkey exam category mappings"
  on public.answerkey_category_exam_category_map
  for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

insert into public.admitcard_category_exam_category_map (admitcard_category_id, job_category_id)
select ac.id, jc.id
from (values
  ('armed-forces-(indian-army,-navy,-air-force)-admit-cards', 'armed-forces-jobs'),
  ('banking,-insurance-&-financial-regulatory-admit-cards', 'financial-regulators-jobs'),
  ('banking,-insurance-&-financial-regulatory-admit-cards', 'insurance-sector-jobs'),
  ('banking,-insurance-&-financial-regulatory-admit-cards', 'public-sector-banks-jobs'),
  ('higher-education-&-colleges-admit-cards', 'higher-education-&-colleges-jobs'),
  ('indian-railways-(rrb-/-rrc)-admit-cards', 'indian-railways-(rrb-/-rrc)-jobs'),
  ('maharatna-&-navratna-psus-admit-cards', 'maharatna-&-navratna-psus-jobs'),
  ('metro-rail-corporations-admit-cards', 'metro-rail-corporations-jobs'),
  ('paramilitary-&-capfs-(central-armed-police-forces)-admit-cards', 'paramilitary-&-capfs-jobs'),
  ('public-healthcare-&-medical-services-admit-cards', 'public-healthcare-&-medical-services-jobs'),
  ('school-education-admit-cards', 'school-education-jobs'),
  ('scientific-&-space-agencies-admit-cards', 'scientific-&-space-agencies-jobs'),
  ('ssc-(staff-selection-commission)-admit-cards', 'ssc-jobs'),
  ('state-police-forces-admit-cards', 'state-police-forces-jobs'),
  ('state-pscs-(public-service-commissions)-admit-cards', 'state-pscs-jobs'),
  ('upsc-(union-public-service-commission)-admit-cards', 'upsc-jobs')
) as mapping(admitcard_slug, job_slug)
join public.admitcard_categories ac on ac.slug = mapping.admitcard_slug
join public.job_categories jc on jc.slug = mapping.job_slug
on conflict (admitcard_category_id, job_category_id) do nothing;

insert into public.answerkey_category_exam_category_map (answerkey_category_id, job_category_id)
select ak.id, jc.id
from (values
  ('armed-forces-(indian-army,-navy,-air-force)-answer-keys', 'armed-forces-jobs'),
  ('financial-regulators-answer-keys', 'financial-regulators-jobs'),
  ('higher-education-&-colleges-answer-keys', 'higher-education-&-colleges-jobs'),
  ('indian-railways-(rrb-/-rrc)-answer-keys', 'indian-railways-(rrb-/-rrc)-jobs'),
  ('insurance-sector-answer-keys', 'insurance-sector-jobs'),
  ('maharatna-&-navratna-psus-answer-keys', 'maharatna-&-navratna-psus-jobs'),
  ('metro-rail-corporations-answer-keys', 'metro-rail-corporations-jobs'),
  ('paramilitary-&-capfs-(central-armed-police-forces)-answer-keys', 'paramilitary-&-capfs-jobs'),
  ('public-healthcare-&-medical-services-answer-keys', 'public-healthcare-&-medical-services-jobs'),
  ('public-sector-banks-answer-keys', 'public-sector-banks-jobs'),
  ('school-education-answer-keys', 'school-education-jobs'),
  ('scientific-&-space-agencies-answer-keys', 'scientific-&-space-agencies-jobs'),
  ('ssc-(staff-selection-commission)-answer-keys', 'ssc-jobs'),
  ('state-police-forces-answer-keys', 'state-police-forces-jobs'),
  ('state-pscs-(public-service-commissions)-answer-keys', 'state-pscs-jobs'),
  ('upsc-(union-public-service-commission)-answer-keys', 'upsc-jobs')
) as mapping(answerkey_slug, job_slug)
join public.answerkey_categories ak on ak.slug = mapping.answerkey_slug
join public.job_categories jc on jc.slug = mapping.job_slug
on conflict (answerkey_category_id, job_category_id) do nothing;
