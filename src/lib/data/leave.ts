import { supabase } from "@/integrations/supabase/client";

// All Supabase access for teacher leave notices lives here. lib/leave.ts calls these
// instead of the client directly. Behaviour is unchanged. The client is untyped here
// on purpose, matching the previous code.
const sb = supabase as any;

export function selectUpcomingLeaveRows(today: string) {
  return sb
    .from("teacher_leave_notices")
    .select("*")
    .gte("leave_to", today)
    .order("leave_from", { ascending: true })
    .limit(200);
}

export function updateLeaveResponse(id: string, patch: { response_text: string; responded_by: string; responded_at: string }) {
  return sb.from("teacher_leave_notices").update(patch).eq("id", id);
}

export function upsertLeaveRows(rows: unknown[]) {
  return sb.from("teacher_leave_notices").upsert(rows, { onConflict: "teacher_user_id,local_leave_id" });
}

export function selectOwnLeaveIds(userId: string) {
  return sb.from("teacher_leave_notices").select("id,local_leave_id").eq("teacher_user_id", userId);
}

export function deleteLeaveRows(ids: string[]) {
  return sb.from("teacher_leave_notices").delete().in("id", ids);
}
