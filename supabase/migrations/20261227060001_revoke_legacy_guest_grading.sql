-- Remove the legacy browser-callable guest grading endpoint after the
-- Next.js server route is deployed and using grade_guest_practice_secure.
REVOKE ALL ON FUNCTION public.grade_guest_practice(text, uuid, jsonb)
  FROM PUBLIC, anon, authenticated;
