import { supabase } from "@/integrations/supabase/client";

// Class progress snapshots (per teacher, year and class). lib/progress-sync.ts keeps the rules.
// Behaviour is unchanged. Row-level security on the database still decides what each person may see.
const sb = supabase as any;

export const upsertProgressSnapshots = (rows: unknown[]) =>
  sb.from("class_progress_snapshots").upsert(rows, { onConflict: "teacher_user_id,academic_year,local_class_id" });
export const selectOwnProgressIds = (userId: string, yearName: string) =>
  sb.from("class_progress_snapshots").select("id,local_class_id").eq("teacher_user_id", userId).eq("academic_year", yearName);
export const deleteProgressSnapshots = (ids: string[]) => sb.from("class_progress_snapshots").delete().in("id", ids);
export const selectDeptProgress = (departmentId: string, yearName: string) =>
  sb.from("class_progress_snapshots").select("*").eq("department_id", departmentId).eq("academic_year", yearName)
    .order("teacher_name", { ascending: true });
