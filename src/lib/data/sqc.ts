import { supabase } from "@/integrations/supabase/client";

// All SQC reads/writes go straight to Supabase WITH the signed-in user's login, so the database's
// row-level security (docs/phase4/20_sqc.sql) decides what each person may see or change.
// lib/sqc-data.ts calls these and keeps the rules, payload shaping, and error handling. Behaviour is unchanged.
const sb = supabase as any;

export const selectMembershipsFor = (userId: string) => sb.from("sqc_members").select("user_id,class_id,is_rep").eq("user_id", userId);
export const selectAllMemberships = () => sb.from("sqc_members").select("user_id,class_id,is_rep");
export const upsertSqcMember = (m: unknown) => sb.from("sqc_members").upsert(m, { onConflict: "user_id,class_id" });
export const deleteSqcMember = (userId: string, classId: string) =>
  sb.from("sqc_members").delete().eq("user_id", userId).eq("class_id", classId);

export const selectSqcClasses = () => sb.from("sqc_classes").select("id,name,section").order("name");
export const insertSqcClass = (fields: Record<string, unknown>) => sb.from("sqc_classes").insert(fields);
export const updateSqcClass = (id: string, fields: Record<string, unknown>) => sb.from("sqc_classes").update(fields).eq("id", id);
export const deleteSqcClass = (id: string) => sb.from("sqc_classes").delete().eq("id", id);
export const rpcSqcSyncClasses = () => sb.rpc("sqc_sync_classes");
export const rpcSqcClassSubjects = () => sb.rpc("sqc_class_subjects");
export const rpcSqcTeacherList = () => sb.rpc("sqc_teacher_list");

export const selectSqcPeriods = () => sb.from("sqc_periods").select("period_no,start_time,end_time").order("period_no");
export const upsertSqcPeriod = (p: Record<string, unknown>) => sb.from("sqc_periods").upsert(p, { onConflict: "period_no" });
export const deleteSqcPeriod = (n: number) => sb.from("sqc_periods").delete().eq("period_no", n);

export const selectSqcReports = () => sb.from("sqc_reports").select("*").order("report_date", { ascending: false }).limit(1000);
export const insertSqcReport = (body: Record<string, unknown>) => sb.from("sqc_reports").insert(body).select("*").maybeSingle();
export const updateSqcReport = (id: string, body: Record<string, unknown>) =>
  sb.from("sqc_reports").update(body).eq("id", id).select("*").maybeSingle();
export const deleteSqcReport = (id: string) => sb.from("sqc_reports").delete().eq("id", id);

export const selectSqcActions = () => sb.from("sqc_actions").select("*").order("created_at", { ascending: true }).limit(2000);
export const insertSqcAction = (a: Record<string, unknown>) => sb.from("sqc_actions").insert(a);

// ---- class-wise period timings (table sqc_class_periods) ----
export const selectSqcClassPeriods = () =>
  sb.from("sqc_class_periods").select("class_id,period_no,start_time,end_time,is_active").order("period_no");
export const upsertSqcClassPeriod = (row: Record<string, unknown>) =>
  sb.from("sqc_class_periods").upsert(row, { onConflict: "class_id,period_no" });
export const deleteSqcClassPeriods = (classId: string) => sb.from("sqc_class_periods").delete().eq("class_id", classId);
export const deleteSqcClassPeriod = (classId: string, periodNo: number) =>
  sb.from("sqc_class_periods").delete().eq("class_id", classId).eq("period_no", periodNo);
