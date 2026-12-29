ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS update_type text NOT NULL DEFAULT 'job',
  ADD COLUMN IF NOT EXISTS section_visibility jsonb NOT NULL DEFAULT '{
    "important_dates": true,
    "application_fee": true,
    "age_limit": true,
    "educational_qualification": true,
    "mode_of_selection": true,
    "how_to_fill_form": true,
    "documents": true,
    "vacancy_details": true,
    "physical_measurements": true,
    "medical_criteria": true
  }'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'jobs_update_type_check'
      AND conrelid = 'public.jobs'::regclass
  ) THEN
    ALTER TABLE public.jobs
      ADD CONSTRAINT jobs_update_type_check
      CHECK (update_type IN ('job', 'result', 'admit_card', 'answer_key'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'jobs_section_visibility_object_check'
      AND conrelid = 'public.jobs'::regclass
  ) THEN
    ALTER TABLE public.jobs
      ADD CONSTRAINT jobs_section_visibility_object_check
      CHECK (jsonb_typeof(section_visibility) = 'object');
  END IF;
END $$;
