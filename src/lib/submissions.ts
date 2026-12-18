import {
  selectMySubmissions, insertSubmission, resubmitReturned, selectAllSubmissions, updateSubmissionStatus,
  rpcRespondSubmission, selectSubmissionHtml,
} from "@/lib/data/submissions";

/** monthly / daily report, or a class's annual unit plan (period_key = the class id) */
export type SubmissionKind = "monthly" | "daily" | "annual";
export const KIND_LABEL: Record<SubmissionKind, string> = { monthly: "मासिक रिपोर्ट", daily: "दैनिक रिपोर्ट", annual: "वार्षिक / इकाई योजना" };

export type Submission = {
  id: string;
  teacher_id: string;
  kind: SubmissionKind;
  period_key: string;
  snapshot: Record<string, any>;
  status: "submitted" | "returned" | "approved";
  submitted_at: string;
  response_note?: string | null;
};

export async function myReportStatus(teacherId: string, kind: SubmissionKind, key: string): Promise<Submission | null> {
  const { data } = await selectMySubmissions(teacherId);
  return ((data || []) as Submission[]).find((r) => r.kind === kind && r.period_key === key) ?? null;
}

/** html = the report exactly as the teacher sees it, so the reader can open it. Without the new column it is skipped. */
export async function submitMyReport(
  teacherId: string, teacherName: string, kind: SubmissionKind, key: string, summary: Record<string, any>, html?: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const prev = await myReportStatus(teacherId, kind, key);
  if (prev && prev.status === "submitted") return { ok: false, error: "यो रिपोर्ट पहिले नै submit भइसकेको छ।" };
  const snapshot = { ...summary, teacher_name: teacherName };
  const send = (withHtml: boolean) =>
    prev
      ? resubmitReturned(prev.id, snapshot, withHtml ? html ?? null : undefined)
      : insertSubmission({ teacher_id: teacherId, kind, period_key: key, snapshot, status: "submitted", ...(withHtml && html ? { html } : {}) });
  let r = await send(!!html);
  // Database not updated yet (docs/phase7/54_submissions_view.sql): submit without the printable copy, as before.
  if (r.error && html && /html|column|schema cache/i.test(r.error.message)) r = await send(false);
  if (r.error && /report_submissions_kind_check|violates check constraint/i.test(r.error.message))
    return { ok: false, error: "पहिले Supabase SQL Editor मा docs/phase7/54_submissions_view.sql चलाउनुहोस्। (Run that SQL file first.)" };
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

/** The submitted report as the teacher saw it (HTML), or null for reports submitted before this was kept. */
export async function loadSubmissionHtml(id: string): Promise<string | null> {
  const { data } = await selectSubmissionHtml(id);
  return (data?.html as string | null) ?? null;
}

export async function respondSubmission(id: string, status: "returned" | "approved", note: string) {
  const r = await rpcRespondSubmission(id, status, note);
  if (!r.error) return { ok: true as const };
  // Database function not installed yet: the old direct update still works for Admin.
  if (/submission_respond|does not exist|schema cache/i.test(r.error.message)) {
    const { error } = await updateSubmissionStatus(id, { status, response_note: note, responded_at: new Date().toISOString() });
    return error ? { ok: false as const, error: error.message } : { ok: true as const };
  }
  return { ok: false as const, error: r.error.message };
}
