import { supabase } from "@/integrations/supabase/client";

// Campus set-up data (docs/phase5/30_campus.sql). Every call runs WITH the signed-in user's login,
// so the database's row-level security decides who may see or change what, not this code.
// lib/campus.ts calls these and keeps all the error handling and rules. Behaviour is unchanged.
const sb = supabase as any;

export const selectCampusProfile = () =>
  sb.from("campus_profile").select("name,address,website,email,phone").eq("id", 1).maybeSingle();
export const selectCampusChief = () => sb.from("campus_profile").select("chief").eq("id", 1).maybeSingle();
export const updateCampusProfile = (patch: Record<string, unknown>) =>
  sb.from("campus_profile").update(patch).eq("id", 1).select("id");

export const selectDepartments = () => sb.from("departments").select("id,name").order("name");
export const insertDepartment = (name: string) => sb.from("departments").insert({ name });
export const updateDepartment = (id: string, name: string) => sb.from("departments").update({ name }).eq("id", id);
export const deleteDepartment = (id: string) => sb.from("departments").delete().eq("id", id);

export const selectDepartmentHeads = () => sb.from("department_heads").select("user_id,department_id");
export const upsertDepartmentHead = (user_id: string, department_id: string) =>
  sb.from("department_heads").upsert({ user_id, department_id }, { onConflict: "user_id,department_id" });
export const deleteDepartmentHead = (user_id: string, department_id: string) =>
  sb.from("department_heads").delete().eq("user_id", user_id).eq("department_id", department_id);

export const selectSetupClasses = () => sb.from("setup_classes").select("id,department_id,name").order("name");
export const insertSetupClass = (department_id: string, name: string) => sb.from("setup_classes").insert({ department_id, name });
export const updateSetupClass = (id: string, name: string) => sb.from("setup_classes").update({ name }).eq("id", id);
export const rpcSetupClassDelete = (id: string) => sb.rpc("setup_class_delete", { _id: id });
export const deleteSetupClass = (id: string) => sb.from("setup_classes").delete().eq("id", id);

export const upsertSetupStudents = (rows: unknown[]) =>
  sb.from("setup_students").upsert(rows, { onConflict: "class_id,name", ignoreDuplicates: true });
export const updateSetupStudent = (id: string, patch: Record<string, unknown>) =>
  sb.from("setup_students").update(patch).eq("id", id);
export const deleteSetupStudent = (id: string) => sb.from("setup_students").delete().eq("id", id);
