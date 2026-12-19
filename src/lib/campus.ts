import { useEffect, useState } from "react";
import { useCloud } from "@/lib/cloud";
import { friendly, type R } from "@/lib/sqc-data";
import * as D from "@/lib/data/campus";
import { refreshCampusDisplay } from "@/lib/campus-display";

// Campus set-up data (docs/phase5/30_campus.sql). Every call runs WITH the signed-in user's login,
// so the database's row-level security decides who may see or change what — not this code.

export type CampusProfile = { name: string; address: string; website: string; email: string; phone: string; chief: string };
export type Department = { id: string; name: string };
export type Head = { user_id: string; department_id: string };
export type CampusClass = { id: string; department_id: string; name: string };
export type CampusStudent = { id: string; class_id: string; name: string; roll: number; active: boolean; history: string[] };
export type CampusData = { profile: CampusProfile; departments: Department[]; heads: Head[]; classes: CampusClass[]; students: CampusStudent[] };

export const EMPTY_PROFILE: CampusProfile = { name: "", address: "", website: "", email: "", phone: "", chief: "" };

async function run<T>(p: PromiseLike<{ data: any; error: any }>, pick: (d: any) => T): Promise<R<T>> {
  try { const { data, error } = await p; return error ? { ok: false, error: nice(error) } : { ok: true, data: pick(data) }; }
  catch (e) { return { ok: false, error: `No connection (${e instanceof Error ? e.message : e}).` }; }
}
function nice(e: any): string {
  const m = String(e?.message ?? e ?? "");
  if (e?.code === "P0001") return m; // a message written on purpose by the database function
  if (e?.code === "42P01" || /does not exist|schema cache|relation/i.test(m)) return "Campus set-up is not ready yet: the administrator must run docs/phase5/30_campus.sql in Supabase.";
  if (e?.code === "23505" || /duplicate key|unique/i.test(m)) return "This already exists (same name in the same place).";
  if (e?.code === "23503" || /foreign key/i.test(m)) return "This is still used by other items (classes or students). Remove or move those first.";
  return friendly(e);
}

/** Department display order: Management, Education, Humanities first; any other department follows alphabetically. */
const DEPT_ORDER = ["management", "education", "humanities"];
export function sortDepartments<T extends { name: string }>(list: T[]): T[] {
  const rank = (n: string) => {
    const i = DEPT_ORDER.indexOf(n.trim().toLowerCase());
    return i === -1 ? DEPT_ORDER.length : i;
  };
  return [...list].sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name));
}

export async function loadCampus(): Promise<R<CampusData>> {
  try {
    const [p, d, h, c, chief] = await Promise.all([
      D.selectCampusProfile(),
      D.selectDepartments(),
      D.selectDepartmentHeads(),
      D.selectSetupClasses(),
      D.selectCampusChief(), // separate on purpose: older databases do not have this column yet
    ]);
    for (const r of [p, d, h, c]) if (r.error) return { ok: false, error: nice(r.error) };
    return { ok: true, data: {
      profile: { ...EMPTY_PROFILE, ...(p.data ?? {}), chief: chief.error ? "" : chief.data?.chief ?? "" },
      departments: sortDepartments(d.data ?? []), heads: h.data ?? [], classes: c.data ?? [],
      students: [], // students are managed in "Upgrade Students" (each teacher's own class lists)
    } };
  } catch (e) { return { ok: false, error: `No connection (${e instanceof Error ? e.message : e}).` }; }
}

export async function saveProfile(v: CampusProfile): Promise<R<true>> {
  const { chief, ...rest } = v;
  const at = new Date().toISOString();
  let r = await run(D.updateCampusProfile({ ...rest, chief, updated_at: at }), () => true as const);
  if (!r.ok && /chief/i.test(r.error)) {
    // database not updated yet (docs/phase7/56_campus_display.sql): save everything else
    r = await run(D.updateCampusProfile({ ...rest, updated_at: at }), () => true as const);
    if (r.ok && chief) {
      void refreshCampusDisplay();
      return { ok: false, error: "Saved, but the campus chief name needs docs/phase7/56_campus_display.sql to be run in Supabase first." };
    }
  }
  if (r.ok) void refreshCampusDisplay();
  return r;
}
export const addDepartment = (name: string) => run(D.insertDepartment(name.trim()), () => true);
export const renameDepartment = (id: string, name: string) =>
  run(D.updateDepartment(id, name.trim()), () => true).then((r) => {
    if (r.ok) void refreshCampusDisplay();
    return r;
  });
