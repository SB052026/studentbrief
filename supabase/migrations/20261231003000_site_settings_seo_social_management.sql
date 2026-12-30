begin;

create table if not exists public.social_media_links (
  id uuid primary key default gen_random_uuid(),
  platform_name text not null check (char_length(btrim(platform_name)) between 1 and 60),
  url text not null check (url ~ '^https://'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists social_media_links_platform_name_lower_uidx
  on public.social_media_links (lower(platform_name));

create table if not exists public.page_seo (
  route_path text primary key check (route_path like '/%' and route_path !~ '[?#]'),
  meta_title text not null default '',
  meta_description text not null default '',
  keywords text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.social_media_links enable row level security;
alter table public.page_seo enable row level security;

drop policy if exists public_read_social_media_links on public.social_media_links;
create policy public_read_social_media_links on public.social_media_links
  for select to anon, authenticated using (true);
drop policy if exists admin_manage_social_media_links on public.social_media_links;
create policy admin_manage_social_media_links on public.social_media_links
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists public_read_page_seo on public.page_seo;
create policy public_read_page_seo on public.page_seo
  for select to anon, authenticated using (true);
drop policy if exists admin_manage_page_seo on public.page_seo;
create policy admin_manage_page_seo on public.page_seo
  for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

grant select on public.social_media_links, public.page_seo to anon, authenticated;
grant insert, update, delete on public.social_media_links, public.page_seo to authenticated;
revoke insert, update, delete on public.social_media_links, public.page_seo from anon;

drop policy if exists public_read_safe_site_settings on public.site_settings;
create policy public_read_safe_site_settings on public.site_settings
  for select to anon, authenticated
  using (key = any (array[
    'app_download_link','contact_address','contact_email','contact_phone',
    'logo_size','logo_url','meta_description','meta_jobs_desc','meta_jobs_title',
    'meta_keywords','meta_mock_desc','meta_mock_title','meta_results_desc',
    'meta_results_title','meta_title','mock_instructions','pyp_instructions',
    'privacy_policy','refund_policy','slogan','social_facebook','social_instagram',
    'social_twitter','social_youtube','terms_conditions','about_us_content',
    'contact_us_content','site_name'
  ]::text[]));

insert into public.social_media_links (platform_name, url)
select initcap(replace(substr(key, 7), '_', ' ')), value
from public.site_settings
where key in ('social_facebook','social_instagram','social_youtube','social_twitter')
  and value ~ '^https://'
on conflict (lower(platform_name)) do nothing;

commit;