import { useEffect, useState } from "react";
import * as C from "@/lib/campus";
import * as O from "@/lib/data/oversight";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Target = { id: string; name?: string; login?: string };

/** Admin: which departments an Administration user oversees. No department ticked = every department. */
export function AdministrationScopeDialog({ user, onClose }: { user: Target; onClose: () => void }) {
  const lk = C.useLookup();
  const [picked, setPicked] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const explain = (e: { message?: string } | null | undefined) =>
    /administration_scope|does not exist|schema cache/i.test(e?.message ?? "")
      ? "पहिले Supabase SQL Editor मा docs/phase7/53_roles_step2_access.sql चलाउनुहोस्। (Run that SQL file first.)"
      : (e?.message ?? "Failed");

  useEffect(() => {
    let live = true;
    void O.selectAdministrationScope(user.id).then(({ data, error }: any) => {
      if (!live) return;
      if (error) setMsg(explain(error));
      setPicked(((data ?? []) as { department_id: string }[]).map((r) => r.department_id));
      setLoaded(true);
    });
    return () => {
      live = false;
    };
  }, [user.id]);

  const save = async () => {
    setBusy(true);
    setMsg("");
    const del = await O.deleteAdministrationScope(user.id);
    if (del.error) {
      setBusy(false);
      return setMsg(explain(del.error));
    }
    if (picked.length) {
      const ins = await O.insertAdministrationScope(picked.map((department_id) => ({ user_id: user.id, department_id })));
      if (ins.error) {
        setBusy(false);
        return setMsg(explain(ins.error));
      }
    }
    setBusy(false);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>🏛 Administration · हेर्न पाउने विभाग</DialogTitle>
          <DialogDescription>
            {user.name || user.login}: कुन-कुन विभागका शिक्षक, योजना र SQC रिपोर्ट हेर्न पाउने (पढ्ने मात्र)। कुनै विभाग नछानेमा सबै विभाग हेर्न पाउँछ।
          </DialogDescription>
        </DialogHeader>
        {!loaded ? (
          <p className="text-sm text-muted-foreground">लोड हुँदै…</p>
        ) : !lk.departments.length ? (
          <p className="text-sm text-muted-foreground">
            {lk.failed ? "विभाग सूची लोड भएन।" : "विभाग छैन। Admin → Profile & Campus मा विभाग थप्नुहोस् (नथपेसम्म सबै विभाग)।"}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {lk.departments.map((d) => {
              const on = picked.includes(d.id);
              return (
                <label key={d.id} className={on ? "chip-on cursor-pointer" : "chip cursor-pointer"}>
                  <input
                    type="checkbox"
                    className="mr-1.5"
                    checked={on}
                    onChange={() => setPicked(on ? picked.filter((x) => x !== d.id) : [...picked, d.id])}
                  />
                  {d.name}
                </label>
              );
            })}
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          {picked.length ? `${picked.length} विभाग छानिएको` : "सबै विभाग (कुनै छानिएको छैन)"}
        </p>
        {msg && <p className="text-sm font-semibold text-destructive">{msg}</p>}
        <DialogFooter>
          <button type="button" className="btn-soft" onClick={onClose}>
            रद्द
          </button>
          <button type="button" className="btn" disabled={busy || !loaded} onClick={save}>
            {busy ? "सेभ हुँदै…" : "सेभ गर्नुहोस्"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
