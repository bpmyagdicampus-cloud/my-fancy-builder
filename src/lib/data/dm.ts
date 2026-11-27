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

// ---- Home action summary ----
export const selectSubmittedPlans = () => sb.from("dm_plans").select("id").eq("status", "submitted");
export const selectSubmittedBudgetLines = () => sb.from("dm_budget_lines").select("id").eq("status", "submitted");
export const selectPendingRevisionIds = () => sb.from("dm_budget_revisions").select("id").eq("status", "pending");
export const selectDraftPlans = (deptIds: string[]) => sb.from("dm_plans").select("id").in("department_id", deptIds).eq("status", "draft");
export const selectDraftBudgetLines = (deptIds: string[]) =>
  sb.from("dm_budget_lines").select("id").in("department_id", deptIds).eq("status", "draft");
/** teacherId null means "all requests" (administration); otherwise only that teacher's own. RLS still applies. */
export const selectPendingSqcRequests = (teacherId: string | null, statuses: string[]) => {
  const query = sb.from("sqc_reports").select("id,status,submit_for_request")
    .eq("submit_for_request", true).in("status", statuses);
  return teacherId ? query.eq("teacher_id", teacherId) : query;
};
export const selectMyActiveActivities = (userId: string) =>
  sb.from("dm_activities").select("id,status").eq("responsible_user_id", userId).in("status", ["planned", "in_progress", "delayed"]);

// ---- campus calendar: event types ----
export const selectCalTypes = () => sb.from("campus_cal_types").select("*").order("name");
export const insertCalType = (row: Record<string, any>) => sb.from("campus_cal_types").insert(row).select("*").single();
export const deleteCalType = (id: string) => sb.from("campus_cal_types").delete().eq("id", id);

// ---- campus calendar: annual events ----
export const rpcCampusAnnualEvents = () => sb.rpc("get_campus_annual_calendar");
export const selectCampusAnnualEvents = () => sb.from("campus_annual_calendar").select("*").order("from_date", { ascending: true });
export const selectAdminRoleRows = () => sb.from("user_roles").select("user_id").eq("role", "admin");
export const selectTeacherContents = (teacherIds: string[]) => sb.from("teacher_data").select("content").in("teacher_id", teacherIds);
export const selectExistingAnnualEvent = (title: string, fromDate: string) =>
  sb.from("campus_annual_calendar").select("id").ilike("title", title).eq("from_date", fromDate).maybeSingle();
export const updateAnnualEvent = (id: string, payload: Record<string, any>) =>
  sb.from("campus_annual_calendar").update(payload).eq("id", id).select("*").single();
export const insertAnnualEvent = (payload: Record<string, any>) =>
  sb.from("campus_annual_calendar").insert(payload).select("*").single();
export const deleteAnnualEvent = (id: string) => sb.from("campus_annual_calendar").delete().eq("id", id);
export const selectSpecialEventsOn = (date: string) => sb.from("special_events").select("id,title,event_date,owner_id").eq("event_date", date);
export const insertSpecialEvent = (title: string, date: string) => sb.from("special_events").insert({ title, event_date: date }).select("id");

// ---- class-wise academic calendars ----
/** Finds one calendar. A null deptId means "do not filter by department" (used when the id is not a UUID). */
export const findClassCalendar = (deptId: string | null, year: string, classId: string) => {
  let q = sb.from("dm_academic_calendars").select("*");
  if (deptId) q = q.eq("department_id", deptId);
  if (year) q = q.eq("academic_year", year);
  if (classId) q = q.eq("class_id", classId);
  return q.maybeSingle();
};
/** Lists calendars, ordered by class name. A null deptId means "do not filter by department". */
export const listClassCalendars = (deptId: string | null, year: string) => {
  let q = sb.from("dm_academic_calendars").select("*");
  if (deptId) q = q.eq("department_id", deptId);
  if (year) q = q.eq("academic_year", year);
  return q.order("class_name");
};
export const updateClassCalendar = (id: string, payload: Record<string, any>) =>
  sb.from("dm_academic_calendars").update(payload).eq("id", id).select("*").single();
export const insertClassCalendar = (payload: Record<string, any>) =>
  sb.from("dm_academic_calendars").insert(payload).select("*").single();
export const patchClassCalendar = (id: string, patch: Record<string, any>) =>
  sb.from("dm_academic_calendars").update(patch).eq("id", id);
export const deleteClassCalendarRow = (id: string) => sb.from("dm_academic_calendars").delete().eq("id", id);

export const clearCourseProgress = () => sb.from("teacher_course_progress").delete().not("class_name", "is", null);
export const insertCourseProgress = (rows: Record<string, any>[]) => sb.from("teacher_course_progress").insert(rows);
export const rpcRepCourseProgress = () => sb.rpc("rep_course_progress");
