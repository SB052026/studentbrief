begin;

revoke execute on all functions in schema public from public, anon, authenticated;

alter default privileges
revoke execute on functions from public;

alter default privileges in schema public
revoke execute on functions from anon, authenticated;

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp']
where id in ('question-images', 'site-assets');

commit;
