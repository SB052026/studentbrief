begin;
drop policy if exists admin_manage_social_media_links on public.social_media_links;
drop policy if exists admin_manage_page_seo on public.page_seo;

drop policy if exists admin_insert_social_media_links on public.social_media_links;
create policy admin_insert_social_media_links on public.social_media_links
  for insert to authenticated with check ((select private.is_admin()));
drop policy if exists admin_update_social_media_links on public.social_media_links;
create policy admin_update_social_media_links on public.social_media_links
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
drop policy if exists admin_delete_social_media_links on public.social_media_links;
create policy admin_delete_social_media_links on public.social_media_links
  for delete to authenticated using ((select private.is_admin()));

drop policy if exists admin_insert_page_seo on public.page_seo;
create policy admin_insert_page_seo on public.page_seo
  for insert to authenticated with check ((select private.is_admin()));
drop policy if exists admin_update_page_seo on public.page_seo;
create policy admin_update_page_seo on public.page_seo
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
drop policy if exists admin_delete_page_seo on public.page_seo;
create policy admin_delete_page_seo on public.page_seo
  for delete to authenticated using ((select private.is_admin()));
commit;