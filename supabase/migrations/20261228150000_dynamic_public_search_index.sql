CREATE OR REPLACE VIEW public.search_index
WITH (security_invoker = true)
AS
SELECT
  jobs.id,
  jobs.title,
  'job'::text AS type,
  'jobs'::text AS section,
  left(concat_ws(' ', jobs.title, jobs.description, jobs.education, jobs.documents,
    jobs.physical_measurements, jobs.medical_criteria, jobs.vacancy_details,
    jobs.selection_process, jobs.exam_slug), 10000) AS search_text,
  'job jobs govt government sarkari naukri rojgar vacancy bharti नौकरी सरकारी नौकरी रोजगार भर्ती'::text AS aliases
FROM public.jobs
UNION ALL
SELECT
  results.id,
  results.title,
  'result'::text,
  'results'::text,
  left(concat_ws(' ', results.title, results.description, results.organization,
    results.post_name, results.exam_slug), 10000),
  'result results parinam natija परिणाम नतीजा'::text
FROM public.results
UNION ALL
SELECT
  answerkeys.id,
  answerkeys.title,
  'answerkey'::text,
  'answerkeys'::text,
  left(concat_ws(' ', answerkeys.title, answerkeys.description, answerkeys.organization,
    answerkeys.post_name, answerkeys.exam_slug), 10000),
  'answer key answerkey uttar kunji उत्तर कुंजी'::text
FROM public.answerkeys
UNION ALL
SELECT
  admitcards.id,
  admitcards.title,
  'admitcard'::text,
  'admitcards'::text,
  left(concat_ws(' ', admitcards.title, admitcards.description, admitcards.organization,
    admitcards.post_name, admitcards.exam_slug), 10000),
  'admit card hall ticket pravesh patra प्रवेश पत्र'::text
FROM public.admitcards
UNION ALL
SELECT
  syllabus.id,
  syllabus.title,
  'syllabus'::text,
  'syllabus'::text,
  left(concat_ws(' ', syllabus.title, syllabus.exam_name, syllabus.description,
    syllabus.content, syllabus.exam_slug, syllabus.resource_type), 10000),
  'syllabus pathyakram course outline पाठ्यक्रम'::text
FROM public.syllabus
UNION ALL
SELECT
  mock_tests.id,
  mock_tests.title,
  'mock_test'::text,
  'mock-test'::text,
  left(concat_ws(' ', mock_tests.title, mock_tests.exam_slug, mock_tests.test_type), 10000),
  'mock test practice test online test abhyas pariksha मॉक टेस्ट अभ्यास परीक्षा'::text
FROM public.mock_tests
UNION ALL
SELECT
  pyp.id,
  pyp.exam_name AS title,
  'pyp'::text,
  'pyp'::text,
  left(concat_ws(' ', pyp.exam_name, pyp.year::text, pyp.exam_slug), 10000),
  'previous year paper previous year question paper pyq pyp purane prashn patra पिछले वर्ष के प्रश्न पत्र'::text
FROM public.pyp
UNION ALL
SELECT
  live_tests.id,
  live_tests.title,
  'live_test'::text,
  'live-test'::text,
  left(concat_ws(' ', live_tests.title, live_tests.status), 10000),
  'live test online exam live परीक्षा'::text
FROM public.live_tests;

GRANT SELECT ON public.search_index TO anon, authenticated;
