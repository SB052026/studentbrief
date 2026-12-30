-- Restore the minimum Data API privileges required by the server-only admin contact actions.
-- RLS remains enabled; this grant is only for the service_role server credential.
grant select, update, delete on table public.users to service_role;
grant select, update, delete on table public.live_test_registrations to service_role;
