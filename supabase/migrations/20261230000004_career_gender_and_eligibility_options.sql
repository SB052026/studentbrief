alter table public.career_applications
  add column if not exists gender text not null default 'Other';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.career_applications'::regclass
      and conname = 'career_applications_gender_check'
  ) then
    alter table public.career_applications
      add constraint career_applications_gender_check
      check (gender in ('Male', 'Female', 'Other'));
  end if;
end $$;

update public.career_settings
set eligibility_options =
  '["Male & Female Both","Male Only","Female Only","18+"]'::jsonb
  || coalesce((
    select jsonb_agg(value)
    from jsonb_array_elements_text(coalesce(eligibility_options, '[]'::jsonb)) as options(value)
    where value not in ('Age', 'Men', 'Women', 'Age 18+', 'Male & Female Both', 'Male Only', 'Female Only', '18+')
  ), '[]'::jsonb)
where id = true;
