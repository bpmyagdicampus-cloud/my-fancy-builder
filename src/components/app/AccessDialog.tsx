import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MENU_ITEMS } from "@/components/app/Shell";
import { clearAccessCache, isRestrictedKey, legacyParentOf, menuKey } from "@/lib/access";

type Target = { id: string; name?: string; login?: string };

/** Administrator: which menus and sub-menus a teacher sees, and whether saved SQC/Department entries can be edited or deleted. */
export function AccessDialog({ user, onClose }: { user: Target; onClose: () => void }) {
  const sb = supabase as any;
  const groups = useMemo(
    () =>
      MENU_ITEMS.filter((i) => i.who === "staff" || i.who === "all").map((i) => ({
        title: i.en,
        items: i.subs
          ? i.subs.filter((s) => !s.oversight).map((s) => ({ key: menuKey(s.to, s.tab), label: s.labelEn }))
          : [{ key: i.to, label: i.en }],
      })),
    [],
  );
  const allKeys = groups.flatMap((g) => g.items.map((x) => x.key));
  const [allowed, setAllowed] = useState<Set<string>>(new Set());
  const [canEdit, setCanEdit] = useState(true);
  const [hasRow, setHasRow] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void sb
      .from("user_menu_access")
      .select("allowed,can_edit")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }: any) => {
        if (!live) return;
        const defaults = allKeys.filter((k) => !isRestrictedKey(k));
        setHasRow(!!data);
        const saved: string[] = data && Array.isArray(data.allowed) ? data.allowed : defaults;
        // An older saved list holds only the page key (e.g. "/students"): tick that page's new sub-menus too.
        const set = new Set<string>(saved);
        for (const k of allKeys) if (legacyParentOf(k) && set.has(legacyParentOf(k))) set.add(k);
        setAllowed(set);
        setCanEdit(data ? data.can_edit !== false : true);
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const toggle = (k: string) =>
    setAllowed((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const save = async () => {
    setBusy(true);
    setMsg("");
    const { error } = await sb.from("user_menu_access").upsert({
      user_id: user.id,
      allowed: Array.from(allowed),
      can_edit: canEdit,
      updated_at: new Date().toISOString(),
    });
    setBusy(false);
    if (error) return setMsg(`Could not save: ${error.message}`);
    clearAccessCache();
    setHasRow(true);
    setMsg("Saved · सेभ भयो।");
  };

  const resetDefault = async () => {
    if (!confirm("Reset this user to the default menu?")) return;
    setBusy(true);
    const { error } = await sb.from("user_menu_access").delete().eq("user_id", user.id);
    setBusy(false);
    if (error) return setMsg(`Could not reset: ${error.message}`);
    clearAccessCache();
    setAllowed(new Set(allKeys.filter((k) => !isRestrictedKey(k))));
    setCanEdit(true);
    setHasRow(false);
    setMsg("Reset to default · डिफल्टमा फर्काइयो।");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="panel w-full max-w-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-display text-lg font-bold text-primary">
              Menu access · मेनु अनुमति
            </div>
            <div className="text-sm text-muted-foreground">{user.name || user.login}</div>
          </div>
          <button type="button" className="btn-soft" onClick={onClose}>
            Close
          </button>
        </div>

        <p className="text-xs text-muted-foreground">
          By default a teacher sees every menu except <b>Department</b> and <b>SQC</b>. Tick the
          Department and SQC views this user may open.{hasRow ? "" : " (Default — not saved yet.)"}
        </p>

        <label className="flex items-center gap-2 rounded-lg border p-3 text-sm">
          <input type="checkbox" checked={canEdit} onChange={(e) => setCanEdit(e.target.checked)} />
          <span>
            Can edit and delete saved entries (SQC reports and Department records) · एकपटक सेभ गरेको
            डाटा सम्पादन र मेटाउन दिने
          </span>
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          {groups.map((g) => (
            <div key={g.title} className="rounded-lg border p-3">
              <div className="mb-1.5 text-sm font-semibold">{g.title}</div>
              <div className="space-y-1">
                {g.items.map((x) => (
                  <label key={x.key} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={allowed.has(x.key)}
                      onChange={() => toggle(x.key)}
                    />
                    <span>{x.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn" disabled={busy} onClick={() => void save()}>
            Save
          </button>
          <button
            type="button"
            className="btn-soft"
            disabled={busy}
            onClick={() => void resetDefault()}
          >
            Reset to default
          </button>
          {msg && <span className="text-sm text-muted-foreground">{msg}</span>}
        </div>
      </div>
    </div>
  );
}
