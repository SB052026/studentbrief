create or replace view public.admin_student_counter
with (security_invoker = true)
as
select count(*)::bigint as student_count
from (
  select coalesce(
    nullif(regexp_replace(coalesce(u.mobile, ''), '[^0-9]', '', 'g'), ''),
    'users:' || u.id::text
  ) as student_key
  from public.users u
  where coalesce(u.role, 'student') = 'student'

  union

  select coalesce(
    nullif(regexp_replace(coalesce(l.mobile, ''), '[^0-9]', '', 'g'), ''),
    'live:' || l.id::text
  ) as student_key
  from public.live_test_registrations l
) student_records;

revoke all on public.admin_student_counter from public, anon;
grant select on public.admin_student_counter to authenticated;
