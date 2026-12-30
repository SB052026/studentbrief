begin;

alter table public.live_questions
  add column if not exists explanation text,
  add column if not exists question_image text,
  add column if not exists option_a_image text,
  add column if not exists option_b_image text,
  add column if not exists option_c_image text,
  add column if not exists option_d_image text;

commit;
