-- Requires the existing Department Management schema: departments, can_manage_dept(uuid), dm_can_read(uuid).
DO $$ BEGIN
  IF to_regclass('public.departments') IS NULL OR to_regprocedure('public.can_manage_dept(uuid)') IS NULL OR to_regprocedure('public.dm_can_read(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Install the existing Department Management schema before this update.';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.dept_supervision_logs (
  department_id uuid NOT NULL REFERENCES public.departments(id),
  academic_year text NOT NULL,
  id text NOT NULL,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  deleted_at timestamptz,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (department_id, academic_year, id),
  CHECK (jsonb_typeof(content) = 'object')
);
GRANT SELECT, INSERT, UPDATE ON public.dept_supervision_logs TO authenticated;
GRANT ALL ON public.dept_supervision_logs TO service_role;
ALTER TABLE public.dept_supervision_logs ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.dept_monthly_reviews (
  department_id uuid NOT NULL REFERENCES public.departments(id),
  academic_year text NOT NULL,
  id text NOT NULL,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  deleted_at timestamptz,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (department_id, academic_year, id),
  CHECK (jsonb_typeof(content) = 'object')
);
GRANT SELECT, INSERT, UPDATE ON public.dept_monthly_reviews TO authenticated;
GRANT ALL ON public.dept_monthly_reviews TO service_role;
ALTER TABLE public.dept_monthly_reviews ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.dept_meetings (
  department_id uuid NOT NULL REFERENCES public.departments(id),
  academic_year text NOT NULL,
  id text NOT NULL,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  deleted_at timestamptz,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (department_id, academic_year, id),
  CHECK (jsonb_typeof(content) = 'object')
);
GRANT SELECT, INSERT, UPDATE ON public.dept_meetings TO authenticated;
GRANT ALL ON public.dept_meetings TO service_role;
ALTER TABLE public.dept_meetings ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.dept_supervision_touch()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.department_id IS DISTINCT FROM OLD.department_id OR NEW.academic_year IS DISTINCT FROM OLD.academic_year OR NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'An existing record cannot be moved to a different department or year.';
    END IF;
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
  ELSE
    NEW.created_by := auth.uid();
    NEW.created_at := now();
  END IF;
  NEW.updated_by := auth.uid();
  NEW.updated_at := now();
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.dept_supervision_touch() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dept_supervision_touch() TO authenticated, service_role;

DROP POLICY IF EXISTS dept_supervision_read ON public.dept_supervision_logs;
CREATE POLICY dept_supervision_read ON public.dept_supervision_logs FOR SELECT TO authenticated USING (public.dm_can_read(department_id));
DROP POLICY IF EXISTS dept_supervision_insert ON public.dept_supervision_logs;
CREATE POLICY dept_supervision_insert ON public.dept_supervision_logs FOR INSERT TO authenticated WITH CHECK (public.can_manage_dept(department_id));
DROP POLICY IF EXISTS dept_supervision_update ON public.dept_supervision_logs;
CREATE POLICY dept_supervision_update ON public.dept_supervision_logs FOR UPDATE TO authenticated USING (public.can_manage_dept(department_id)) WITH CHECK (public.can_manage_dept(department_id));
DROP TRIGGER IF EXISTS dept_supervision_touch ON public.dept_supervision_logs;
CREATE TRIGGER dept_supervision_touch BEFORE INSERT OR UPDATE ON public.dept_supervision_logs FOR EACH ROW EXECUTE FUNCTION public.dept_supervision_touch();

DROP POLICY IF EXISTS dept_reviews_read ON public.dept_monthly_reviews;
CREATE POLICY dept_reviews_read ON public.dept_monthly_reviews FOR SELECT TO authenticated USING (public.dm_can_read(department_id));
DROP POLICY IF EXISTS dept_reviews_insert ON public.dept_monthly_reviews;
CREATE POLICY dept_reviews_insert ON public.dept_monthly_reviews FOR INSERT TO authenticated WITH CHECK (public.can_manage_dept(department_id));
DROP POLICY IF EXISTS dept_reviews_update ON public.dept_monthly_reviews;
CREATE POLICY dept_reviews_update ON public.dept_monthly_reviews FOR UPDATE TO authenticated USING (public.can_manage_dept(department_id)) WITH CHECK (public.can_manage_dept(department_id));
DROP TRIGGER IF EXISTS dept_supervision_touch ON public.dept_monthly_reviews;
CREATE TRIGGER dept_supervision_touch BEFORE INSERT OR UPDATE ON public.dept_monthly_reviews FOR EACH ROW EXECUTE FUNCTION public.dept_supervision_touch();

DROP POLICY IF EXISTS dept_meetings_read ON public.dept_meetings;
CREATE POLICY dept_meetings_read ON public.dept_meetings FOR SELECT TO authenticated USING (public.dm_can_read(department_id));
DROP POLICY IF EXISTS dept_meetings_insert ON public.dept_meetings;
CREATE POLICY dept_meetings_insert ON public.dept_meetings FOR INSERT TO authenticated WITH CHECK (public.can_manage_dept(department_id));
DROP POLICY IF EXISTS dept_meetings_update ON public.dept_meetings;
CREATE POLICY dept_meetings_update ON public.dept_meetings FOR UPDATE TO authenticated USING (public.can_manage_dept(department_id)) WITH CHECK (public.can_manage_dept(department_id));
DROP TRIGGER IF EXISTS dept_supervision_touch ON public.dept_meetings;
CREATE TRIGGER dept_supervision_touch BEFORE INSERT OR UPDATE ON public.dept_meetings FOR EACH ROW EXECUTE FUNCTION public.dept_supervision_touch();

COMMENT ON COLUMN public.dept_supervision_logs.deleted_at IS 'Deletion marker retained so legacy device imports cannot resurrect removed records.';
COMMENT ON COLUMN public.dept_meetings.deleted_at IS 'Deletion marker retained so legacy device imports cannot resurrect removed records.';