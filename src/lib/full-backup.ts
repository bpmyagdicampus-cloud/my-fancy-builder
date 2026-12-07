import { supabase } from "@/integrations/supabase/client";

const sb = supabase as any;

/** Every app table: campus-wide common data and every user's data. Row-level security still decides what is returned. */
export const FULL_BACKUP_TABLES = [
  "campus_profile", "academic_years", "departments", "department_heads", "programs", "campus_classes", "campus_students",
  "setup_classes", "setup_students", "campus_cal_types", "campus_annual_calendar", "popup_notices", "special_events",
  "profiles", "user_roles", "user_menu_access", "teacher_data", "teacher_course_progress", "class_progress_snapshots",
  "teacher_leave_notices", "report_submissions", "peer_observations",
  "dm_plans", "dm_plan_revisions", "dm_activities", "dm_budget_lines", "dm_budget_revisions", "dm_expenses", "dm_evidence",
  "dm_academic_calendars", "dept_supervision_logs", "dept_monthly_reviews", "dept_meetings",
  "sqc_periods", "sqc_classes", "sqc_class_periods", "sqc_members", "sqc_reports", "sqc_actions",
] as const;

const PAGE = 1000;

async function readAll(table: string): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb.from(table).select("*").range(from, from + PAGE - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    const page = (data ?? []) as unknown[];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

export type FullBackupResult = { json: string; counts: Record<string, number>; failed: string[] };

/** Admin backup: reads every table into one JSON file. Tables that fail are listed instead of stopping the backup. */
export async function buildFullBackup(onProgress?: (table: string) => void): Promise<FullBackupResult> {
  const tables: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  const failed: string[] = [];
  for (const t of FULL_BACKUP_TABLES) {
    onProgress?.(t);
    try { const rows = await readAll(t); tables[t] = rows; counts[t] = rows.length; }
    catch (e) { failed.push(`${t} (${(e as Error).message})`); }
  }
  const json = JSON.stringify(
    { format: "shikshak-diary-full-backup", version: 1, exportedAt: new Date().toISOString(), counts, failed, tables },
    null,
    2,
  );
  return { json, counts, failed };
}
