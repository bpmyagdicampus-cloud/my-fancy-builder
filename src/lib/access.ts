import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isStaff, useCloud } from "@/lib/cloud";

/** One row per user in user_menu_access. No row = default rights for the role. */
export type Access = { allowed: string[] | null; canEdit: boolean };

/** Permission key for a menu item (top level) or one of its sub-menus (tab). */
export const menuKey = (to: string, tab?: string) => (tab ? `${to}#${tab}` : to);

/** Department and SQC views are off for teachers by default; the administrator switches them on per user. */
export const isRestrictedKey = (key: string) => key.startsWith("/department") || key.startsWith("/sqc");

let cache: { uid: string; access: Access } | null = null;
export function clearAccessCache() {
  cache = null;
}

export async function loadAccess(uid: string): Promise<Access> {
  if (cache && cache.uid === uid) return cache.access;
  const sb = supabase as any;
  const { data } = await sb.from("user_menu_access").select("allowed,can_edit").eq("user_id", uid).maybeSingle();
  const access: Access = data
    ? { allowed: Array.isArray(data.allowed) ? data.allowed : [], canEdit: data.can_edit !== false }
    : { allowed: null, canEdit: true };
  cache = { uid, access };
  return access;
}

/** Rights of the signed-in user. Admins and class representatives are not restricted here. */
export function useAccess() {
  const c = useCloud();
  const uid = c.userId ?? "";
  const restricted = isStaff(c.roles) && !c.roles.includes("admin");
  const [acc, setAcc] = useState<Access | null>(cache && cache.uid === uid ? cache.access : null);
  useEffect(() => {
    if (!uid || !restricted) return;
    let live = true;
    void loadAccess(uid)
      .then((a) => {
        if (live) setAcc(a);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [uid, restricted]);
  const allows = (key: string) => {
    if (!restricted) return true;
    if (!acc || acc.allowed === null) return !isRestrictedKey(key);
    return acc.allowed.includes(key);
  };
  const canEdit = !restricted || !acc ? true : acc.canEdit;
  return { allows, canEdit, restricted };
}
