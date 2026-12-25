begin;

create table if not exists public.mock_test_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  test_id uuid not null references public.mock_tests(id) on delete cascade,
  test_title text not null,
  subject_id uuid references public.mock_subjects(id) on delete set null,
  subject_name text,
  topic_id uuid references public.mock_topics(id) on delete set null,
  topic_name text,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  duration_seconds integer,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  total_questions integer not null default 0,
  correct_count integer not null default 0,
  wrong_count integer not null default 0,
  skipped_count integer not null default 0,
  marks_obtained numeric(10,2) not null default 0,
  max_marks numeric(10,2) not null default 0,
  accuracy numeric(5,2) not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists mock_test_attempts_user_submitted_idx
  on public.mock_test_attempts (user_id, submitted_at desc)
  where status = 'submitted';
create index if not exists mock_test_attempts_test_idx
  on public.mock_test_attempts (test_id, submitted_at desc);

alter table public.mock_test_attempts enable row level security;

drop policy if exists mock_test_attempts_select_own on public.mock_test_attempts;
create policy mock_test_attempts_select_own
  on public.mock_test_attempts for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists mock_test_attempts_insert_own on public.mock_test_attempts;
create policy mock_test_attempts_insert_own
  on public.mock_test_attempts for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists mock_test_attempts_update_own on public.mock_test_attempts;
create policy mock_test_attempts_update_own
  on public.mock_test_attempts for update to authenticated
  using (user_id = (select auth.uid()) and status = 'in_progress')
  with check (user_id = (select auth.uid()));

revoke all on public.mock_test_attempts from anon;
revoke all on public.mock_test_attempts from authenticated;
grant select, insert, update on public.mock_test_attempts to authenticated;

create or replace function private.guard_and_score_mock_test_attempt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
    if not (select private.has_active_content_access()) then
      raise exception 'Active student content access required' using errcode = '42501';
    end if;

    select mt.id, mt.title, mt.total_questions, mt.total_marks,
      coalesce(mt.subject_id, topic.subject_id) as subject_id,
      subj.name as subject_name, topic.id as topic_id, topic.name as topic_name
    into v_test
    from public.mock_tests mt
    left join public.mock_topics direct_topic on direct_topic.id = mt.topic_id
    left join public.mock_sections sec on sec.id = mt.section_id
    left join public.mock_subsections subsec on subsec.id = mt.subsection_id
    left join public.mock_sections subsec_section on subsec_section.id = subsec.section_id
    left join public.mock_topics topic on topic.id = coalesce(direct_topic.id, sec.topic_id, subsec_section.topic_id)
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

    if not (select private.has_active_content_access()) then
      raise exception 'Active student content access required' using errcode = '42501';
    end if;

    select count(*)::integer,
      count(*) filter (where upper(coalesce(new.answers ->> q.id::text, '')) = upper(q.correct_option))::integer,
      count(*) filter (
        where coalesce(new.answers ->> q.id::text, '') <> ''
          and upper(new.answers ->> q.id::text) in ('A','B','C','D')
          and upper(new.answers ->> q.id::text) <> upper(q.correct_option)
      )::integer
    into v_total, v_correct, v_wrong
    from public.mock_questions q where q.mock_test_id = old.test_id;

    v_skipped := greatest(v_total - v_correct - v_wrong, 0);
    v_duration := greatest(0, least(86400, floor(extract(epoch from (now() - old.started_at)))::integer));

    select coalesce(jsonb_object_agg(q.id::text, upper(new.answers ->> q.id::text))
      filter (where upper(coalesce(new.answers ->> q.id::text, '')) in ('A','B','C','D')), '{}'::jsonb)
    into v_normalized_answers
    from public.mock_questions q where q.mock_test_id = old.test_id;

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
$$;

revoke all on function private.guard_and_score_mock_test_attempt() from public, anon, authenticated;

drop trigger if exists guard_and_score_mock_test_attempt on public.mock_test_attempts;
create trigger guard_and_score_mock_test_attempt
before insert or update on public.mock_test_attempts
for each row execute function private.guard_and_score_mock_test_attempt();

commit;
