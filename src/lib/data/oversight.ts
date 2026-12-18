import { supabase } from "@/integrations/supabase/client";

// Read-only oversight of other teachers (Admin / Administration / Department Head) and the departments an
// Administration user is responsible for. Needs docs/phase7/53_roles_step2_access.sql.
// These tables/functions are not in the generated types, so the client is used untyped.
const sb = supabase as any;

export const rpcReportTeachers = () => sb.rpc("report_teachers");
export const rpcReportDiary = (from: string, to: string, teachers: string[] | null) =>
  sb.rpc("report_diary", { _from: from, _to: to, _teachers: teachers });

export const selectAdministrationScope = (userId: string) =>
  sb.from("administration_scope").select("department_id").eq("user_id", userId);
export const deleteAdministrationScope = (userId: string) =>
  sb.from("administration_scope").delete().eq("user_id", userId);
export const insertAdministrationScope = (rows: { user_id: string; department_id: string }[]) =>
  sb.from("administration_scope").insert(rows);
export const rpcReportProgress = (upto: string | null, teachers: string[] | null) =>
  sb.rpc("report_progress", { _upto: upto, _teachers: teachers });
/** A teacher's diary without notes and reminders, for looking only. */
export const rpcOpenTeacherReadonly = (teacherId: string) => sb.rpc("open_teacher_readonly", { _teacher: teacherId });
