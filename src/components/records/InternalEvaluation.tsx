import { useState } from "react";
import { ClassSelect } from "@/components/app/ui";
import { EvalReport, ATT, evalPartLabel } from "@/components/records/EvalReport";
import { useTeacher, updateData, uid, type EvalScheme } from "@/lib/store";
import { ASSESS_KINDS } from "@/lib/constants";

const PART_OPTIONS: { key: string; label: string }[] = [
  { key: ATT, label: "Attendance" },
  ...ASSESS_KINDS.map((k) => ({ key: k, label: k })),
];

export function InternalEvaluation() {
  const { data } = useTeacher();
  const [cls, setCls] = useState("");
  const [draft, setDraft] = useState<EvalScheme | null>(null);
  const [showScheme, setShowScheme] = useState(false);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [target, setTarget] = useState("");

  const c = data.classes.find((x) => x.id === cls);
  const saved = data.evalSchemes?.find((s) => s.classId === cls);
  const base: EvalScheme = saved ?? { id: "", classId: cls, fullMarks: 100, parts: [] };
  const edit: EvalScheme = draft && draft.classId === cls ? draft : base;
  const sum = edit.parts.reduce((a, p) => a + (Number(p.weight) || 0), 0);
  const ok = sum === Number(edit.fullMarks);
  const editing = !!cls && (!saved || showScheme);

  const patch = (p: Partial<EvalScheme>) => setDraft({ ...edit, ...p });
  const setPart = (i: number, p: Partial<EvalScheme["parts"][number]>) =>
    patch({ parts: edit.parts.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const addPart = () => patch({ parts: [...edit.parts, { key: ATT, label: evalPartLabel(ATT), weight: 0 }] });
  const delPart = (i: number) => {
    setMenuFor(null);
    patch({ parts: edit.parts.filter((_, j) => j !== i) });
  };

  const save = () => {
    if (!cls) return alert("Select a class");
    if (!ok) return alert(`Total weight (${sum}) must equal full marks (${edit.fullMarks})`);
    updateData((d) => {
      const list = (d.evalSchemes ?? []).filter((s) => s.classId !== cls);
      list.push({
        ...edit,
        id: edit.id || uid(),
        parts: edit.parts.map((p) => ({ ...p, label: evalPartLabel(p.key) })),
      });
      d.evalSchemes = list;
    });
    setDraft(null);
    setShowScheme(false);
  };

  /** Other subjects of the same class (same class name). */
  const sisters = c ? data.classes.filter((x) => x.id !== c.id && x.name === c.name && !x.closed) : [];

  /** Copy the saved scheme to another subject; "Move" also removes it from this one. */
  const copyTo = (move: boolean) => {
    const t = data.classes.find((x) => x.id === target);
    if (!saved || !t) return;
    if (data.evalSchemes?.some((s) => s.classId === t.id) && !confirm(`${t.name} · ${t.subject} already has a scheme. Replace it?`)) return;
    if (move && !confirm("Move this scheme? It will be removed from this subject.")) return;
    updateData((d) => {
      const list = (d.evalSchemes ?? []).filter((s) => s.classId !== t.id && !(move && s.classId === cls));
      list.push({ ...saved, id: uid(), classId: t.id, parts: saved.parts.map((p) => ({ ...p })) });
      d.evalSchemes = list;
    });
    setDraft(null);
    setShowScheme(false);
    setTarget("");
    if (move) setCls(t.id);
  };

  return (
    <div className="space-y-4">
      <div className="no-print">
        <label className="lbl">Class · कक्षा</label>
        <ClassSelect
          active
          value={cls}
          onChange={(v) => {
            setCls(v);
            setShowScheme(false);
            setDraft(null);
            setMenuFor(null);
            setTarget("");
          }}
        />
      </div>

      {cls && (
        <div className="no-print rounded-xl border p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold">Evaluation scheme</div>
            {saved && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={showScheme}
                  onChange={(e) => {
                    setShowScheme(e.target.checked);
                    setDraft(null);
                  }}
                />
                Show evaluation scheme
              </label>
            )}
          </div>
          {!saved && <p className="text-xs text-muted-foreground">No scheme saved for this class yet.</p>}

          {editing && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="lbl">Full marks</label>
                  <input type="number" className="field" value={edit.fullMarks} onChange={(e) => patch({ fullMarks: +e.target.value })} />
                </div>
              </div>
              {edit.parts.map((p, i) => (
                <div key={i} className="grid gap-2 sm:grid-cols-[1fr_120px_auto]">
                  <select className="field" value={p.key} onChange={(e) => setPart(i, { key: e.target.value, label: evalPartLabel(e.target.value) })}>
                    {PART_OPTIONS.map((o) => (
                      <option key={o.key} value={o.key}>{o.label}</option>
                    ))}
                  </select>
                  <input type="number" className="field" value={p.weight} onChange={(e) => setPart(i, { weight: +e.target.value })} />
                  <div className="relative">
                    <button type="button" className="btn-soft !px-3" aria-label="More actions" onClick={() => setMenuFor(menuFor === i ? null : i)}>
                      ⋮
                    </button>
                    {menuFor === i && (
                      <div className="absolute right-0 z-10 mt-1 w-32 rounded-md border bg-background p-1 shadow-md">
                        <button type="button" className="w-full rounded px-2 py-1 text-left text-sm text-destructive hover:bg-muted" onClick={() => delPart(i)}>
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <button className="btn-soft" onClick={addPart}>+ Add part</button>
                <span className={ok ? "text-emerald-700" : "text-red-600"}>
                  Total weight: {sum} / {edit.fullMarks} {ok ? "✓" : "— adjust to match"}
                </span>
                <button className="btn-soft" onClick={save}>Save</button>
              </div>
            </>
          )}

          {saved && sisters.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t pt-3 text-sm">
              <span className="text-muted-foreground">Copy or move this scheme to:</span>
              <select className="field !w-72" value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="">— Select subject —</option>
                {sisters.map((x) => (
                  <option key={x.id} value={x.id}>{x.name} · {x.subject} {x.code}</option>
                ))}
              </select>
              <button className="btn-soft" disabled={!target} onClick={() => copyTo(false)}>Copy</button>
              <button className="btn-soft" disabled={!target} onClick={() => copyTo(true)}>Move</button>
            </div>
          )}
        </div>
      )}

      {saved && (
        <div className="space-y-2">
          <div className="no-print flex items-center justify-between">
            <div className="font-semibold">Internal evaluation report</div>
            <button className="btn-soft" onClick={() => window.print()}>Print</button>
          </div>
          <EvalReport classId={cls} />
          <p className="no-print text-xs text-muted-foreground">
            — means the marks for this part have not been entered yet. All marks are counted as an average.
          </p>
        </div>
      )}
    </div>
  );
}
