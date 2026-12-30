drop policy if exists analytics_events_service_role_access on public.analytics_events;
create policy analytics_events_service_role_access on public.analytics_events for all to service_role using (true) with check (true);
