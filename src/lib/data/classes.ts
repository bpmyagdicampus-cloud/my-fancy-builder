import { supabase } from "@/integrations/supabase/client";

// Supabase reads used to find other teachers' classes. lib/classes.ts calls these.
// Behaviour is unchanged. The client is untyped here on purpose, matching the previous code.
const sb = supabase as any;

export function rpcPeerClassStudents() {
  return sb.rpc("peer_class_students");
}

export function selectAllTeacherData() {
  return sb.from("teacher_data").select("teacher_id,content");
}

export function selectAllProfiles() {
  return sb.from("profiles").select("id,name");
}
