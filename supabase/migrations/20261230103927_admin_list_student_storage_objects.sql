create or replace function public.admin_list_student_storage_objects(p_user_id uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object('bucket_id', o.bucket_id, 'name', o.name)),
    '[]'::jsonb
  )
  from storage.objects as o
  where o.owner_id = p_user_id::text
     or o.owner = p_user_id;
$$;

revoke all on function public.admin_list_student_storage_objects(uuid) from public, anon, authenticated;
grant execute on function public.admin_list_student_storage_objects(uuid) to service_role;
