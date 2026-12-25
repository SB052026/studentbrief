-- Clearly labelled, reversible-by-query demo content for QA.
-- This migration inserts only rows with [DEMO] markers and never edits or deletes user content.

-- Jobs: one demo listing in every existing job category.
insert into public.jobs (
  category_id, title, published_date, last_date, age_min, age_max, education,
  documents, apply_link, description, age_criteria, fee_criteria,
  application_fee, vacancy_details, selection_process
)
select c.id,
       '[DEMO] ' || c.name || ' | Sample Recruitment Notice',
       current_date, current_date + 30, 18, 30, 'Graduation / relevant qualification (demo)',
       'Demo: identity proof, photograph, signature and qualification certificate.',
       null,
       'DEMO DATA ONLY. This is a sample listing for website testing, not a real recruitment notice.',
       '{"minimum":18,"maximum":30,"note":"Demo values only"}'::jsonb,
       '{"general":"Demo fee: ₹100","reserved":"Demo fee: ₹0"}'::jsonb,
       'DEMO ONLY - not payable',
       'Sample vacancy count: 100 (demo only)',
       'Written examination, document verification (demo flow)'
from public.job_categories c
where not exists (
  select 1 from public.jobs j
  where j.category_id = c.id and j.title like '[DEMO]%'
);

-- Results: one demo result in every existing result category.
insert into public.results (
  category_id, title, published_date, exam_date, result_date,
  organization, post_name, total_vacancies, result_status, result_link, description
)
select c.id,
       '[DEMO] ' || c.name || ' | Sample Result',
       current_date, current_date - 45, current_date,
       'StudentBrief QA Demo', 'Sample Examination', 100,
       'DEMO - NOT OFFICIAL', null,
       'DEMO DATA ONLY. No real result has been published. This row exists only to test listing and detail pages.'
from public.result_categories c
where not exists (
  select 1 from public.results r
  where r.category_id = c.id and r.title like '[DEMO]%'
);

-- Admit cards: one demo card in every existing admit-card category.
insert into public.admitcards (
  category_id, title, published_date, exam_date, organization,
  post_name, download_last_date, admitcard_status, admitcard_link, description
)
select c.id,
       '[DEMO] ' || c.name || ' | Sample Hall Ticket',
       current_date, current_date + 21,
       'StudentBrief QA Demo', 'Sample Examination',
       current_date + 20, 'DEMO - NOT OFFICIAL', null,
       'DEMO DATA ONLY. This is not a valid admit card and has no real download link.'
from public.admitcard_categories c
where not exists (
  select 1 from public.admitcards a
  where a.category_id = c.id and a.title like '[DEMO]%'
);

-- Answer keys: one demo item in every existing answer-key category.
insert into public.answerkeys (
  category_id, title, published_date, exam_date, organization,
  post_name, objection_last_date, answerkey_status, answerkey_link, description
)
select c.id,
       '[DEMO] ' || c.name || ' | Sample Answer Key',
       current_date, current_date - 14,
       'StudentBrief QA Demo', 'Sample Examination',
       current_date + 7, 'DEMO - NOT OFFICIAL', null,
       'DEMO DATA ONLY. This is not an official answer key and has no real objection link.'
from public.answerkey_categories c
where not exists (
  select 1 from public.answerkeys a
  where a.category_id = c.id and a.title like '[DEMO]%'
);

-- Mock test: give every current exam category a subcategory and one working sample test.
insert into public.mock_subcategories (category_id, name, icon)
select c.id, 'DEMO Practice Set', '🧪'
from public.mock_categories c
where not exists (
  select 1 from public.mock_subcategories s
  where s.category_id = c.id and s.name = 'DEMO Practice Set'
);

insert into public.mock_tests (
  title, duration_minutes, total_questions, mock_category_id,
  mock_subcategory_id, test_type, negative_marking, total_marks
)
select '[DEMO] ' || c.name || ' | Starter Mock Test',
       10, 5, c.id, s.id, 'category', 0, 5
from public.mock_categories c
join public.mock_subcategories s
  on s.category_id = c.id and s.name = 'DEMO Practice Set'
where not exists (
  select 1 from public.mock_tests t
  where t.mock_subcategory_id = s.id and t.title like '[DEMO]%'
);

insert into public.mock_questions (
  mock_test_id, question, option_a, option_b, option_c, option_d,
  correct_option, explanation
)
select t.id, q.question, q.a, q.b, q.c, q.d, q.correct, q.explanation
from public.mock_tests t
cross join (values
  ('[DEMO] Which planet is known as the Red Planet?', 'Venus', 'Mars', 'Jupiter', 'Mercury', 'B', 'Mars appears reddish because of iron oxide on its surface.'),
  ('[DEMO] What is the capital of India?', 'Mumbai', 'New Delhi', 'Kolkata', 'Chennai', 'B', 'New Delhi is the capital of India.'),
  ('[DEMO] Which gas do plants absorb during photosynthesis?', 'Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen', 'C', 'Plants absorb carbon dioxide and release oxygen during photosynthesis.'),
  ('[DEMO] How many sides does a hexagon have?', 'Five', 'Six', 'Seven', 'Eight', 'B', 'A hexagon has six sides.'),
  ('[DEMO] Which is the largest ocean on Earth?', 'Atlantic', 'Indian', 'Arctic', 'Pacific', 'D', 'The Pacific Ocean is the largest ocean on Earth.')
) as q(question,a,b,c,d,correct,explanation)
where t.title like '[DEMO]%'
  and not exists (
    select 1 from public.mock_questions mq
    where mq.mock_test_id = t.id and mq.question = q.question
  );

-- PYP: two clearly marked sample papers, each with five practice questions.
insert into public.pyp (exam_name, year, file_url)
select v.exam_name, v.year, null
from (values
  ('[DEMO] General Competitive Exam | Sample Previous Year Paper', 2024),
  ('[DEMO] General Competitive Exam | Sample Practice Paper', 2023)
) as v(exam_name, year)
where not exists (
  select 1 from public.pyp p where p.exam_name = v.exam_name
);

insert into public.pyp_questions (
  pyp_id, question, option_a, option_b, option_c, option_d,
  correct_option, explanation
)
select p.id, q.question, q.a, q.b, q.c, q.d, q.correct, q.explanation
from public.pyp p
cross join (values
  ('[DEMO] Which planet is known as the Red Planet?', 'Venus', 'Mars', 'Jupiter', 'Mercury', 'B', 'Mars appears reddish because of iron oxide on its surface.'),
  ('[DEMO] What is the capital of India?', 'Mumbai', 'New Delhi', 'Kolkata', 'Chennai', 'B', 'New Delhi is the capital of India.'),
  ('[DEMO] Which gas do plants absorb during photosynthesis?', 'Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen', 'C', 'Plants absorb carbon dioxide during photosynthesis.'),
  ('[DEMO] How many sides does a hexagon have?', 'Five', 'Six', 'Seven', 'Eight', 'B', 'A hexagon has six sides.'),
  ('[DEMO] Which is the largest ocean on Earth?', 'Atlantic', 'Indian', 'Arctic', 'Pacific', 'D', 'The Pacific Ocean is the largest ocean on Earth.')
) as q(question,a,b,c,d,correct,explanation)
where p.exam_name like '[DEMO]%'
  and not exists (
    select 1 from public.pyp_questions pq
    where pq.pyp_id = p.id and pq.question = q.question
  );
