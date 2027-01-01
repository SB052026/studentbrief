ALTER TABLE public.live_test_admissions
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS auth_session_id uuid REFERENCES auth.sessions(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS live_test_admissions_user_session_idx
  ON public.live_test_admissions (user_id, auth_session_id, expires_at);