begin;

drop policy if exists anon_read_settings on public.site_settings;
create policy public_read_safe_site_settings
on public.site_settings
for select
to anon, authenticated
using (
  key = any (array[
    'app_download_link',
    'contact_address',
    'contact_email',
    'contact_phone',
    'logo_size',
    'meta_description',
    'meta_jobs_desc',
    'meta_jobs_title',
    'meta_keywords',
    'meta_mock_desc',
    'meta_mock_title',
    'meta_results_desc',
    'meta_results_title',
    'meta_title',
    'mock_instructions',
    'pyp_instructions',
    'privacy_policy',
    'refund_policy',
    'slogan',
    'social_facebook',
    'social_instagram',
    'social_twitter',
    'social_youtube',
    'terms_conditions'
  ]::text[])
);

drop policy if exists site_settings_admin_all on public.site_settings;
create policy site_settings_admin_all
on public.site_settings
for all
to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

revoke insert, update, delete, truncate, references, trigger
on all tables in schema public from anon;

alter default privileges in schema public
revoke insert, update, delete, truncate, references, trigger on tables from anon;

update public.site_settings
set value = ''
where key in ('admin_password', 'admin_emergency_code', 'admin_username');

commit;
