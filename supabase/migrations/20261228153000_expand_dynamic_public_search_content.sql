CREATE OR REPLACE VIEW public.search_index
WITH (security_invoker = true)
AS
SELECT jobs.id, jobs.title, 'job'::text AS type, 'jobs'::text AS section,
  left(concat_ws(' ', jobs.title, jobs.description, jobs.education, jobs.documents,
    jobs.physical_measurements, jobs.medical_criteria, jobs.vacancy_details,
    jobs.selection_process, jobs.exam_slug), 10000) AS search_text,
  'job jobs govt government sarkari naukri rojgar vacancy bharti नौकरी सरकारी नौकरी रोजगार भर्ती'::text AS aliases
FROM public.jobs
UNION ALL
SELECT results.id, results.title, 'result'::text, 'results'::text,
  left(concat_ws(' ', results.title, results.description, results.organization,
    results.post_name, results.exam_slug), 10000),
  'result results parinam natija परिणाम नतीजा'::text
FROM public.results
UNION ALL
SELECT answerkeys.id, answerkeys.title, 'answerkey'::text, 'answerkeys'::text,
  left(concat_ws(' ', answerkeys.title, answerkeys.description, answerkeys.organization,
    answerkeys.post_name, answerkeys.exam_slug), 10000),
  'answer key answerkey uttar kunji उत्तर कुंजी'::text
FROM public.answerkeys
UNION ALL
SELECT admitcards.id, admitcards.title, 'admitcard'::text, 'admitcards'::text,
  left(concat_ws(' ', admitcards.title, admitcards.description, admitcards.organization,
    admitcards.post_name, admitcards.exam_slug), 10000),
  'admit card hall ticket pravesh patra प्रवेश पत्र'::text
FROM public.admitcards
UNION ALL
SELECT syllabus.id, syllabus.title, 'syllabus'::text, 'syllabus'::text,
  left(concat_ws(' ', syllabus.title, syllabus.exam_name, syllabus.description,
    syllabus.content, syllabus.exam_slug, syllabus.resource_type), 10000),
  'syllabus pathyakram course outline पाठ्यक्रम'::text
FROM public.syllabus
UNION ALL
SELECT mock_tests.id, mock_tests.title, 'mock_test'::text, 'mock-test'::text,
  left(concat_ws(' ', mock_tests.title, mock_tests.exam_slug, mock_tests.test_type), 10000),
  'mock test practice test online test abhyas pariksha मॉक टेस्ट अभ्यास परीक्षा'::text
FROM public.mock_tests
UNION ALL
SELECT pyp.id, pyp.exam_name AS title, 'pyp'::text, 'pyp'::text,
  left(concat_ws(' ', pyp.exam_name, pyp.year::text, pyp.exam_slug), 10000),
  'previous year paper previous year question paper pyq pyp purane prashn patra पिछले वर्ष के प्रश्न पत्र'::text
FROM public.pyp
UNION ALL
SELECT live_tests.id, live_tests.title, 'live_test'::text, 'live-test'::text,
  left(concat_ws(' ', live_tests.title, live_tests.status), 10000),
  'live test online exam live परीक्षा'::text
FROM public.live_tests
UNION ALL
SELECT articles.id, articles.title, 'article'::text, 'articles'::text,
  left(concat_ws(' ', articles.title, articles.description), 10000),
  'article articles news update latest updates samachar समाचार'::text
FROM public.articles
WHERE articles.is_active IS TRUE
UNION ALL
SELECT careers.id, careers.title, 'career'::text, 'careers'::text,
  left(concat_ws(' ', careers.title, careers.department, careers.location, careers.job_type,
    careers.experience, careers.salary, careers.description, careers.requirements), 10000),
  'career careers hiring employment vacancy job naukri भर्ती नौकरी'::text
FROM public.careers
WHERE careers.is_active IS TRUE
UNION ALL
SELECT faqs.id, faqs.question AS title, 'faq'::text, 'faqs'::text,
  left(concat_ws(' ', faqs.question, faqs.answer), 10000),
  'faq faqs frequently asked questions help madad सवाल जवाब प्रश्न उत्तर'::text
FROM public.faqs
WHERE faqs.is_active IS TRUE
UNION ALL
SELECT exam_catalog.id, exam_catalog.name AS title, 'exam'::text, 'exam_catalog'::text,
  left(concat_ws(' ', exam_catalog.name, exam_catalog.slug), 10000),
  'exam exams pariksha परीक्षा entrance recruitment'::text
FROM public.exam_catalog
WHERE exam_catalog.is_active IS TRUE
UNION ALL
SELECT job_categories.id, job_categories.name, 'job_category'::text, 'job_categories'::text,
  left(concat_ws(' ', job_categories.name, job_categories.slug), 10000),
  'job jobs govt government sarkari naukri vacancy'::text
FROM public.job_categories
UNION ALL
SELECT result_categories.id, result_categories.name, 'result_category'::text, 'result_categories'::text,
  left(concat_ws(' ', result_categories.name, result_categories.slug), 10000),
  'result results parinam natija'::text
FROM public.result_categories
UNION ALL
SELECT answerkey_categories.id, answerkey_categories.name, 'answerkey_category'::text, 'answerkey_categories'::text,
  left(concat_ws(' ', answerkey_categories.name, answerkey_categories.slug), 10000),
  'answer key answerkey uttar kunji'::text
FROM public.answerkey_categories
UNION ALL
SELECT admitcard_categories.id, admitcard_categories.name, 'admitcard_category'::text, 'admitcard_categories'::text,
  left(concat_ws(' ', admitcard_categories.name, admitcard_categories.slug), 10000),
  'admit card hall ticket pravesh patra'::text
FROM public.admitcard_categories
UNION ALL
SELECT mock_categories.id, mock_categories.name, 'mock_category'::text, 'mock_categories'::text,
  left(concat_ws(' ', mock_categories.name), 10000),
  'mock test practice test category'::text
FROM public.mock_categories
UNION ALL
SELECT mock_subcategories.id, mock_subcategories.name, 'mock_subcategory'::text, 'mock_subcategories'::text,
  left(concat_ws(' ', mock_subcategories.name), 10000),
  'mock test practice test category'::text
FROM public.mock_subcategories
UNION ALL
SELECT mock_subjects.id, mock_subjects.name, 'mock_subject'::text, 'mock_subjects'::text,
  left(concat_ws(' ', mock_subjects.name), 10000),
  'subject vishay mock test'::text
FROM public.mock_subjects
UNION ALL
SELECT mock_topics.id, mock_topics.name, 'mock_topic'::text, 'mock_topics'::text,
  left(concat_ws(' ', mock_topics.name), 10000),
  'topic chapter vishay mock test'::text
FROM public.mock_topics
UNION ALL
SELECT mock_sections.id, mock_sections.name, 'mock_section'::text, 'mock_sections'::text,
  left(concat_ws(' ', mock_sections.name), 10000),
  'section mock test'::text
FROM public.mock_sections
UNION ALL
SELECT mock_subsections.id, mock_subsections.name, 'mock_subsection'::text, 'mock_subsections'::text,
  left(concat_ws(' ', mock_subsections.name), 10000),
  'subsection section mock test'::text
FROM public.mock_subsections;

GRANT SELECT ON public.search_index TO anon, authenticated;
