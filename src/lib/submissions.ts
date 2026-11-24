import {
  selectMySubmissions, insertSubmission, resubmitReturned, selectAllSubmissions, updateSubmissionStatus,
} from "@/lib/data/submissions";

export type Submission = {
  id: string;
  teacher_id: string;
  kind: "monthly" | "daily";
  period_key: string;
  snapshot: Record<string, any>;
  status: "submitted" | "returned" | "approved";
  submitted_at: string;
  response_note?: string | null;
};

export async function myReportStatus(teacherId: string, kind: "monthly" | "daily", key: string): Promise<Submission | null> {
  const { data } = await selectMySubmissions(teacherId);
  return ((data || []) as Submission[]).find((r) => r.kind === kind && r.period_key === key) ?? null;
}

export async function submitMyReport(
  teacherId: string, teacherName: string, kind: "monthly" | "daily", key: string, summary: Record<string, any>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const prev = await myReportStatus(teacherId, kind, key);
  if (prev && prev.status === "submitted") return { ok: false, error: "यो रिपोर्ट पहिले नै submit भइसकेको छ।" };
  const snapshot = { ...summary, teacher_name: teacherName };
  const r = prev
    ? await resubmitReturned(prev.id, snapshot)
    : await insertSubmission({ teacher_id: teacherId, kind, period_key: key, snapshot, status: "submitted" });
  return r.error ? { ok: false, error: r.error.message } : { ok: true };
}

/** True while a daily or monthly report covering this date is submitted and not yet answered. */
export async function isEntryLocked(teacherId: string, date: string): Promise<boolean> {
  const { data } = await selectMySubmissions(teacherId);
  return ((data || []) as Submission[]).some(
    (r) => r.status === "submitted" && ((r.kind === "daily" && r.period_key === date) || (r.kind === "monthly" && date.startsWith(r.period_key))),
  );
}

export async function loadAllSubmissions(): Promise<Submission[]> {
  const { data } = await selectAllSubmissions();
  return (data || []) as Submission[];
}

export async function respondSubmission(id: string, status: "returned" | "approved", note: string) {
  const { error } = await updateSubmissionStatus(id, { status, response_note: note, responded_at: new Date().toISOString() });
  return error ? { ok: false as const, error: error.message } : { ok: true as const };
}
