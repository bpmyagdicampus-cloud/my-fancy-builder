import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

// Campus name, address, campus chief, and the person's department + its head are set once by the Admin
// (Profile & Campus, and department heads) and shown everywhere from here, instead of being typed into every
// teacher's profile. Needs docs/phase7/56_campus_display.sql for the chief and the department head; without it
// only the campus name and address are taken from the campus profile.
const sb = supabase as any;

export type CampusDisplay = { userId: string; campus: string; address: string; chief: string; dept: string; hod: string } | null;

let current: CampusDisplay = null;
let lastUser: string | null = null;
const subs = new Set<() => void>();
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
const set = (v: CampusDisplay) => {
  current = v;
  subs.forEach((f) => f());
};

export const useCampusDisplay = (): CampusDisplay => useSyncExternalStore(subscribe, () => current, () => null);

/** The profile as it should be shown: campus-wide values come from the campus setup, the person's own department/head from the department. */
export function withCampusDisplay<P extends { id: string; campus: string; address: string; chief: string; dept: string; hod: string }>(
  p: P,
  o: CampusDisplay,
): P {
  if (!o) return p;
  const own = p.id === o.userId;
  return {
    ...p,
    campus: o.campus || p.campus,
    address: o.address || p.address,
    chief: o.chief || p.chief,
    dept: own && o.dept ? o.dept : p.dept,
    hod: own && o.hod ? o.hod : p.hod,
  };
}

export async function loadCampusDisplay(userId: string | null) {
  lastUser = userId;
  if (!userId) return set(null);
  try {
    const r = await sb.rpc("my_campus_display");
    if (!r.error && r.data) {
      const d = r.data as Record<string, string>;
      return set({ userId, campus: d.campus ?? "", address: d.address ?? "", chief: d.chief ?? "", dept: d.dept ?? "", hod: d.hod ?? "" });
    }
    // SQL step not run yet: at least the campus name and address
    const p = await sb.from("campus_profile").select("name,address").eq("id", 1).maybeSingle();
    if (!p.error && p.data) set({ userId, campus: p.data.name ?? "", address: p.data.address ?? "", chief: "", dept: "", hod: "" });
  } catch {
    // never break the app for a display detail
  }
}

/** Call after the Admin changes the campus profile or a department head. */
export const refreshCampusDisplay = () => loadCampusDisplay(lastUser);
