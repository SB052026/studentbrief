begin;
delete from public.site_settings s
where s.key in ('social_facebook','social_instagram','social_youtube','social_twitter')
  and (
    coalesce(s.value, '') = ''
    or exists (
      select 1 from public.social_media_links l
      where lower(btrim(l.platform_name)) = lower(replace(s.key, 'social_', ''))
        and l.url = s.value
    )
  );

drop policy if exists public_read_safe_site_settings on public.site_settings;
create policy public_read_safe_site_settings on public.site_settings
  for select to anon, authenticated
  using (key = any (array[
    'app_download_link','contact_address','contact_email','contact_phone',
    'logo_size','logo_url','meta_description','meta_jobs_desc','meta_jobs_title',
    'meta_keywords','meta_mock_desc','meta_mock_title','meta_results_desc',
    'meta_results_title','meta_title','mock_instructions','pyp_instructions',
    'privacy_policy','refund_policy','slogan','terms_conditions',
    'about_us_content','contact_us_content','site_name'
  ]::text[]));
commit;