alter table public.users
  add column if not exists is_blocked boolean not null default false;

alter table public.live_test_registrations
  add column if not exists is_blocked boolean not null default false;

alter table public.user_activity
  drop constraint if exists user_activity_user_id_fkey;

alter table public.user_activity
  add constraint user_activity_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;
