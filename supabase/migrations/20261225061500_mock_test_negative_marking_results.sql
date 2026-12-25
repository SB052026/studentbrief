begin;

create or replace function private.apply_mock_attempt_negative_marking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negative numeric := 0;
  v_total_marks numeric := 0;
begin
  if new.status = 'submitted' and old.status = 'in_progress' then
    select coalesce(mt.negative_marking, 0), coalesce(mt.total_marks, new.total_questions)
      into v_negative, v_total_marks
    from public.mock_tests mt
    where mt.id = new.test_id;

    new.max_marks := v_total_marks;
    new.marks_obtained := case
      when new.total_questions > 0 then round(
        ((new.correct_count - (new.wrong_count * v_negative))::numeric / new.total_questions) * v_total_marks,
        2
      )
      else 0
    end;
  end if;
  return new;
end;
$$;

revoke all on function private.apply_mock_attempt_negative_marking() from public, anon, authenticated;

drop trigger if exists zz_mock_attempt_negative_marking on public.mock_test_attempts;
create trigger zz_mock_attempt_negative_marking
before update on public.mock_test_attempts
for each row execute function private.apply_mock_attempt_negative_marking();

commit;