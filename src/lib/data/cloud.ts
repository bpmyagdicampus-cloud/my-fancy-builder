import { supabase } from "@/integrations/supabase/client";

// The generated Supabase types do not know the new columns yet, so we talk to it untyped.
// lib/cloud.ts calls these functions for sign-in, profiles, teacher data, academic years and avatars.
// Behaviour is unchanged. Row-level security on the database still decides what each person may read or change.
const sb = supabase as any;

// ---- auth ----
export const onAuthChange = (cb: (session: any) => void) => sb.auth.onAuthStateChange((_e: string, session: any) => cb(session));
export const getAuthSession = () => sb.auth.getSession();
export const signInWithPassword = (email: string, password: string) => sb.auth.signInWithPassword({ email, password });
export const signOut = () => sb.auth.signOut();
export const updateUserPassword = (password: string) => sb.auth.updateUser({ password });

// ---- profiles and roles ----
export const selectUserRoles = (userId: string) => sb.from("user_roles").select("role").eq("user_id", userId);
export const selectProfile = (id: string) => sb.from("profiles").select("*").eq("id", id).maybeSingle();
export const updateProfile = (id: string, patch: Record<string, unknown>) => sb.from("profiles").update(patch).eq("id", id);

// ---- academic years ----
export const selectAcademicYears = () => sb.from("academic_years").select("id,name,is_active").order("created_at");
export const insertAcademicYear = (name: string) => sb.from("academic_years").insert({ name });
export const rpcSetActiveAcademicYear = (id: string) => sb.rpc("set_active_academic_year", { _id: id });
export const deleteAcademicYear = (id: string) => sb.from("academic_years").delete().eq("id", id);

// ---- teacher data (versioned: an update only applies if the version is still the one we read) ----
export const selectTeacherData = (teacherId: string) => sb.from("teacher_data").select("content,version").eq("teacher_id", teacherId).maybeSingle();
export const selectTeacherVersion = (teacherId: string) => sb.from("teacher_data").select("version,content").eq("teacher_id", teacherId).maybeSingle();
export const insertTeacherData = (teacherId: string) => sb.from("teacher_data").insert({ teacher_id: teacherId });
export const updateTeacherDataIfVersion = (teacherId: string, version: number, patch: Record<string, unknown>) =>
  sb.from("teacher_data").update(patch).eq("teacher_id", teacherId).eq("version", version).select("version");

// ---- avatars (storage) ----
export const uploadAvatar = (path: string, blob: Blob) => sb.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", upsert: true });
export const removeAvatar = (path: string) => sb.storage.from("avatars").remove([path]);
export const signedAvatarUrl = (path: string) => sb.storage.from("avatars").createSignedUrl(path, 3600);