export const deleteDepartment = (id: string) => run(D.deleteDepartment(id), () => true);
export const setHead = (user_id: string, department_id: string, on: boolean) =>
  (on
    ? run(D.upsertDepartmentHead(user_id, department_id), () => true)
    : run(D.deleteDepartmentHead(user_id, department_id), () => true)
  ).then((r) => {
    if (r.ok) void refreshCampusDisplay();
    return r;
  });

export const addClass = (department_id: string, name: string) => run(D.insertSetupClass(department_id, name.trim()), () => true);
export const renameClass = (id: string, name: string) => run(D.updateSetupClass(id, name.trim()), () => true);
/** Deletes a class only if nothing uses it (checked in the database). */
export const deleteClassSafe = (id: string) => run(D.rpcSetupClassDelete(id), () => true);
export const deleteClass = (id: string) => run(D.deleteSetupClass(id), () => true);

export const addStudents = (class_id: string, names: string[], startRoll: number) => {
  const rows = names.map((n) => n.trim()).filter(Boolean).map((name, i) => ({ class_id, name, roll: startRoll + i }));
  return rows.length ? run(D.upsertSetupStudents(rows), () => rows.length) : Promise.resolve<R<number>>({ ok: true, data: 0 });
};
export const updateStudent = (id: string, patch: Partial<Pick<CampusStudent, "name" | "roll" | "active" | "history">>) => run(D.updateSetupStudent(id, patch), () => true);
export const deleteStudent = (id: string) => run(D.deleteSetupStudent(id), () => true);
/** Moves students to another class (upgrade). The move is written into each student's history. */
export async function moveStudents(list: CampusStudent[], toClass: string, label: string): Promise<R<number>> {
  const day = new Date().toISOString().slice(0, 10);
  let n = 0;
  for (const s of list) {
    const m = await run(D.updateSetupStudent(s.id, { class_id: toClass, history: [...s.history, `${day}: moved to ${label}`] }), () => true);
    if (!m.ok) return { ok: false, error: `${s.name}: ${m.error}` };
    n++;
  }
  return { ok: true, data: n };
}

// ---- shared lookup (departments + classes) used by the Setup > Classes form ----
type Lookup = { departments: Department[]; classes: CampusClass[]; heads: Head[]; ready: boolean; failed: boolean };
let LK: Lookup = { departments: [], classes: [], heads: [], ready: false, failed: false };
const subs = new Set<() => void>();
let loading = false;
let lkUser = "";
export async function refreshLookup(): Promise<R<CampusData>> {
  loading = true;
  const r = await loadCampus();
  LK = r.ok ? { departments: r.data.departments, classes: r.data.classes, heads: r.data.heads, ready: true, failed: false } : { ...LK, ready: true, failed: true };
  loading = false;
  subs.forEach((f) => f());
  return r;
}
export function useLookup(): Lookup {
  const [, tick] = useState(0);
  const cl = useCloud();
  const authed = cl.status === "ready" && !!cl.userId;
  useEffect(() => {
    const f = () => tick((x) => x + 1);
    subs.add(f);
    return () => { subs.delete(f); };
  }, []);
  // load only after the person is signed in (a load before sign-in is refused by the database),
  // and again when a different person signs in or the first load failed
  useEffect(() => {
    if (authed && !loading && (!LK.ready || LK.failed || lkUser !== cl.userId)) { lkUser = cl.userId ?? ""; void refreshLookup(); }
  }, [authed, cl.userId]);
  return LK;
}
export const findManagement = (deps: Department[]) => deps.find((d) => d.name.trim().toLowerCase() === "management");
