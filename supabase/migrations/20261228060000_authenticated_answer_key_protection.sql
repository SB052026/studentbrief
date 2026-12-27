-- Keep answer keys private to admin database access and expose only sanitized
-- question projections to students and guests.
begin;

drop policy if exists authenticated_read_mock_questions on public.mock_questions;
drop policy if exists authenticated_read_pyp_questions on public.pyp_questions;
drop policy if exists guest_anon_read_mock_questions on public.mock_questions;
drop policy if exists guest_anon_read_pyp_questions on public.pyp_questions;

-- The existing admin policies remain the only row-level SELECT path to base tables.
-- Revoke the anonymous column grants created for the previous invoker-view design.
revoke all on table public.mock_questions from anon, public;
revoke all on table public.pyp_questions from anon, public;
revoke select (
  id, mock_test_id, question, option_a, option_b, option_c, option_d,
  created_at, question_image, option_a_image, option_b_image, option_c_image, option_d_image
) on table public.mock_questions from anon;
revoke select (
  id, pyp_id, question, option_a, option_b, option_c, option_d,
  created_at, question_image, option_a_image, option_b_image, option_c_image, option_d_image
) on table public.pyp_questions from anon;

-- These views deliberately expose only question content and options.
-- Their postgres owner can read the base tables, while students cannot read
-- correct_option or explanation through the underlying tables.
alter view public.guest_mock_questions set (security_invoker = false);
alter view public.guest_pyp_questions set (security_invoker = false);

grant select on public.guest_mock_questions to anon, authenticated;
grant select on public.guest_pyp_questions to anon, authenticated;

commit;
