import { useState } from "react";
import { saveClassPeriod, clearClassPeriod, type R } from "@/lib/sqc-data";
import { className, hhmm, type Period, type SqcClass } from "@/lib/sqc";

type Edit = { n: number; s: string; e: string } | null;

/** Admin sets period times per class: view, edit, remove and restore each period row. */
export function ClassPeriodEditor({ classes, periods, onChanged }: { classes: SqcClass[]; periods: Period[]; onChanged: () => void }) {
  const [classId, setClassId] = useState("");
  const [edit, setEdit] = useState<Edit>(null);
  const globalOf = (n: number) => periods.find((p) => p.period_no === n && !p.class_id);
  const ownOf = (n: number) => periods.find((p) => p.period_no === n && p.class_id === classId);

  const done = () => {
    setEdit(null);
    onChanged();
  };

  const saveRow = async (n: number, s: string, e: string, active = true) => {
    if (!s || !e) return alert("सुरु र अन्त्य समय दुवै राख्नुहोस्");
    if (e <= s) return alert(`पिरियड ${n}: अन्त्य समय सुरु समय भन्दा पछि हुनुपर्छ`);
    const r: R<null> = await saveClassPeriod(classId, { period_no: n, start_time: `${s}:00`, end_time: `${e}:00`, is_active: active });
    if (!r.ok) return alert(r.error);
    done();
  };

  const setActive = async (n: number, active: boolean) => {
    const eff = ownOf(n) ?? globalOf(n);
    if (!eff) return alert("यो पिरियडको समय छैन");
    await saveRow(n, hhmm(eff.start_time), hhmm(eff.end_time), active);
  };

  const restoreDefault = async (n: number) => {
    if (!confirm(`पिरियड ${n} सामान्य समयमा फर्काउने? · Restore default for period ${n}?`)) return;
    const r = await clearClassPeriod(classId, n);
    if (!r.ok) return alert(r.error);
    done();
  };

  const className_ = className(classes.find((c) => c.id === classId));

  return (
    <div className="panel mt-4 overflow-x-auto">
      <div className="mb-2 font-semibold">कक्षागत पिरियड समय · Class-wise period timing</div>
      <p className="mb-3 text-xs text-muted-foreground">
        हरेक कक्षामा पिरियड संख्या फरक हुन सक्छ। अनावश्यक पिरियड हटाउन सकिन्छ (रिपोर्टमा देखिँदैन)। नराखिएको पिरियडमा सामान्य समय लागू हुन्छ।
      </p>
      <select className="field mb-3 !w-72" value={classId} onChange={(e) => { setClassId(e.target.value); setEdit(null); }}>
        <option value="">— कक्षा छान्नुहोस् · Select class —</option>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>{className(c)}</option>
        ))}
      </select>
      {classId && (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="p-2">#</th>
              <th className="p-2">सुरु · Start</th>
              <th className="p-2">अन्त्य · End</th>
              <th className="p-2">स्थिति · Status</th>
              <th className="p-2">कार्य · Actions</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
              const own = ownOf(n);
              const eff = own ?? globalOf(n);
              const removed = !!own && own.is_active === false;
              const isEditing = edit?.n === n;
              if (!eff && !isEditing) return null;
              const status = removed ? "हटाइएको · Removed" : own ? "कक्षा · Class" : eff ? "सामान्य · Default" : "—";
              return (
                <tr key={n} className={`border-b border-border ${removed ? "text-muted-foreground line-through" : ""}`}>
                  <td className="p-2 font-medium">{n}</td>
                  {isEditing ? (
                    <>
                      <td className="p-2">
                        <input className="field !w-32" type="time" value={edit!.s} onChange={(e) => setEdit({ ...edit!, s: e.target.value })} />
                      </td>
                      <td className="p-2">
                        <input className="field !w-32" type="time" value={edit!.e} onChange={(e) => setEdit({ ...edit!, e: e.target.value })} />
                      </td>
                      <td className="p-2">{status}</td>
                      <td className="p-2 flex flex-wrap gap-2">
                        <button className="btn" onClick={() => saveRow(n, edit!.s, edit!.e)}>सेभ</button>
                        <button className="btn-soft" onClick={() => setEdit(null)}>रद्द</button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="p-2">{hhmm(eff?.start_time) || "—"}</td>
                      <td className="p-2">{hhmm(eff?.end_time) || "—"}</td>
                      <td className="p-2">{status}</td>
                      <td className="p-2 flex flex-wrap gap-2">
                        <button className="btn-soft" onClick={() => setEdit({ n, s: hhmm(eff?.start_time), e: hhmm(eff?.end_time) })}>सम्पादन</button>
                        {removed ? (
                          <button className="btn-soft" onClick={() => setActive(n, true)}>पुनः थप्ने</button>
                        ) : (
                          eff && <button className="btn-soft" onClick={() => setActive(n, false)}>हटाउने</button>
                        )}
                        {own && <button className="btn-soft" onClick={() => restoreDefault(n)}>सामान्य समय</button>}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {classId && <div className="mt-2 text-xs text-muted-foreground">{className_}</div>}
    </div>
  );
}
