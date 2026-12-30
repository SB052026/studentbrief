-- Live question answer keys must never be selectable by student sessions.
-- Keep the existing admin-only policy and service-role access unchanged.
begin;

drop policy if exists paid_users_read_live_questions on public.live_questions;

-- Anonymous/public clients do not need base-table access.
revoke select on table public.live_questions from anon, public;

-- authenticated retains the table privilege only so the existing
-- admin_all_live_questions RLS policy can continue to serve administrators.
-- With the paid-user policy removed, non-admin authenticated users get no rows.

commit;
