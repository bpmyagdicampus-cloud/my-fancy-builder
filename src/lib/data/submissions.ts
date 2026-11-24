import { supabase } from "@/integrations/supabase/client";

// Report submissions (table report_submissions, row-level security decides who sees and changes what).
const sb = supabase as any;

export const selectMySubmissions = (teacherId: string) =>
  sb.from("report_submissions").select("*").eq("teacher_id", teacherId);
export const insertSubmission = (row: Record<string, any>) => sb.from("report_submissions").insert(row).select("*").single();
export const resubmitReturned = (id: string, snapshot: Record<string, any>) =>
  sb.from("report_submissions").update({
    status: "submitted", snapshot, submitted_at: new Date().toISOString(),
    response_note: null, responded_by: null, responded_at: null,
  }).eq("id", id).select("*").single();
export const selectAllSubmissions = () =>
  sb.from("report_submissions").select("*").order("submitted_at", { ascending: false }).limit(300);
export const updateSubmissionStatus = (id: string, patch: Record<string, any>) =>
  sb.from("report_submissions").update(patch).eq("id", id).select("*").single();
