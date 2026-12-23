begin;

drop policy if exists admin_manage_question_images on storage.objects;
create policy admin_manage_question_images
on storage.objects
for all
to authenticated
using (
  bucket_id = 'question-images'
  and (select private.is_admin())
)
with check (
  bucket_id = 'question-images'
  and (select private.is_admin())
);

drop policy if exists admin_manage_site_assets on storage.objects;
create policy admin_manage_site_assets
on storage.objects
for all
to authenticated
using (
  bucket_id = 'site-assets'
  and (select private.is_admin())
)
with check (
  bucket_id = 'site-assets'
  and (select private.is_admin())
);

drop policy if exists deny_client_admin_login_history on public.admin_login_history;
create policy deny_client_admin_login_history
on public.admin_login_history
as restrictive
for all
to anon, authenticated
using (false)
with check (false);

drop policy if exists deny_client_operators on public.operators;
create policy deny_client_operators
on public.operators
as restrictive
for all
to anon, authenticated
using (false)
with check (false);

drop policy if exists deny_client_operator_activity on public.operator_activity;
create policy deny_client_operator_activity
on public.operator_activity
as restrictive
for all
to anon, authenticated
using (false)
with check (false);

commit;
