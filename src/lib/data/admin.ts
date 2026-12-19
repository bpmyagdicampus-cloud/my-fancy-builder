// Server-side data access for the admin functions. Every function receives the Supabase client it must use.
// lib/admin.functions.ts decides WHICH client (the caller's own login, or the service-role admin client) and
// checks permissions first. This file only builds the queries, so the security decisions stay in one place.

export const selectUserRoleRows = (c: any, userId: string) => c.from("user_roles").select("role").eq("user_id", userId);
export const selectAllUserRoles = (c: any) => c.from("user_roles").select("user_id,role");
export const upsertUserRoles = (c: any, rows: { user_id: string; role: string }[]) =>
  c.from("user_roles").upsert(rows, { onConflict: "user_id,role", ignoreDuplicates: true });
export const deleteOtherUserRoles = (c: any, userId: string, keep: string[]) =>
  c.from("user_roles").delete().eq("user_id", userId).not("role", "in", `(${keep.join(",")})`);

export const upsertTeacherDataRow = (c: any, userId: string) =>
  c.from("teacher_data").upsert({ teacher_id: userId }, { onConflict: "teacher_id", ignoreDuplicates: true });

const MEMBER_COLS = "id,name,designation,dept,campus,address,hod,chief,phone,qualification,joined_on,home_address";
/** With phone, qualification, joined date and own address (needs docs/phase7/57_member_details.sql). */
export const selectProfileMembers = (c: any) => c.from("profiles").select(MEMBER_COLS);
export const selectProfileMembersByName = (c: any) => c.from("profiles").select(MEMBER_COLS).order("name");
export const selectProfileBasics = (c: any) => c.from("profiles").select("id,name,designation,dept,campus,address,hod,chief");
export const upsertProfileRow = (c: any, row: Record<string, any>) => c.from("profiles").upsert(row, { onConflict: "id" });
export const updateProfileRow = (c: any, id: string, patch: Record<string, any>) => c.from("profiles").update(patch).eq("id", id);

export const upsertSqcMemberRow = (c: any, row: Record<string, any>) => c.from("sqc_members").upsert(row, { onConflict: "user_id,class_id" });

export const listAuthUsers = (c: any) => c.auth.admin.listUsers({ page: 1, perPage: 1000 });
export const createAuthUser = (c: any, args: Record<string, any>) => c.auth.admin.createUser(args);
export const deleteAuthUser = (c: any, id: string) => c.auth.admin.deleteUser(id);
export const setAuthUserPassword = (c: any, id: string, password: string) => c.auth.admin.updateUserById(id, { password });
export const setAuthUserBan = (c: any, id: string, banDuration: string) => c.auth.admin.updateUserById(id, { ban_duration: banDuration });

// ---- teacher setup and peer-class lookups (all receive the client they must use) ----
export const selectProfileBasicsByName = (c: any) =>
  c.from("profiles").select("id,name,designation,dept,campus,address,hod,chief").order("name");
export const selectDepartmentHeadRows = (c: any) => c.from("department_heads").select("user_id,department_id");
export const selectDepartmentNames = (c: any) => c.from("departments").select("id,name");
export const selectAllTeacherContent = (c: any) => c.from("teacher_data").select("teacher_id,content");
export const selectProfileDept = (c: any, id: string) => c.from("profiles").select("id,dept").eq("id", id).maybeSingle();
export const selectTeacherContent = (c: any, id: string) => c.from("teacher_data").select("content").eq("teacher_id", id).maybeSingle();
export const selectAllProfileNames = (c: any) => c.from("profiles").select("id,name");
