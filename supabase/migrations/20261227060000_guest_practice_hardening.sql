-- Harden guest practice question delivery and add server-only grading/rate-limit RPCs.
-- PostgreSQL 17 supports security_invoker views.

ALTER VIEW public.guest_mock_questions SET (security_invoker = true);
ALTER VIEW public.guest_pyp_questions SET (security_invoker = true);

DROP POLICY IF EXISTS guest_anon_read_mock_questions ON public.mock_questions;
CREATE POLICY guest_anon_read_mock_questions
  ON public.mock_questions FOR SELECT TO anon USING (true);
DROP POLICY IF EXISTS guest_anon_read_pyp_questions ON public.pyp_questions;
CREATE POLICY guest_anon_read_pyp_questions
  ON public.pyp_questions FOR SELECT TO anon USING (true);

REVOKE ALL ON TABLE public.mock_questions FROM anon, PUBLIC;
REVOKE ALL ON TABLE public.pyp_questions FROM anon, PUBLIC;

GRANT SELECT (id, mock_test_id, question, option_a, option_b, option_c, option_d,
  created_at, question_image, option_a_image, option_b_image, option_c_image, option_d_image)
  ON TABLE public.mock_questions TO anon;
GRANT SELECT (id, pyp_id, question, option_a, option_b, option_c, option_d,
  created_at, question_image, option_a_image, option_b_image, option_c_image, option_d_image)
  ON TABLE public.pyp_questions TO anon;

GRANT SELECT ON public.guest_mock_questions, public.guest_pyp_questions TO anon, authenticated;

CREATE TABLE IF NOT EXISTS private.guest_practice_rate_limits (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip_hash text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('mock', 'pyp')),
  test_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS guest_practice_rate_limits_lookup_idx
  ON private.guest_practice_rate_limits (ip_hash, created_at DESC);
ALTER TABLE private.guest_practice_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.guest_practice_rate_limits FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.consume_guest_practice_rate_limit_internal(
  p_ip_hash text, p_kind text, p_test_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_global_count integer;
  v_test_count integer;
BEGIN
  IF p_ip_hash IS NULL OR length(p_ip_hash) <> 64
     OR p_kind NOT IN ('mock', 'pyp') OR p_test_id IS NULL THEN
    RAISE EXCEPTION 'Invalid rate-limit request' USING errcode = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_ip_hash, 0)
  );

  DELETE FROM private.guest_practice_rate_limits
  WHERE ip_hash = p_ip_hash AND created_at < now() - interval '30 days';

  SELECT count(*)::integer INTO v_global_count
  FROM private.guest_practice_rate_limits
  WHERE ip_hash = p_ip_hash AND created_at > now() - interval '24 hours';

  SELECT count(*)::integer INTO v_test_count
  FROM private.guest_practice_rate_limits
  WHERE ip_hash = p_ip_hash AND kind = p_kind AND test_id = p_test_id
    AND created_at > now() - interval '24 hours';

  IF v_global_count >= 30 OR v_test_count >= 5 THEN
    RETURN false;
  END IF;

  INSERT INTO private.guest_practice_rate_limits (ip_hash, kind, test_id)
  VALUES (p_ip_hash, p_kind, p_test_id);
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION private.consume_guest_practice_rate_limit_internal(text, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.consume_guest_practice_rate_limit_internal(text, text, uuid)
  TO service_role;

CREATE OR REPLACE FUNCTION public.consume_guest_practice_rate_limit(
  p_ip_hash text, p_kind text, p_test_id uuid
)
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.consume_guest_practice_rate_limit_internal(p_ip_hash, p_kind, p_test_id);
$function$;
REVOKE ALL ON FUNCTION public.consume_guest_practice_rate_limit(text, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_guest_practice_rate_limit(text, text, uuid)
  TO service_role;

CREATE OR REPLACE FUNCTION private.grade_guest_practice_internal(
  p_kind text, p_test_id uuid, p_answers jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_total integer := 0;
  v_correct integer := 0;
  v_wrong integer := 0;
  v_skipped integer := 0;
  v_max_marks numeric := 0;
  v_answer_count integer := 0;
BEGIN
  IF p_kind IS NULL OR p_kind NOT IN ('mock', 'pyp') OR p_test_id IS NULL
     OR jsonb_typeof(coalesce(p_answers, '{}'::jsonb)) <> 'object'
     OR pg_column_size(coalesce(p_answers, '{}'::jsonb)) > 32768 THEN
    RAISE EXCEPTION 'Invalid practice submission' USING errcode = '22023';
  END IF;

  SELECT count(*)::integer INTO v_answer_count
  FROM jsonb_object_keys(coalesce(p_answers, '{}'::jsonb));
  IF v_answer_count > 200 THEN
    RAISE EXCEPTION 'Too many answers' USING errcode = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_each_text(coalesce(p_answers, '{}'::jsonb)) a
    WHERE a.value IS NULL OR upper(a.value) NOT IN ('A', 'B', 'C', 'D')
  ) THEN
    RAISE EXCEPTION 'Invalid answer option' USING errcode = '22023';
  END IF;

  IF p_kind = 'mock' THEN
    SELECT coalesce(total_marks, total_questions, 0)::numeric INTO v_max_marks
    FROM public.mock_tests WHERE id = p_test_id;

    SELECT count(*)::integer,
      count(*) FILTER (WHERE upper(coalesce(p_answers ->> q.id::text, '')) = upper(q.correct_option))::integer,
      count(*) FILTER (WHERE upper(coalesce(p_answers ->> q.id::text, '')) IN ('A','B','C','D')
        AND upper(p_answers ->> q.id::text) <> upper(q.correct_option))::integer
    INTO v_total, v_correct, v_wrong
    FROM public.mock_questions q WHERE q.mock_test_id = p_test_id;
  ELSE
    SELECT count(*)::integer,
      count(*) FILTER (WHERE upper(coalesce(p_answers ->> q.id::text, '')) = upper(q.correct_option))::integer,
      count(*) FILTER (WHERE upper(coalesce(p_answers ->> q.id::text, '')) IN ('A','B','C','D')
        AND upper(p_answers ->> q.id::text) <> upper(q.correct_option))::integer
    INTO v_total, v_correct, v_wrong
    FROM public.pyp_questions q WHERE q.pyp_id = p_test_id;
  END IF;

  IF v_total = 0 THEN
    RAISE EXCEPTION 'No questions found for this practice' USING errcode = 'P0002';
  END IF;

  v_skipped := greatest(v_total - v_correct - v_wrong, 0);
  IF v_max_marks IS NULL OR v_max_marks <= 0 THEN
    v_max_marks := v_total;
  END IF;

  RETURN jsonb_build_object(
    'total_questions', v_total,
    'correct_count', v_correct,
    'wrong_count', v_wrong,
    'skipped_count', v_skipped,
    'accuracy', round((v_correct::numeric / v_total) * 100, 2),
    'marks_obtained', round((v_correct::numeric / v_total) * v_max_marks, 2),
    'max_marks', v_max_marks
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.grade_guest_practice_internal(text, uuid, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.grade_guest_practice_internal(text, uuid, jsonb)
  TO service_role;

CREATE OR REPLACE FUNCTION public.grade_guest_practice_secure(
  p_kind text, p_test_id uuid, p_answers jsonb
)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT private.grade_guest_practice_internal(p_kind, p_test_id, p_answers);
$function$;
REVOKE ALL ON FUNCTION public.grade_guest_practice_secure(text, uuid, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grade_guest_practice_secure(text, uuid, jsonb)
  TO service_role;
