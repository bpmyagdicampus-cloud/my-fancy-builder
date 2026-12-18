import { supabase } from "@/integrations/supabase/client";

// Report submissions (table report_submissions, row-level security decides who sees and changes what).
// The printed report itself (column "html") is fetched only when someone opens it, so the lists stay light.
const sb = supabase as any;

const LIST_COLS = "id,teacher_id,kind,period_key,snapshot,status,submitted_at,response_note,responded_by,responded_at";

export const selectMySubmissions = (teacherId: string) =>
  sb.from("report_submissions").select(LIST_COLS).eq("teacher_id", teacherId);
export const insertSubmission = (row: Record<string, any>) => sb.from("report_submissions").insert(row).select(LIST_COLS).single();
export const resubmitReturned = (id: string, snapshot: Record<string, any>, html?: string | null) =>
  sb.from("report_submissions").update({
    status: "submitted", snapshot, submitted_at: new Date().toISOString(),
    response_note: null, responded_by: null, responded_at: null,
    ...(html !== undefined ? { html } : {}),
  }).eq("id", id).select(LIST_COLS).single();
export const selectAllSubmissions = () =>
  sb.from("report_submissions").select(LIST_COLS).order("submitted_at", { ascending: false }).limit(300);
export const selectSubmissionHtml = (id: string) => sb.from("report_submissions").select("html").eq("id", id).single();
export const updateSubmissionStatus = (id: string, patch: Record<string, any>) =>
  sb.from("report_submissions").update(patch).eq("id", id).select(LIST_COLS).single();
/** Approve or return a teacher's report (Admin, Administration, or the Department Head of that teacher). */
export const rpcRespondSubmission = (id: string, status: "returned" | "approved", note: string) =>
  sb.rpc("submission_respond", { _id: id, _status: status, _note: note });
