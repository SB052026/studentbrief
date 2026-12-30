begin;

alter table public.mock_questions
  add column if not exists subject_id uuid references public.mock_subjects(id) on delete set null,
  add column if not exists topic_id uuid references public.mock_topics(id) on delete set null;

create index if not exists mock_questions_test_subject_topic_idx
  on public.mock_questions(mock_test_id, subject_id, topic_id);

create or replace view public.guest_mock_questions as
select id, mock_test_id, question, option_a, option_b, option_c, option_d,
       created_at, question_image, option_a_image, option_b_image,
       option_c_image, option_d_image, translations, subject_id, topic_id
from public.mock_questions;

alter view public.guest_mock_questions set (security_invoker = true);
grant select (subject_id, topic_id) on public.mock_questions to anon, authenticated;
grant select on public.guest_mock_questions to anon, authenticated;

commit;
