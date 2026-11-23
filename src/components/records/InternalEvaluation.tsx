import { useState } from "react";
import { ClassSelect } from "@/components/app/ui";
import { useTeacher, updateData, studentsOf, uid, attendanceTakenOf, type EvalScheme } from "@/lib/store";
import { ASSESS_KINDS } from "@/lib/constants";

const ATT = "attendance";
const PART_OPTIONS: { key: string; label: string }[] = [
  { key: ATT, label: "हाजिरी · Attendance" },
  ...ASSESS_KINDS.map((k) => ({ key: k, label: k })),
];
const labelOf = (key: string) => PART_OPTIONS.find((o) => o.key === key)?.label ?? key;

export function InternalEvaluation() {
  const { data } = useTeacher();
  const [cls, setCls] = useState("");
  const [draft, setDraft] = useState<EvalScheme | null>(null);

  const saved = data.evalSchemes?.find((s) => s.classId === cls);
  const base: EvalScheme = saved ?? { id: "", classId: cls, fullMarks: 100, parts: [] };
  const edit: EvalScheme = draft && draft.classId === cls ? draft : base;
  const sum = edit.parts.reduce((a, p) => a + (Number(p.weight) || 0), 0);
  const ok = sum === Number(edit.fullMarks);

  const patch = (p: Partial<EvalScheme>) => setDraft({ ...edit, ...p });
  const setPart = (i: number, p: Partial<EvalScheme["parts"][number]>) =>
    patch({ parts: edit.parts.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const addPart = () => patch({ parts: [...edit.parts, { key: ATT, label: labelOf(ATT), weight: 0 }] });
  const delPart = (i: number) => patch({ parts: edit.parts.filter((_, j) => j !== i) });

  const save = () => {
    if (!cls) return alert("कक्षा छान्नुहोस् · Select a class");
    if (!ok) return alert(`भारको योगफल (${sum}) पूर्णाङ्क (${edit.fullMarks}) सँग मिल्नुपर्छ`);
    updateData((d) => {
      const list = (d.evalSchemes ?? []).filter((s) => s.classId !== cls);
      list.push({
        ...edit,
        id: edit.id || uid(),
        parts: edit.parts.map((p) => ({ ...p, label: labelOf(p.key) })),
      });
      d.evalSchemes = list;
    });
    setDraft(null);
  };

  // ---- report ----
  const students = studentsOf(data.classes.find((c) => c.id === cls));
  const diaries = data.diary.filter((e) => e.classId === cls && !e.notHeld && attendanceTakenOf(e) && (e.total ?? 0) > 0);
  const rows = saved
    ? students.map((name, i) => {
        const cells: (number | null)[] = saved.parts.map((p) => {
          if (p.key === ATT) {
            if (!diaries.length) return null;
            const present = diaries.filter((e) => !e.absent.includes(name)).length;
            return (present / diaries.length) * p.weight;
          }
          const ratios = data.assess
            .filter((a) => a.classId === cls && a.kind === p.key && Number(a.max) > 0)
            .map((a) => {
              const m = a.marks[name]?.m;
              if (m === undefined || m === "" || isNaN(Number(m))) return null;
              return Math.min(1, Number(m) / Number(a.max));
            })
            .filter((r): r is number => r !== null);
          if (!ratios.length) return null;
          return (ratios.reduce((x, y) => x + y, 0) / ratios.length) * p.weight;
        });
        const total = cells.reduce<number>((a, c) => a + (c ?? 0), 0);
        return { no: i + 1, name, cells, total };
      })
    : [];

  return (
    <div className="space-y-4">
      <div className="no-print">
        <label className="lbl">Class · कक्षा</label>
        <ClassSelect active value={cls} onChange={setCls} />
      </div>

      {cls && (
        <div className="no-print rounded-xl border p-3.5 space-y-3">
          <div className="font-semibold">मूल्याङ्कन योजना · Evaluation scheme</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="lbl">जम्मा पूर्णाङ्क · Full marks</label>
              <input type="number" className="field" value={edit.fullMarks} onChange={(e) => patch({ fullMarks: +e.target.value })} />
            </div>
          </div>
          {edit.parts.map((p, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_120px_auto]">
              <select className="field" value={p.key} onChange={(e) => setPart(i, { key: e.target.value, label: labelOf(e.target.value) })}>
                {PART_OPTIONS.map((o) => (
                  <option key={o.key} value={o.key}>{o.label}</option>
                ))}
              </select>
              <input type="number" className="field" value={p.weight} onChange={(e) => setPart(i, { weight: +e.target.value })} />
              <button className="btn-soft" onClick={() => delPart(i)}>हटाउनुहोस्</button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <button className="btn-soft" onClick={addPart}>+ भाग थप्नुहोस् · Add part</button>
            <span className={ok ? "text-emerald-700" : "text-red-600"}>
              भारको योगफल: {sum} / {edit.fullMarks} {ok ? "✓" : "— मिलाउनुहोस्"}
            </span>
            <button className="btn-soft" onClick={save}>सेभ गर्नुहोस् · Save</button>
          </div>
        </div>
      )}

      {saved && (
        <div className="space-y-2">
          <div className="no-print flex items-center justify-between">
            <div className="font-semibold">आन्तरिक मूल्याङ्कन प्रतिवेदन · Internal evaluation report</div>
            <button className="btn-soft" onClick={() => window.print()}>छाप्नुहोस् · Print</button>
          </div>
          <div className="overflow-x-auto">
            <table className="rtable text-sm">
              <thead>
                <tr>
                  <th>S.N.</th>
                  <th>विद्यार्थी · Student</th>
                  {saved.parts.map((p, i) => (
                    <th key={i}>{p.label} ({p.weight})</th>
                  ))}
                  <th>जम्मा ({saved.fullMarks})</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name}>
                    <td>{r.no}</td>
                    <td>{r.name}</td>
                    {r.cells.map((c, i) => (
                      <td key={i}>{c === null ? "—" : c.toFixed(1)}</td>
                    ))}
                    <td className="font-semibold">{r.total.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">— भनेको त्यस भागको अंक अझै प्रविष्ट नभएको हो। सबै अंक औसतमा गणना हुन्छ।</p>
        </div>
      )}
    </div>
  );
}
