insert into public.syllabus_department_map (syllabus_id, job_category_id)
select s.id, ec.category_id
from public.syllabus s
join public.exam_catalog ec
  on regexp_replace(lower(split_part(s.exam_slug, '__', 2)), '[^a-z0-9]+', '_', 'g') = ec.slug
where position('__' in coalesce(s.exam_slug, '')) > 0
  and ec.is_active = true
on conflict do nothing;
