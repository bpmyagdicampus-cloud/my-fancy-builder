import type { Action, Period, Report, ReportDraft, SqcClass, Status } from "@/lib/sqc";
import * as D from "@/lib/data/sqc";

// All SQC reads/writes go straight to Supabase WITH the signed-in user's login, so the database's row-level
// security (docs/phase4/20_sqc.sql) decides what each person may see or change — not this code.

export type R<T> = { ok: true; data: T } | { ok: false; error: string };
export type Membership = { user_id: string; class_id: string; is_rep: boolean };
export type Teacher = { teacher_id: string; teacher_name: string };
export type ClassTeaching = { class_id: string; teacher_id: string; teacher_name: string; subject: string; code: string };

export function friendly(e: any): string {
  const m = String(e?.message ?? e ?? "");
  if (e?.code === "42P01" || /does not exist|schema cache|relation/i.test(m)) return "SQC is not set up yet: the database tables are missing. Ask the administrator to run the SQC SQL (docs/phase4).";
  if (e?.code === "23505" || /duplicate key|unique/i.test(m)) return "A report for this class, date and period already exists. Open it from the list and edit it instead.";
  if (e?.code === "23503" || /foreign key/i.test(m)) return "This item is still used by other records, so it cannot be deleted.";
  if (e?.code === "42501" || /row-level security|permission denied/i.test(m)) return "You are not allowed to do this.";
  if (e?.code === "23514" || /violates check/i.test(m)) return "Some values are not allowed (check the times, reason and student counts).";
  return m || "Something went wrong.";
}
async function run<T>(p: PromiseLike<{ data: any; error: any }>, pick: (d: any) => T): Promise<R<T>> {
  try { const { data, error } = await p; return error ? { ok: false, error: friendly(error) } : { ok: true, data: pick(data) }; }
  catch (e) { return { ok: false, error: `No connection (${e instanceof Error ? e.message : e}).` }; }
}

export const loadMemberships = (userId: string) => run<Membership[]>(D.selectMembershipsFor(userId), (d) => d ?? []);
export const loadAllMembers = () => run<Membership[]>(D.selectAllMemberships(), (d) => d ?? []);
export const loadClasses = () => run<SqcClass[]>(D.selectSqcClasses(), (d) => d ?? []);
/** Subjects (and who teaches them) of the classes the user may report on; empty if SQL step 34 has not been run. */
export const loadSubjects = () => run<ClassTeaching[]>(D.rpcSqcClassSubjects(), (d) => d ?? []);
export const loadPeriods = () => run<Period[]>(D.selectSqcPeriods(), (d) => d ?? []);
export const loadTeachers = () => run<Teacher[]>(D.rpcSqcTeacherList(), (d) => d ?? []);
export const loadReports = () => run<Report[]>(D.selectSqcReports(), (d) => d ?? []);
export const loadActions = () => run<Action[]>(D.selectSqcActions(), (d) => d ?? []);

const FIELDS = ["class_id", "report_date", "period_no", "teacher_id", "teacher_name", "subject", "held", "arrival_time", "departure_time", "not_held_reason", "present_count", "total_count", "issues", "facilities", "requests", "suggestions"] as const;
export function reportPayload(d: ReportDraft) {
  const o: Record<string, unknown> = {};
  for (const k of FIELDS) o[k] = (d as any)[k] ?? null;
  o.period_no = Number(d.period_no);
  o.teacher_id = d.teacher_id || null;
  o.teacher_name = d.teacher_name ?? "";
  for (const k of ["subject", "not_held_reason", "issues", "facilities", "requests", "suggestions"]) o[k] = String((d as any)[k] ?? "").trim();
  o.present_count = d.present_count === undefined || d.present_count === null || (d.present_count as unknown) === "" ? null : Number(d.present_count);
  o.total_count = d.total_count === undefined || d.total_count === null || (d.total_count as unknown) === "" ? null : Number(d.total_count);
  if (d.held) o.not_held_reason = String(d.not_held_reason ?? "").trim(); else { o.arrival_time = null; o.departure_time = null; }
  o.arrival_time = d.held ? d.arrival_time || null : null;
  o.departure_time = d.held ? d.departure_time || null : null;
  // Existing reports with no recorded opt-in remain unchanged when edited.
  if (d.submit_for_request !== undefined) o.submit_for_request = d.submit_for_request;
  else if (!d.id) o.submit_for_request = false;
  return o;
}
export async function saveReport(d: ReportDraft & { id?: string }): Promise<R<Report>> {
  const body = reportPayload(d);
  return d.id
    ? run<Report>(D.updateSqcReport(d.id, body), (x) => x)
    : run<Report>(D.insertSqcReport(body), (x) => x);
}
export const deleteReport = (id: string) => run<null>(D.deleteSqcReport(id), () => null);
export const addAction = (a: { report_id: string; response: string; responsible: string; action_taken: string; resolved_on: string | null; status: Status }) =>
  run<null>(D.insertSqcAction(a), () => null);

// ----- administrator: classes, members, periods -----
/** Brings the classes created in Setup into SQC (and links older SQC classes to them). Nothing is deleted. */
export const syncClasses = () => run<number>(D.rpcSqcSyncClasses(), (d) => (typeof d === "number" ? d : 0));
export const saveClass = (c: { id?: string; name: string; section: string }) =>
  run<null>(c.id ? D.updateSqcClass(c.id, { name: c.name.trim(), section: c.section.trim() }) : D.insertSqcClass({ name: c.name.trim(), section: c.section.trim() }), () => null);
export const deleteClass = (id: string) => run<null>(D.deleteSqcClass(id), () => null);
export const setMember = (m: Membership) => run<null>(D.upsertSqcMember(m), () => null);
export const removeMember = (userId: string, classId: string) => run<null>(D.deleteSqcMember(userId, classId), () => null);
export const savePeriod = (p: Period) => run<null>(D.upsertSqcPeriod({ period_no: p.period_no, start_time: p.start_time, end_time: p.end_time }), () => null);
export const deletePeriod = (n: number) => run<null>(D.deleteSqcPeriod(n), () => null);
export const loadClassPeriods = () => run<Period[]>(D.selectSqcClassPeriods(), (d) => d ?? []);
export const saveClassPeriod = (classId: string, p: Period) =>
  run<null>(D.upsertSqcClassPeriod({ class_id: classId, period_no: p.period_no, start_time: p.start_time, end_time: p.end_time, is_active: p.is_active ?? true }), () => null);
export const clearClassPeriods = (classId: string) => run<null>(D.deleteSqcClassPeriods(classId), () => null);
export const clearClassPeriod = (classId: string, periodNo: number) => run<null>(D.deleteSqcClassPeriod(classId, periodNo), () => null);
