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
    when 'feedback' then max_attempts := 20; window_minutes := 1440;
    when 'pdf_download' then max_attempts := 30; window_minutes := 15;
    when 'user_activity' then max_attempts := 30; window_minutes := 15;
    when 'live_test_registration' then max_attempts := 5; window_minutes := 15;
    when 'analytics_event' then max_attempts := 300; window_minutes := 15;
    else return false;
  end case;

  insert into private.contact_submission_rate_limits (ip_hash, action, window_started_at, request_count)
  values (p_ip_hash, p_action, now(), 1)
  on conflict (ip_hash, action) do update
    set window_started_at = case
          when private.contact_submission_rate_limits.window_started_at < now() - make_interval(mins => window_minutes) then now()
          else private.contact_submission_rate_limits.window_started_at end,
        request_count = case
          when private.contact_submission_rate_limits.window_started_at < now() - make_interval(mins => window_minutes) then 1
          else private.contact_submission_rate_limits.request_count + 1 end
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
