-- STEP 1 of 2 (run this ALONE, first): add the two new main roles.
--   administration   = sits between Admin and Department Head (read-only oversight of teachers, plans, diaries, SQC)
--   department_head  = Department Head becomes a real role (kept in step with the existing department_heads table)
-- Safe to run more than once. Changes nothing else. Wait until it finishes, THEN run 53_roles_step2_access.sql.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'administration';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'department_head';
