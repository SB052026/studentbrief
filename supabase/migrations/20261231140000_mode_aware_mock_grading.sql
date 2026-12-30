begin;

create or replace function private.grade_guest_practice_internal(
  p_kind text, p_test_id uuid, p_answers jsonb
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
  v_max_marks numeric := 0;
  v_answer_count integer := 0;
begin
  if p_kind is null or p_kind not in ('mock', 'pyp') or p_test_id is null
     or jsonb_typeof(coalesce(p_answers, '{}'::jsonb)) <> 'object'
     or pg_column_size(coalesce(p_answers, '{}'::jsonb)) > 32768 then
    raise exception 'Invalid practice submission' using errcode = '22023';
  end if;

  select count(*)::integer into v_answer_count
  from jsonb_object_keys(coalesce(p_answers, '{}'::jsonb));
  if v_answer_count > 200 then
    raise exception 'Too many answers' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_each_text(coalesce(p_answers, '{}'::jsonb)) a
    where a.value is null or upper(a.value) not in ('A', 'B', 'C', 'D')
  ) then
    raise exception 'Invalid answer option' using errcode = '22023';
  end if;

  if p_kind = 'mock' then
    select coalesce(total_marks, total_questions, 0)::numeric into v_max_marks
    from public.mock_tests where id = p_test_id;

    select count(*)::integer,
      count(*) filter (where upper(coalesce(p_answers ->> q.id::text, '')) = upper(q.correct_option))::integer,
      count(*) filter (
        where upper(coalesce(p_answers ->> q.id::text, '')) in ('A','B','C','D')
          and upper(p_answers ->> q.id::text) <> upper(q.correct_option)
      )::integer
    into v_total, v_correct, v_wrong
    from public.mock_questions q
    join public.mock_tests mt on mt.id = q.mock_test_id
    where q.mock_test_id = p_test_id
      and (
        (mt.mode = 'full' and q.subject_id = any(mt.subject_ids))
        or (mt.mode = 'subject' and q.subject_id = mt.subject_ids[1])
        or (mt.mode = 'topic' and q.topic_id = any(mt.topic_ids))
      );
  else
    select count(*)::integer,
      count(*) filter (where upper(coalesce(p_answers ->> q.id::text, '')) = upper(q.correct_option))::integer,
      count(*) filter (
        where upper(coalesce(p_answers ->> q.id::text, '')) in ('A','B','C','D')
          and upper(p_answers ->> q.id::text) <> upper(q.correct_option)
      )::integer
    into v_total, v_correct, v_wrong
    from public.pyp_questions q where q.pyp_id = p_test_id;
  end if;

  if v_total = 0 then
    raise exception 'No questions found for this practice' using errcode = 'P0002';
  end if;

  v_skipped := greatest(v_total - v_correct - v_wrong, 0);
  if v_max_marks is null or v_max_marks <= 0 then v_max_marks := v_total; end if;

  return jsonb_build_object(
    'total_questions', v_total,
    'correct_count', v_correct,
    'wrong_count', v_wrong,
    'skipped_count', v_skipped,
    'accuracy', round((v_correct::numeric / v_total) * 100, 2),
    'marks_obtained', round((v_correct::numeric / v_total) * v_max_marks, 2),
    'max_marks', v_max_marks
  );
end;
$function$;

create or replace function private.guard_and_score_mock_test_attempt()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_test record;
  v_total integer := 0;
  v_correct integer := 0;
  v_wrong integer := 0;
  v_skipped integer := 0;
  v_duration integer := 0;
  v_normalized_answers jsonb := '{}'::jsonb;
