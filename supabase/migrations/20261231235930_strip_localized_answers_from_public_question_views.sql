create or replace view public.guest_mock_questions
with (security_invoker = true)
as
select
  id, mock_test_id, question, option_a, option_b, option_c, option_d,
  created_at, question_image, option_a_image, option_b_image, option_c_image, option_d_image,
  case
    when jsonb_typeof(translations) = 'object' then coalesce((
      select jsonb_object_agg(language_key,
        case when jsonb_typeof(language_value) = 'object'
          then language_value - 'explanation' - 'explanation_image' - 'correct_option' - 'correct_answer'
          else language_value end)
      from jsonb_each(translations) as localized(language_key, language_value)
    ), '{}'::jsonb)
    else '{}'::jsonb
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
    when jsonb_typeof(translations) = 'object' then coalesce((
      select jsonb_object_agg(language_key,
        case when jsonb_typeof(language_value) = 'object'
          then language_value - 'explanation' - 'explanation_image' - 'correct_option' - 'correct_answer'
          else language_value end)
      from jsonb_each(translations) as localized(language_key, language_value)
    ), '{}'::jsonb)
    else '{}'::jsonb
  end as translations
from public.pyp_questions;
