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

// ---- budget lines, revisions and expenses ----
export const selectBudgetLines = (dept: string) =>
  sb.from("dm_budget_lines").select("*").eq("department_id", dept).order("created_at", { ascending: false });
export const insertBudgetLine = (row: Record<string, any>) => sb.from("dm_budget_lines").insert(row).select("id").single();
export const updateBudgetLineRow = (id: string, patch: Record<string, any>) => sb.from("dm_budget_lines").update(patch).eq("id", id);
export const deleteBudgetLineRow = (id: string) => sb.from("dm_budget_lines").delete().eq("id", id);

export const selectBudgetRevisions = (lineIds: string[]) =>
  sb.from("dm_budget_revisions").select("*").in("line_id", lineIds).order("requested_at", { ascending: false });
export const insertBudgetRevision = (row: Record<string, any>) => sb.from("dm_budget_revisions").insert(row);
export const rpcDecideBudgetRevision = (revisionId: string, approve: boolean, comment: string) =>
  sb.rpc("dm_budget_decide_revision", { _id: revisionId, _approve: approve, _comment: comment });

export const selectExpenses = (dept: string) =>
  sb.from("dm_expenses").select("*").eq("department_id", dept).order("expense_date", { ascending: false }).order("created_at", { ascending: false });
export const insertExpense = (row: Record<string, any>) => sb.from("dm_expenses").insert(row).select("id").single();
export const updateExpenseRow = (id: string, patch: Record<string, any>) => sb.from("dm_expenses").update(patch).eq("id", id);
export const deleteExpenseRow = (id: string) => sb.from("dm_expenses").delete().eq("id", id);

// ---- dashboard counts (overview) ----
export const selectOverviewPlans = (dept: string, year: string) =>
  sb.from("dm_plans").select("id,status").eq("department_id", dept).eq("academic_year", year);
export const selectOverviewActivities = (dept: string, year: string) =>
  sb.from("dm_activities").select("id,status,progress_pct").eq("department_id", dept).eq("academic_year", year);
export const selectOverviewBudgetLines = (dept: string) =>
  sb.from("dm_budget_lines").select("id,plan_id,activity_id,proposed,approved,status").eq("department_id", dept);
export const selectOverviewExpenses = (dept: string) =>
  sb.from("dm_expenses").select("id,line_id,plan_id,activity_id,expense_date,amount").eq("department_id", dept);
export const selectPendingRevisions = () => sb.from("dm_budget_revisions").select("id,line_id,status").eq("status", "pending");

// ---- department teachers ----
export const rpcDeptTeachers = (deptId: string) => sb.rpc("dm_dept_teachers", { _dept: deptId });
export const selectDeptProfiles = () => sb.from("profiles").select("id,name,designation,dept").order("name");

// ---- evidence files (storage bucket "dept-evidence") ----
export const selectEvidence = (dept: string) =>
  sb.from("dm_evidence").select("*").eq("department_id", dept).order("uploaded_at", { ascending: false });
export const uploadEvidenceFile = (path: string, file: File, mime: string) =>
  sb.storage.from("dept-evidence").upload(path, file, { contentType: mime, upsert: false });
export const insertEvidence = (row: Record<string, any>) => sb.from("dm_evidence").insert(row).select("*").single();
export const removeEvidenceFiles = (paths: string[]) => sb.storage.from("dept-evidence").remove(paths);
export const signedEvidenceUrl = (filePath: string) => sb.storage.from("dept-evidence").createSignedUrl(filePath, 3600);
export const deleteEvidenceRow = (id: string) => sb.from("dm_evidence").delete().eq("id", id);
