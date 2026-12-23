begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create table if not exists private.contact_submission_rate_limits (
  ip_hash text primary key,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0)
);

revoke all on private.contact_submission_rate_limits from public, anon, authenticated;
grant all on private.contact_submission_rate_limits to service_role;

create or replace function private.consume_contact_submission_rate_limit(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  current_count integer;
begin
  if p_ip_hash is null or length(p_ip_hash) <> 64 or p_ip_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  insert into private.contact_submission_rate_limits (ip_hash, window_started_at, request_count)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
    set window_started_at = case
          when private.contact_submission_rate_limits.window_started_at < now() - interval '15 minutes'
            then now()
          else private.contact_submission_rate_limits.window_started_at
        end,
        request_count = case
          when private.contact_submission_rate_limits.window_started_at < now() - interval '15 minutes'
            then 1
          else private.contact_submission_rate_limits.request_count + 1
        end
  returning request_count into current_count;

  if random() < 0.02 then
    delete from private.contact_submission_rate_limits
    where window_started_at < now() - interval '1 day';
  end if;

  return current_count <= 5;
end;
$function$;

revoke all on function private.consume_contact_submission_rate_limit(text) from public, anon, authenticated;
grant execute on function private.consume_contact_submission_rate_limit(text) to service_role;

drop policy if exists anon_insert_contact on public.contact_submissions;
drop policy if exists admin_read_contact_submissions on public.contact_submissions;
drop policy if exists admin_delete_contact_submissions on public.contact_submissions;

create policy admin_read_contact_submissions
on public.contact_submissions
for select
to authenticated
using ((select private.is_admin()));

create policy admin_delete_contact_submissions
on public.contact_submissions
for delete
to authenticated
using ((select private.is_admin()));

commit;
