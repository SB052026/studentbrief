alter table public.pyp_questions
  add column if not exists translations jsonb not null default '{}'::jsonb;

comment on column public.pyp_questions.translations is
  'Optional language-specific question, option, and explanation text and image URLs.';

create or replace view public.guest_mock_questions
with (security_invoker = true)
as
select
  id, mock_test_id, question, option_a, option_b, option_c, option_d,
  created_at, question_image, option_a_image, option_b_image, option_c_image, option_d_image,
  case
    when translations ? 'hi' then jsonb_set(
      coalesce(translations, '{}'::jsonb),
      '{hi}',
      (translations->'hi') - 'explanation' - 'explanation_image',
      false
    )
    else coalesce(translations, '{}'::jsonb)
  end as translations,
  subject_id, topic_id
from public.mock_questions;

create or replace view public.guest_pyp_questions
with (security_invoker = true)
as
select
  id, pyp_id, question, option_a, option_b, option_c, option_d, created_at,
  question_image, option_a_image, option_b_image, option_c_image, option_d_image,
  category, exam, shift, date, year,
  case
    when translations ? 'hi' then jsonb_set(
      coalesce(translations, '{}'::jsonb),
      '{hi}',
      (translations->'hi') - 'explanation' - 'explanation_image',
      false
    )
    else coalesce(translations, '{}'::jsonb)
  end as translations
from public.pyp_questions;
