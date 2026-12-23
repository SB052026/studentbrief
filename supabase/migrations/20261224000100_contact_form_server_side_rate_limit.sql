begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create table if not exists private.contact_submission_rate_limits (
  ip_hash text not null,
  action text not null,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0),
  primary key (ip_hash, action)
);

alter table private.contact_submission_rate_limits
  add column if not exists action text not null default 'contact';
alter table private.contact_submission_rate_limits
  drop constraint if exists contact_submission_rate_limits_pkey;
alter table private.contact_submission_rate_limits
  add constraint contact_submission_rate_limits_pkey primary key (ip_hash, action);

revoke all on private.contact_submission_rate_limits from public, anon, authenticated;
grant all on private.contact_submission_rate_limits to service_role;

drop function if exists private.consume_contact_submission_rate_limit(text);
drop function if exists public.consume_contact_submission_rate_limit(text);

create or replace function public.consume_public_event_rate_limit(p_ip_hash text, p_action text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  current_count integer;
  max_attempts integer;
  window_minutes integer;
begin
  if p_ip_hash is null or length(p_ip_hash) <> 64 or p_ip_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  case p_action
    when 'contact' then max_attempts := 5; window_minutes := 15;
    when 'feedback' then max_attempts := 3; window_minutes := 1440;
    when 'pdf_download' then max_attempts := 30; window_minutes := 15;
    when 'user_activity' then max_attempts := 30; window_minutes := 15;
    else return false;
  end case;

  insert into private.contact_submission_rate_limits (ip_hash, action, window_started_at, request_count)
  values (p_ip_hash, p_action, now(), 1)
  on conflict (ip_hash, action) do update
    set window_started_at = case
          when private.contact_submission_rate_limits.window_started_at < now() - make_interval(mins => window_minutes)
            then now()
          else private.contact_submission_rate_limits.window_started_at
        end,
        request_count = case
          when private.contact_submission_rate_limits.window_started_at < now() - make_interval(mins => window_minutes)
            then 1
          else private.contact_submission_rate_limits.request_count + 1
        end
  returning request_count into current_count;

  if random() < 0.02 then
    delete from private.contact_submission_rate_limits
    where window_started_at < now() - interval '1 day';
  end if;

  return current_count <= max_attempts;
end;
$function$;

revoke all on function public.consume_public_event_rate_limit(text, text) from public, anon, authenticated;
grant execute on function public.consume_public_event_rate_limit(text, text) to service_role;

drop policy if exists anon_insert_contact on public.contact_submissions;
drop policy if exists admin_read_contact_submissions on public.contact_submissions;
drop policy if exists admin_delete_contact_submissions on public.contact_submissions;
create policy admin_read_contact_submissions
on public.contact_submissions for select to authenticated
using ((select private.is_admin()));
create policy admin_delete_contact_submissions
on public.contact_submissions for delete to authenticated
using ((select private.is_admin()));

drop policy if exists anon_insert_feedback on public.feedback;
drop policy if exists admin_read_feedback on public.feedback;
create policy admin_read_feedback
on public.feedback for select to authenticated
using ((select private.is_admin()));

drop policy if exists anon_insert_pdf on public.pdf_downloads;
drop policy if exists admin_read_pdf_downloads on public.pdf_downloads;
create policy admin_read_pdf_downloads
on public.pdf_downloads for select to authenticated
using ((select private.is_admin()));

alter table public.user_activity
  add column if not exists user_id uuid references auth.users(id) on delete set null;
drop policy if exists anon_insert_activity on public.user_activity;
drop policy if exists admin_read_user_activity on public.user_activity;
create policy admin_read_user_activity
on public.user_activity for select to authenticated
using ((select private.is_admin()));

drop policy if exists users_insert_own_leaderboard on public.leaderboard;

commit;
