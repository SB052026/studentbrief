-- Guest access for free mock tests and previous-year papers.
-- Question answer keys remain hidden from anonymous clients; guest grading is server-side.

drop policy if exists logged_in_read_mock_tests on public.mock_tests;
create policy public_read_mock_tests
  on public.mock_tests for select to anon, authenticated using (true);

drop policy if exists logged_in_read_mock_questions on public.mock_questions;
create policy authenticated_read_mock_questions
  on public.mock_questions for select to authenticated using (true);

drop policy if exists logged_in_read_pyp on public.pyp;
create policy public_read_pyp
  on public.pyp for select to anon, authenticated using (true);

drop policy if exists entitled_users_read_pyp_questions on public.pyp_questions;
create policy authenticated_read_pyp_questions
  on public.pyp_questions for select to authenticated using (true);

grant select on public.mock_tests, public.pyp to anon, authenticated;

create or replace view public.guest_mock_questions as
select id, mock_test_id, question, option_a, option_b, option_c, option_d,
       created_at, question_image,
       option_a_image, option_b_image, option_c_image, option_d_image
from public.mock_questions;

create or replace view public.guest_pyp_questions as
select id, pyp_id, question, option_a, option_b, option_c, option_d,
       created_at, explanation, question_image,
       option_a_image, option_b_image, option_c_image, option_d_image
from public.pyp_questions;

grant select on public.guest_mock_questions, public.guest_pyp_questions to anon, authenticated;

create or replace function public.grade_guest_practice(
  p_kind text,
  p_test_id uuid,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_total integer := 0;
  v_correct integer := 0;
  v_wrong integer := 0;
  v_skipped integer := 0;
  v_correct_answers jsonb := '{}'::jsonb;
  v_max_marks numeric := 0;
begin
  if p_kind is null or p_kind not in ('mock', 'pyp')
     or p_test_id is null
     or jsonb_typeof(coalesce(p_answers, '{}'::jsonb)) <> 'object'
     or pg_column_size(coalesce(p_answers, '{}'::jsonb)) > 32768 then
    raise exception 'Invalid practice submission' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_each_text(coalesce(p_answers, '{}'::jsonb)) a
    where upper(a.value) not in ('A', 'B', 'C', 'D')
  ) then
    raise exception 'Invalid answer option' using errcode = '22023';
  end if;

  if p_kind = 'mock' then
    select coalesce(total_marks, total_questions, 0)::numeric into v_max_marks
    from public.mock_tests where id = p_test_id;
    select count(*)::integer,
      count(*) filter (where upper(coalesce(p_answers ->> q.id::text, '')) = upper(q.correct_option))::integer,
      count(*) filter (where upper(coalesce(p_answers ->> q.id::text, '')) in ('A','B','C','D')
        and upper(p_answers ->> q.id::text) <> upper(q.correct_option))::integer,
      coalesce(jsonb_object_agg(q.id::text, upper(q.correct_option)), '{}'::jsonb)
    into v_total, v_correct, v_wrong, v_correct_answers
    from public.mock_questions q
    where q.mock_test_id = p_test_id;
  else
    select count(*)::integer,
      count(*) filter (where upper(coalesce(p_answers ->> q.id::text, '')) = upper(q.correct_option))::integer,
      count(*) filter (where upper(coalesce(p_answers ->> q.id::text, '')) in ('A','B','C','D')
        and upper(p_answers ->> q.id::text) <> upper(q.correct_option))::integer,
      coalesce(jsonb_object_agg(q.id::text, upper(q.correct_option)), '{}'::jsonb)
    into v_total, v_correct, v_wrong, v_correct_answers
    from public.pyp_questions q
    where q.pyp_id = p_test_id;
  end if;

  if v_total = 0 then
    raise exception 'No questions found for this practice' using errcode = 'P0002';
  end if;

  v_skipped := greatest(v_total - v_correct - v_wrong, 0);
  if v_max_marks <= 0 then v_max_marks := v_total; end if;
  return jsonb_build_object(
    'total_questions', v_total,
    'correct_count', v_correct,
    'wrong_count', v_wrong,
    'skipped_count', v_skipped,
    'accuracy', round((v_correct::numeric / v_total) * 100, 2),
    'marks_obtained', round((v_correct::numeric / v_total) * v_max_marks, 2),
    'max_marks', v_max_marks,
    'correct_answers', v_correct_answers
  );
end;
$function$;

revoke all on function public.grade_guest_practice(text, uuid, jsonb) from public;
grant execute on function public.grade_guest_practice(text, uuid, jsonb) to anon, authenticated;

-- Existing authenticated attempt records remain user-owned. Remove only the
-- subscription/trial gate from this student-practice tracking trigger.
do $migration$
declare
  v_definition text := pg_get_functiondef('private.guard_and_score_mock_test_attempt()'::regprocedure);
  v_gate text := E'    if not (select private.has_active_content_access()) then\n      raise exception ''Active student content access required'' using errcode = ''42501'';\n    end if;\n\n';
begin
  v_definition := replace(v_definition, v_gate, '');
  v_definition := replace(v_definition,
    '  v_duration := greatest(0, least(86400, floor(extract(epoch from (now() - old.started_at)))::integer));',
    '  v_duration := greatest(0, least(86400, coalesce(new.duration_seconds, floor(extract(epoch from (now() - old.started_at)))::integer)));');
  if position('has_active_content_access' in v_definition) > 0 then
    raise exception 'Expected content-access checks were not removed; migration stopped safely';
  end if;
  execute v_definition;
end;
$migration$;