begin
  if v_user_id is null or (select private.is_admin()) then
    raise exception 'Student authentication required' using errcode = '42501';
  end if;

  if not exists (select 1 from public.users u where u.id = v_user_id and u.role = 'student') then
    raise exception 'Student profile required' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    select
      mt.id, mt.title, mt.total_questions, mt.total_marks,
      coalesce(mt.subject_id, topic.subject_id) as subject_id,
      subj.name as subject_name, topic.id as topic_id, topic.name as topic_name,
      mt.mode, mt.subject_ids, mt.topic_ids
    into v_test
    from public.mock_tests mt
    left join public.mock_topics direct_topic on direct_topic.id = mt.topic_id
    left join public.mock_sections sec on sec.id = mt.section_id
    left join public.mock_subsections subsec on subsec.id = mt.subsection_id
    left join public.mock_topics topic on topic.id = coalesce(direct_topic.id, sec.topic_id)
    left join public.mock_subjects subj on subj.id = coalesce(mt.subject_id, topic.subject_id)
    where mt.id = new.test_id;

    if not found then raise exception 'Mock test not found' using errcode = '23503'; end if;

    new.user_id := v_user_id;
    new.test_title := v_test.title;
    new.subject_id := v_test.subject_id;
    new.subject_name := v_test.subject_name;
    new.topic_id := v_test.topic_id;
    new.topic_name := v_test.topic_name;
    new.status := 'in_progress';
    new.started_at := now();
    new.submitted_at := null;
    new.duration_seconds := null;
    new.answers := '{}'::jsonb;
    new.total_questions := coalesce(v_test.total_questions, 0);
    new.correct_count := 0;
    new.wrong_count := 0;
    new.skipped_count := 0;
    new.marks_obtained := 0;
    new.max_marks := coalesce(v_test.total_marks, 0);
    new.accuracy := 0;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.user_id <> v_user_id or old.status <> 'in_progress' or new.status <> 'submitted'
      or new.id <> old.id or new.user_id <> old.user_id or new.test_id <> old.test_id
      or new.started_at <> old.started_at then
      raise exception 'Invalid attempt state transition' using errcode = '42501';
    end if;

    select mt.mode, mt.subject_ids, mt.topic_ids
    into v_test from public.mock_tests mt where mt.id = old.test_id;
    if not found then raise exception 'Mock test not found' using errcode = '23503'; end if;

    select count(*)::integer,
      count(*) filter (where upper(coalesce(new.answers ->> q.id::text, '')) = upper(q.correct_option))::integer,
      count(*) filter (
        where coalesce(new.answers ->> q.id::text, '') <> ''
          and upper(new.answers ->> q.id::text) in ('A','B','C','D')
          and upper(new.answers ->> q.id::text) <> upper(q.correct_option)
      )::integer
    into v_total, v_correct, v_wrong
    from public.mock_questions q
    where q.mock_test_id = old.test_id
      and (
        (v_test.mode = 'full' and q.subject_id = any(v_test.subject_ids))
        or (v_test.mode = 'subject' and q.subject_id = v_test.subject_ids[1])
        or (v_test.mode = 'topic' and q.topic_id = any(v_test.topic_ids))
      );

    v_skipped := greatest(v_total - v_correct - v_wrong, 0);
    v_duration := greatest(0, least(86400, coalesce(new.duration_seconds, floor(extract(epoch from (now() - old.started_at)))::integer)));

    select coalesce(jsonb_object_agg(q.id::text, upper(new.answers ->> q.id::text))
      filter (where upper(coalesce(new.answers ->> q.id::text, '')) in ('A','B','C','D')), '{}'::jsonb)
    into v_normalized_answers
    from public.mock_questions q
    where q.mock_test_id = old.test_id
      and (
        (v_test.mode = 'full' and q.subject_id = any(v_test.subject_ids))
        or (v_test.mode = 'subject' and q.subject_id = v_test.subject_ids[1])
        or (v_test.mode = 'topic' and q.topic_id = any(v_test.topic_ids))
      );

    select coalesce(mt.total_marks, v_total)::numeric into new.max_marks
    from public.mock_tests mt where mt.id = old.test_id;

    new.user_id := old.user_id;
    new.test_id := old.test_id;
    new.test_title := old.test_title;
    new.subject_id := old.subject_id;
    new.subject_name := old.subject_name;
    new.topic_id := old.topic_id;
    new.topic_name := old.topic_name;
    new.started_at := old.started_at;
    new.submitted_at := now();
    new.duration_seconds := v_duration;
    new.answers := v_normalized_answers;
    new.total_questions := v_total;
    new.correct_count := v_correct;
    new.wrong_count := v_wrong;
    new.skipped_count := v_skipped;
    new.max_marks := coalesce(new.max_marks, v_total);
    new.marks_obtained := case when v_total > 0 then round((v_correct::numeric / v_total) * new.max_marks, 2) else 0 end;
    new.accuracy := case when v_total > 0 then round((v_correct::numeric / v_total) * 100, 2) else 0 end;
    new.status := 'submitted';
    return new;
  end if;

  return new;
end;
$function$;

commit;
