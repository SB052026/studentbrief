-- Nested Latest Updates demo content.
-- All inserted rows are visibly marked as DEMO and are safe for QA only.
-- Existing records are never updated or deleted.

-- Latest Jobs: two complete sample recruitments per existing job category.
insert into public.jobs (
  category_id, title, description, published_date, last_date, exam_date,
  physical_date, medical_date, age_min, age_max, education, documents,
  physical_measurements, medical_criteria, apply_link,
  description, age_criteria, fee_criteria, application_fee, vacancy_details, selection_process
)
select
  c.id,
  '[DEMO] ' || case
    when lower(c.slug) like '%ssc%' then case when sample.n = 1 then 'SSC CGL 2026 Vacancy' else 'SSC CHSL 2026 Vacancy' end
    when lower(c.slug) like '%police%' then case when sample.n = 1 then 'UP Police Vacancy 2026' else 'Delhi Police Constable Vacancy 2026' end
    when lower(c.slug) like '%upsc%' then case when sample.n = 1 then 'UPSC Civil Services Vacancy 2026' else 'UPSC CAPF Vacancy 2026' end
    when lower(c.slug) like '%nda%' then case when sample.n = 1 then 'NDA 2026 Recruitment' else 'NDA Technical Entry 2026' end
    else c.name || case when sample.n = 1 then ' Recruitment 2026' else ' Recruitment Phase 2 2026' end
  end,
  'DEMO DATA ONLY. This sample recruitment is fictional and exists only to test the StudentBrief page layout and navigation. Do not treat it as an official notification.',
  current_date,
  current_date + case when sample.n = 1 then 30 else 45 end,
  current_date + 75,
  current_date + 95,
  current_date + 110,
  18, 30,
  case when lower(c.slug) like '%ssc%' or lower(c.slug) like '%upsc%'
       then 'Bachelor degree from a recognised university (demo eligibility).'
       when lower(c.slug) like '%police%' or lower(c.slug) like '%nda%'
       then '10+2 pass from a recognised board; subject requirements depend on post (demo eligibility).'
       else '10+2 or graduation, as applicable to the sample post (demo eligibility).' end,
  null,
  'DEMO DATA ONLY. Fictional recruitment listing created for page testing.',
  '[{"category":"General", photograph, signature, educational certificates and category certificate if applicable.',
  'Computer Based Test, skill/physical test where applicable, document verification and medical examination (demo process).',
  'Demo standard: height 170 cm (male), 157 cm (female); physical standards vary by post.',
  'Medical fitness as per sample recruitment rules; vision and general health assessment (demo only).',
  case when sample.n = 1 then 'Total sample vacancies: 1,250 (DEMO). UR: 500, OBC: 338, SC: 188, ST: 94, EWS: 130.'
       else 'Total sample vacancies: 840 (DEMO). UR: 340, OBC: 226, SC: 126, ST: 68, EWS: 80.' end,
  'DEMO ONLY: General/OBC ₹100; SC/ST/PwBD/Women ₹0. No payment is due.',
  '[{"category":"General","min_age":18,"max_age":30,"relaxation":"No relaxation (demo)"},{"category":"OBC","min_age":18,"max_age":33,"relaxation":"3 years (demo)"},{"category":"SC/ST","min_age":18,"max_age":35,"relaxation":"5 years (demo)"}]'::jsonb,
  '[{"category":"General","fee":"100"},{"category":"OBC","fee":"100"},{"category":"SC/ST/PwBD/Women","fee":"0"}]'::jsonb
from public.job_categories c
cross join (values (1), (2)) as sample(n)
where not exists (
  select 1 from public.jobs j
  where j.category_id = c.id
    and j.title = '[DEMO] ' || case
      when lower(c.slug) like '%ssc%' then case when sample.n = 1 then 'SSC CGL 2026 Vacancy' else 'SSC CHSL 2026 Vacancy' end
      when lower(c.slug) like '%police%' then case when sample.n = 1 then 'UP Police Vacancy 2026' else 'Delhi Police Constable Vacancy 2026' end
      when lower(c.slug) like '%upsc%' then case when sample.n = 1 then 'UPSC Civil Services Vacancy 2026' else 'UPSC CAPF Vacancy 2026' end
      when lower(c.slug) like '%nda%' then case when sample.n = 1 then 'NDA 2026 Recruitment' else 'NDA Technical Entry 2026' end
      else c.name || case when sample.n = 1 then ' Recruitment 2026' else ' Recruitment Phase 2 2026' end
    end
);

