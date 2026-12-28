alter table public.job_categories
  add column if not exists full_name text,
  add column if not exists short_name text,
  add column if not exists exam_info text;

create table if not exists public.syllabus_department_map (
  syllabus_id uuid not null references public.syllabus(id) on delete cascade,
  job_category_id uuid not null references public.job_categories(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (syllabus_id, job_category_id)
);
create table if not exists public.pyp_department_map (
  pyp_id uuid not null references public.pyp(id) on delete cascade,
  job_category_id uuid not null references public.job_categories(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (pyp_id, job_category_id)
);
create table if not exists public.mock_test_department_map (
  mock_test_id uuid not null references public.mock_tests(id) on delete cascade,
  job_category_id uuid not null references public.job_categories(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (mock_test_id, job_category_id)
);

create index if not exists syllabus_department_map_category_idx on public.syllabus_department_map(job_category_id);
create index if not exists pyp_department_map_category_idx on public.pyp_department_map(job_category_id);
create index if not exists mock_test_department_map_category_idx on public.mock_test_department_map(job_category_id);

alter table public.syllabus_department_map enable row level security;
alter table public.pyp_department_map enable row level security;
alter table public.mock_test_department_map enable row level security;

drop policy if exists syllabus_department_map_public_read on public.syllabus_department_map;
create policy syllabus_department_map_public_read on public.syllabus_department_map for select to anon, authenticated using (true);
drop policy if exists syllabus_department_map_admin_manage on public.syllabus_department_map;
create policy syllabus_department_map_admin_manage on public.syllabus_department_map for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

drop policy if exists pyp_department_map_public_read on public.pyp_department_map;
create policy pyp_department_map_public_read on public.pyp_department_map for select to anon, authenticated using (true);
drop policy if exists pyp_department_map_admin_manage on public.pyp_department_map;
create policy pyp_department_map_admin_manage on public.pyp_department_map for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

drop policy if exists mock_test_department_map_public_read on public.mock_test_department_map;
create policy mock_test_department_map_public_read on public.mock_test_department_map for select to anon, authenticated using (true);
drop policy if exists mock_test_department_map_admin_manage on public.mock_test_department_map;
create policy mock_test_department_map_admin_manage on public.mock_test_department_map for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

grant select on public.syllabus_department_map, public.pyp_department_map, public.mock_test_department_map to anon, authenticated;
grant insert, update, delete on public.syllabus_department_map, public.pyp_department_map, public.mock_test_department_map to authenticated;

insert into public.syllabus_department_map (syllabus_id, job_category_id)
select s.id, jc.id from public.syllabus s join public.job_categories jc
  on split_part(s.exam_slug, '__', 1) = regexp_replace(lower(jc.slug), '[^a-z0-9]+', '-', 'g')
where position('__' in coalesce(s.exam_slug, '')) > 0 on conflict do nothing;

insert into public.pyp_department_map (pyp_id, job_category_id)
select p.id, ec.category_id from public.pyp p join public.exam_catalog ec
  on regexp_replace(lower(coalesce(p.exam_slug, '')), '[^a-z0-9]+', '_', 'g') = ec.slug
where ec.is_active = true on conflict do nothing;

insert into public.mock_test_department_map (mock_test_id, job_category_id)
select mt.id, ec.category_id from public.mock_tests mt join public.exam_catalog ec
  on regexp_replace(lower(coalesce(mt.exam_slug, '')), '[^a-z0-9]+', '_', 'g') = ec.slug
where ec.is_active = true and mt.test_type = 'category' on conflict do nothing;
