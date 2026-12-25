-- Fill every nested Mock Test card with clearly labelled QA content.
-- This migration only inserts [DEMO] records; it does not alter or delete existing tests.

-- One demo test in every existing exam subcategory, including subcategories that already contain live tests.
insert into public.mock_tests (
  title,duration_minutes,total_questions,mock_category_id,mock_subcategory_id,
  test_type,negative_marking,total_marks
)
select '[DEMO] '||s.name||' | Sample Mock Test',10,5,s.category_id,s.id,'category',0,5
from public.mock_subcategories s
where not exists (
  select 1 from public.mock_tests t
  where t.mock_subcategory_id=s.id and t.title like '[DEMO]%'
);

insert into public.mock_questions (
  mock_test_id,question,option_a,option_b,option_c,option_d,correct_option,explanation
)
select t.id,q.question,q.a,q.b,q.c,q.d,q.correct,q.explanation
from public.mock_tests t
cross join (values
  ('[DEMO] Which planet is known as the Red Planet?','Venus','Mars','Jupiter','Mercury','B','Mars appears reddish because of iron oxide on its surface.'),
  ('[DEMO] What is the capital of India?','Mumbai','New Delhi','Kolkata','Chennai','B','New Delhi is the capital of India.'),
  ('[DEMO] Which gas do plants absorb during photosynthesis?','Oxygen','Nitrogen','Carbon dioxide','Hydrogen','C','Plants absorb carbon dioxide during photosynthesis.'),
  ('[DEMO] How many sides does a hexagon have?','Five','Six','Seven','Eight','B','A hexagon has six sides.'),
  ('[DEMO] Which is the largest ocean on Earth?','Atlantic','Indian','Arctic','Pacific','D','The Pacific Ocean is the largest ocean on Earth.')
) as q(question,a,b,c,d,correct,explanation)
where t.title like '[DEMO]%'
  and t.test_type='category'
  and not exists(select 1 from public.mock_questions mq where mq.mock_test_id=t.id);

-- Subject-wise mock path: subjects -> topics -> sections -> subsections -> tests.
insert into public.mock_subjects(name,icon,color)
select v.name,v.icon,v.color
from (values
  ('General Knowledge','🌍','#26075F'),
  ('Quantitative Aptitude','➗','#590981'),
  ('Logical Reasoning','🧩','#C22805'),
  ('English Language','📘','#F4640B')
) as v(name,icon,color)
where not exists(select 1 from public.mock_subjects s where s.name=v.name);

insert into public.mock_topics(subject_id,name,icon)
select s.id,v.topic_name,v.icon
from public.mock_subjects s
join (values
  ('General Knowledge','Indian Polity','🏛️'),
  ('General Knowledge','General Science','🔬'),
  ('Quantitative Aptitude','Arithmetic','➗'),
  ('Quantitative Aptitude','Number System','🔢'),
  ('Logical Reasoning','Analytical Reasoning','🧠'),
  ('Logical Reasoning','Verbal Reasoning','🔎'),
  ('English Language','Grammar','✍️'),
  ('English Language','Vocabulary','📖')
) as v(subject_name,topic_name,icon) on v.subject_name=s.name
where not exists(select 1 from public.mock_topics t where t.subject_id=s.id and t.name=v.topic_name);

insert into public.mock_sections(topic_id,name,icon)
select t.id,'DEMO Practice Section','📝'
from public.mock_topics t
where not exists(select 1 from public.mock_sections s where s.topic_id=t.id and s.name='DEMO Practice Section');

insert into public.mock_subsections(section_id,name,icon)
select s.id,'DEMO Practice Unit','🧪'
from public.mock_sections s
where s.name='DEMO Practice Section'
  and not exists(select 1 from public.mock_subsections ss where ss.section_id=s.id and ss.name='DEMO Practice Unit');

insert into public.mock_tests (
  title,duration_minutes,total_questions,subject_id,topic_id,section_id,subsection_id,
  test_type,negative_marking,total_marks
)
select '[DEMO] '||sub.name||' | Subject Practice Test',
       10,5,topic.subject_id,topic.id,section.id,sub.id,'subject',0,5
from public.mock_subsections sub
join public.mock_sections section on section.id=sub.section_id
join public.mock_topics topic on topic.id=section.topic_id
where sub.name='DEMO Practice Unit'
  and not exists(select 1 from public.mock_tests t where t.subsection_id=sub.id and t.title like '[DEMO]%');

insert into public.mock_questions (
  mock_test_id,question,option_a,option_b,option_c,option_d,correct_option,explanation
)
select t.id,q.question,q.a,q.b,q.c,q.d,q.correct,q.explanation
from public.mock_tests t
cross join (values
  ('[DEMO] Which planet is known as the Red Planet?','Venus','Mars','Jupiter','Mercury','B','Mars appears reddish because of iron oxide on its surface.'),
  ('[DEMO] What is the capital of India?','Mumbai','New Delhi','Kolkata','Chennai','B','New Delhi is the capital of India.'),
  ('[DEMO] Which gas do plants absorb during photosynthesis?','Oxygen','Nitrogen','Carbon dioxide','Hydrogen','C','Plants absorb carbon dioxide during photosynthesis.'),
  ('[DEMO] How many sides does a hexagon have?','Five','Six','Seven','Eight','B','A hexagon has six sides.'),
  ('[DEMO] Which is the largest ocean on Earth?','Atlantic','Indian','Arctic','Pacific','D','The Pacific Ocean is the largest ocean on Earth.')
) as q(question,a,b,c,d,correct,explanation)
where t.title like '[DEMO]%' and t.test_type='subject'
  and not exists(select 1 from public.mock_questions mq where mq.mock_test_id=t.id);
