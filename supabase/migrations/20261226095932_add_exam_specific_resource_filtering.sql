alter table public.jobs add column if not exists exam_slug text;
alter table public.results add column if not exists exam_slug text;
alter table public.admitcards add column if not exists exam_slug text;
alter table public.answerkeys add column if not exists exam_slug text;
alter table public.syllabus add column if not exists exam_slug text;
alter table public.syllabus add column if not exists resource_type text not null default 'syllabus';
alter table public.mock_tests add column if not exists exam_slug text;
alter table public.pyp add column if not exists exam_slug text;

create index if not exists jobs_exam_slug_created_at_idx on public.jobs (exam_slug, created_at desc);
create index if not exists results_exam_slug_created_at_idx on public.results (exam_slug, created_at desc);
create index if not exists admitcards_exam_slug_created_at_idx on public.admitcards (exam_slug, created_at desc);
create index if not exists answerkeys_exam_slug_created_at_idx on public.answerkeys (exam_slug, created_at desc);
create index if not exists syllabus_exam_slug_type_created_at_idx on public.syllabus (exam_slug, resource_type, created_at desc);
create index if not exists mock_tests_exam_slug_created_at_idx on public.mock_tests (exam_slug, created_at desc);
create index if not exists pyp_exam_slug_created_at_idx on public.pyp (exam_slug, created_at desc);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'syllabus_resource_type_check'
      and conrelid = 'public.syllabus'::regclass
  ) then
    alter table public.syllabus
      add constraint syllabus_resource_type_check
      check (resource_type in ('syllabus', 'exam_pattern'));
  end if;
end $$;

update public.mock_tests
set exam_slug = case
  when lower(title) like '%ssc cgl%' then 'ssc_cgl'
  when lower(title) like '%ssc chsl%' then 'ssc_chsl'
  when lower(title) like '%ssc cpo%' then 'ssc_cpo'
  when lower(title) like '%ssc gd%' then 'ssc_gd'
  when lower(title) like '%ssc je%' then 'ssc_je'
  when lower(title) like '%ssc jht%' then 'ssc_jht'
  else exam_slug
end
where exam_slug is null;

update public.mock_tests mt
set exam_slug = 'ssc_mts'
from public.mock_subcategories ms
join public.mock_categories mc on mc.id = ms.category_id
where mt.mock_subcategory_id = ms.id
  and lower(mc.name) like 'ssc%'
  and lower(ms.name) = 'mts';
