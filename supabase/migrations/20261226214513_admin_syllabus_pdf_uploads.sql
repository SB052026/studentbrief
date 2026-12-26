begin;

drop policy if exists admin_upload_syllabus_pdfs on storage.objects;
create policy admin_upload_syllabus_pdfs
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'pdfs'
  and name like 'syllabus/%'
  and (select private.is_admin())
);

commit;
