begin;

alter table public.feedback
  add column if not exists liked_service text,
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  registration_id uuid references public.live_test_registrations(id) on delete set null,
  service text not null,
  item_title text,
  action text not null check (action in ('click','view','download','test_start','test_complete')),
  page text,
  device text,
  location_name text,
  created_at timestamptz not null default now()
);

alter table public.analytics_events enable row level security;
revoke all on public.analytics_events from public, anon, authenticated;
grant select, insert on public.analytics_events to service_role;

grant select, insert on public.user_activity to service_role;
grant select, insert on public.pdf_downloads to service_role;
grant select, insert on public.feedback to service_role;
grant select on public.mock_test_attempts to service_role;
grant select on public.live_test_registrations to service_role;

create index if not exists analytics_events_created_at_idx on public.analytics_events (created_at desc);
create index if not exists analytics_events_service_action_created_idx on public.analytics_events (service, action, created_at desc);
create index if not exists analytics_events_location_created_idx on public.analytics_events (location_name, created_at desc);
create index if not exists analytics_events_user_created_idx on public.analytics_events (user_id, created_at desc);
create index if not exists analytics_events_registration_created_idx on public.analytics_events (registration_id, created_at desc);
create index if not exists feedback_created_at_idx on public.feedback (created_at desc);
create index if not exists feedback_user_id_idx on public.feedback (user_id);

create unique index if not exists analytics_events_live_registration_action_uidx
  on public.analytics_events (registration_id, action)
  where registration_id is not null and action in ('test_start','test_complete');

commit;
