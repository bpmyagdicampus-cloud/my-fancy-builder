import { supabase } from "@/integrations/supabase/client";

// Department Management data access (docs/phase6/40_dept_mgmt.sql & 41_dept_evidence_storage.sql).
// Every call runs WITH the signed-in user's login, so the database's row-level security decides
// what each person may read or change. lib/dm.ts keeps the rules and shaping; this file only talks to the database.
// Behaviour is unchanged. This file is filled in section by section.
const sb = supabase as any;

// ---- academic years ----
export const selectAcademicYears = () => sb.from("academic_years").select("id,name,is_active").order("created_at");

// ---- plans and their revisions ----
export const selectPlans = (dept: string, year: string) =>
  sb.from("dm_plans").select("*").eq("department_id", dept).eq("academic_year", year).order("created_at", { ascending: false });
export const selectPlanRevisions = (planId: string) =>
  sb.from("dm_plan_revisions").select("id,version,snapshot,changed_at").eq("plan_id", planId).order("version", { ascending: false });
export const insertPlan = (row: Record<string, any>) => sb.from("dm_plans").insert(row).select("id").single();
export const updatePlanRow = (id: string, patch: Record<string, any>) => sb.from("dm_plans").update(patch).eq("id", id);
export const deletePlanRow = (id: string) => sb.from("dm_plans").delete().eq("id", id);

// ---- activities ----
export const selectActivities = (dept: string, year: string) =>
  sb.from("dm_activities").select("*").eq("department_id", dept).eq("academic_year", year).order("created_at", { ascending: false });
export const insertActivity = (row: Record<string, any>) => sb.from("dm_activities").insert(row).select("id").single();
export const updateActivityRow = (id: string, patch: Record<string, any>) => sb.from("dm_activities").update(patch).eq("id", id);
export const deleteActivityRow = (id: string) => sb.from("dm_activities").delete().eq("id", id);
