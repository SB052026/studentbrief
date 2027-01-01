ALTER TABLE public.live_test_registrations
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT;

CREATE UNIQUE INDEX IF NOT EXISTS live_test_registrations_user_test_unique
  ON public.live_test_registrations (user_id, test_start_at)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS live_test_registrations_user_id_idx
  ON public.live_test_registrations (user_id)
  WHERE user_id IS NOT NULL;

ALTER TABLE public.live_test_registrations ENABLE ROW LEVEL SECURITY;
