import { supabase } from "@/integrations/supabase/client";

// All Supabase access for peer observations lives here. lib/peer-obs.ts calls these
// functions instead of talking to the client directly. Behaviour is unchanged.

export type PeerObsContentRow = { id: string; observer_id: string; teacher_id: string; content: unknown };

export function upsertOwnObservation(id: string, observerId: string, teacherId: string, content: unknown) {
  return supabase.from("peer_observations").upsert({ id, observer_id: observerId, teacher_id: teacherId, content }, { onConflict: "id" });
}

export function updateObservationContent(id: string, content: unknown) {
  return supabase.from("peer_observations").update({ content }).eq("id", id);
}

export function deleteObservation(id: string) {
  return supabase.from("peer_observations").delete().eq("id", id);
}

export function upsertLegacyObservations(rows: PeerObsContentRow[]) {
  return supabase.from("peer_observations").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
}

export function selectObservationsBy(column: "observer_id" | "teacher_id", id: string) {
  return supabase.from("peer_observations").select("content").eq(column, id).order("created_at", { ascending: false });
}