-- Latest Results: two sample result notices per existing category.
insert into public.results (
  category_id, title, published_date, exam_date, result_date,
  organization, post_name, total_vacancies, result_status, result_link, description
)
select c.id,
       '[DEMO] ' || c.name || case when sample.n = 1 then ' 2026 Final Result' else ' 2026 Tier 1 Result' end,
       current_date, current_date - 45, current_date - 2,
       'StudentBrief QA Demo', 'Sample Competitive Examination',
       case when sample.n = 1 then 1250 else 840 end,
       'DEMO - NOT OFFICIAL', null,
       'DEMO DATA ONLY. Fictional result notice for page testing. Organization: StudentBrief QA Demo. Sample status: result declared for layout testing. Merit list, score card and cut-off details are not official.'
from public.result_categories c
cross join (values (1), (2)) as sample(n)
where not exists (
  select 1 from public.results r
  where r.category_id = c.id
    and r.title = '[DEMO] ' || c.name || case when sample.n = 1 then ' 2026 Final Result' else ' 2026 Tier 1 Result' end
);

-- Admit Cards: schema fields match the existing Admin form.
insert into public.admitcards (
  category_id, title, published_date, exam_date, organization, post_name, download_last_date, admitcard_status, admitcard_link, description
)
select c.id,
       '[DEMO] ' || c.name || case when sample.n = 1 then ' 2026 Admit Card' else ' 2026 Exam Hall Ticket' end,
       current_date, current_date + case when sample.n = 1 then 21 else 35 end,
       'StudentBrief QA Demo', 'Sample Examination', current_date + 20,
       'DEMO - NOT OFFICIAL', null,
       'DEMO DATA ONLY. Fictional hall-ticket notice for testing. Release date: ' || to_char(current_date, 'DD Mon YYYY') ||
       '. Exam date: ' || to_char(current_date + case when sample.n = 1 then 21 else 35 end, 'DD Mon YYYY') ||
       '. Download window and candidate instructions are sample text only. No real admit card is available.'
from public.admitcard_categories c
cross join (values (1), (2)) as sample(n)
where not exists (
  select 1 from public.admitcards a
  where a.category_id = c.id
    and a.title = '[DEMO] ' || c.name || case when sample.n = 1 then ' 2026 Admit Card' else ' 2026 Exam Hall Ticket' end
);

-- Answer Keys: schema fields match the existing Admin form.
insert into public.answerkeys (
  category_id, title, published_date, exam_date, organization, post_name, objection_last_date, answerkey_status, answerkey_link, description
)
select c.id,
       '[DEMO] ' || c.name || case when sample.n = 1 then ' 2026 Provisional Answer Key' else ' 2026 Final Answer Key' end,
       current_date, current_date - case when sample.n = 1 then 14 else 28 end,
       'StudentBrief QA Demo', 'Sample Examination', current_date + 7,
       'DEMO - NOT OFFICIAL', null,
       'DEMO DATA ONLY. Fictional answer-key notice for testing. Exam date: ' ||
       to_char(current_date - case when sample.n = 1 then 14 else 28 end, 'DD Mon YYYY') ||
       '. Objection window: 7 days from sample publication. Response sheet, answer key PDF and objection process are sample-only. No official answer key is provided.'
from public.answerkey_categories c
cross join (values (1), (2)) as sample(n)
where not exists (
  select 1 from public.answerkeys a
  where a.category_id = c.id
    and a.title = '[DEMO] ' || c.name || case when sample.n = 1 then ' 2026 Provisional Answer Key' else ' 2026 Final Answer Key' end
);
