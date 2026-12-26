insert into public.exam_catalog (category_id, name, slug, is_active)
select jc.id, seed.name, seed.slug, true
from public.job_categories jc
cross join (values
  ('SSC CGL (Combined Graduate Level)', 'ssc_cgl'),
  ('SSC CHSL (Combined Higher Secondary Level)', 'ssc_chsl'),
  ('SSC CPO SI', 'ssc_cpo'),
  ('SSC GD (General Duty)', 'ssc_gd'),
  ('SSC JE (Junior Engineer)', 'ssc_je'),
  ('SSC JHT (Junior Hindi Translator)', 'ssc_jht'),
  ('SSC MTS', 'ssc_mts')
) as seed(name, slug)
where jc.slug = 'ssc-jobs'
on conflict (slug) do nothing;
