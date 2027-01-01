ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS dob date;

CREATE OR REPLACE FUNCTION private.validate_student_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  calculated_age integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.mobile IS NOT NULL AND btrim(NEW.mobile) <> ''
       AND NEW.mobile !~ '^[6-9][0-9]{9}$' THEN
      RAISE EXCEPTION 'Mobile must be a valid 10-digit Indian mobile number'
        USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.dob IS NOT NULL THEN
      calculated_age := date_part('year', age(current_date, NEW.dob))::integer;
      IF calculated_age < 13 OR calculated_age > 100 OR NEW.age IS DISTINCT FROM calculated_age THEN
        RAISE EXCEPTION 'Age must match date of birth and be between 13 and 100'
          USING ERRCODE = 'check_violation';
      END IF;
    ELSIF NEW.age IS NOT NULL THEN
      RAISE EXCEPTION 'Date of birth is required when age is provided'
        USING ERRCODE = 'check_violation';
    END IF;
  ELSE
    IF NEW.mobile IS DISTINCT FROM OLD.mobile
       AND (NEW.mobile IS NULL OR NEW.mobile !~ '^[6-9][0-9]{9}$') THEN
      RAISE EXCEPTION 'Mobile must be a valid 10-digit Indian mobile number'
        USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.dob IS DISTINCT FROM OLD.dob OR NEW.age IS DISTINCT FROM OLD.age THEN
      IF NEW.dob IS NULL THEN
        RAISE EXCEPTION 'Date of birth is required'
          USING ERRCODE = 'check_violation';
      END IF;
      calculated_age := date_part('year', age(current_date, NEW.dob))::integer;
      IF calculated_age < 13 OR calculated_age > 100 OR NEW.age IS DISTINCT FROM calculated_age THEN
        RAISE EXCEPTION 'Age must match date of birth and be between 13 and 100'
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_student_profile_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS users_validate_student_profile_fields ON public.users;
CREATE TRIGGER users_validate_student_profile_fields
BEFORE INSERT OR UPDATE ON public.users
FOR EACH ROW
EXECUTE FUNCTION private.validate_student_profile_fields();
