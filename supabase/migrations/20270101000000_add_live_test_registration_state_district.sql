ALTER TABLE public.live_test_registrations
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS district text;
