BEGIN;

-- Preserve content records while removing their legacy category links.
UPDATE public.jobs SET category_id = NULL WHERE category_id IS NOT NULL;
UPDATE public.results SET category_id = NULL WHERE category_id IS NOT NULL;
UPDATE public.admitcards SET category_id = NULL WHERE category_id IS NOT NULL;
UPDATE public.answerkeys SET category_id = NULL WHERE category_id IS NOT NULL;

-- Remove category/exam relationships first to satisfy RESTRICT foreign keys.
DELETE FROM public.result_category_exam_category_map;
DELETE FROM public.admitcard_category_exam_category_map;
DELETE FROM public.answerkey_category_exam_category_map;
DELETE FROM public.pyp_department_map;
DELETE FROM public.syllabus_department_map;
DELETE FROM public.mock_test_department_map;
DELETE FROM public.exam_catalog;

-- Reset only category records. Content tables and question/test data remain intact.
DELETE FROM public.result_categories;
DELETE FROM public.admitcard_categories;
DELETE FROM public.answerkey_categories;
DELETE FROM public.mock_categories;
DELETE FROM public.job_categories;

-- Enforce case-insensitive uniqueness for the rebuilt canonical category/exam catalog.
CREATE UNIQUE INDEX IF NOT EXISTS job_categories_name_ci_uidx
  ON public.job_categories (lower(btrim(name)));
CREATE UNIQUE INDEX IF NOT EXISTS exam_catalog_category_name_ci_uidx
  ON public.exam_catalog (category_id, lower(btrim(name)));

COMMIT;
