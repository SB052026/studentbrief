-- Replace SECURITY DEFINER question views with SECURITY INVOKER views.
-- Admin answer-key access is moved to the authenticated server-side question-bank API.
begin;

-- No browser role can use the base tables as an answer-key endpoint.
revoke all on table public.mock_questions from public, anon, authenticated;
revoke all (
  id, mock_test_id, question, option_a, option_b, option_c, option_d,
  correct_option, explanation, created_at, question_image,
  option_a_image, option_b_image, option_c_image, option_d_image
) on table public.mock_questions from public, anon, authenticated;

revoke all on table public.pyp_questions from public, anon, authenticated;
revoke all (
  id, pyp_id, question, option_a, option_b, option_c, option_d,
  correct_option, explanation, created_at, question_image,
  option_a_image, option_b_image, option_c_image, option_d_image
) on table public.pyp_questions from public, anon, authenticated;

-- Browser clients receive only the public question projection columns.
grant select (
  id, mock_test_id, question, option_a, option_b, option_c, option_d,
  created_at, question_image, option_a_image, option_b_image, option_c_image, option_d_image
) on table public.mock_questions to anon, authenticated;

grant select (
  id, pyp_id, question, option_a, option_b, option_c, option_d,
  created_at, question_image, option_a_image, option_b_image, option_c_image, option_d_image
) on table public.pyp_questions to anon, authenticated;

-- Service-role access is restricted to the server API and trusted grading paths.
grant all on table public.mock_questions to service_role;
grant all on table public.pyp_questions to service_role;

drop policy if exists guest_safe_read_mock_questions on public.mock_questions;
create policy guest_safe_read_mock_questions
  on public.mock_questions for select to anon, authenticated
  using (true);

drop policy if exists guest_safe_read_pyp_questions on public.pyp_questions;
create policy guest_safe_read_pyp_questions
  on public.pyp_questions for select to anon, authenticated
  using (true);

-- These views now execute with the caller's column grants and RLS policies.
alter view public.guest_mock_questions set (security_invoker = true);
alter view public.guest_pyp_questions set (security_invoker = true);

grant select on public.guest_mock_questions to anon, authenticated;
grant select on public.guest_pyp_questions to anon, authenticated;

commit;
