alter table public.mock_questions add column if not exists explanation_image text;
alter table public.live_questions add column if not exists explanation_image text;
alter table public.pyp_questions add column if not exists explanation_image text;

comment on column public.mock_questions.explanation_image is 'Optional explanation image URL; returned only by post-submission review APIs.';
comment on column public.live_questions.explanation_image is 'Optional explanation image URL; returned only by post-submission review APIs.';
comment on column public.pyp_questions.explanation_image is 'Optional explanation image URL; returned only by post-submission review APIs.';
