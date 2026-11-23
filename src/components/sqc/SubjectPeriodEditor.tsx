import { useState } from "react";
import { saveSubjectPeriod, clearSubjectPeriods, type R } from "@/lib/sqc-data";
import { hhmm, type Period } from "@/lib/sqc";

/** Admin sets period times per subject. Subjects without their own times use the global periods. */
export function SubjectPeriodEditor({ subjects, periods, onChanged }: { subjects: string[]; periods: Period[]; onChanged: () => void }) {
  const [subject, setSubject] = useState("");
  const [draft, setDraft] = useState<Record<number, { s: string; e: string }>>({});
  const globalOf = (n: number) => periods.find((p) => p.period_no === n && !p.subject);
  const ownOf = (n: number) => periods.find((p) => p.period_no === n && p.subject === subject);
  const valueOf = (n: number) =>
    draft[n] ?? {
      s: hhmm((ownOf(n) ?? globalOf(n))?.start_time),
      e: hhmm((ownOf(n) ?? globalOf(n))?.end_time),
    };

  const save = async () => {
    if (!subject) return alert("विषय छान्नुहोस् · Select a subject");
    for (let n = 1; n <= 12; n++) {
      const v = valueOf(n);
      if (!v.s || !v.e) continue;
      if (v.e <= v.s) return alert(`पिरियड ${n}: अन्त्य समय सुरु समय भन्दा पछि हुनुपर्छ`);
      const r: R<null> = await saveSubjectPeriod(subject, { period_no: n, start_time: `${v.s}:00`, end_time: `${v.e}:00` });
      if (!r.ok) return alert(r.error);
    }
    setDraft({});
    onChanged();
  };

  const reset = async () => {
    if (!subject || !confirm(`${subject} को पिरियड समय हटाउने? · Remove this subject's timings?`)) return;
    const r = await clearSubjectPeriods(subject);
    if (!r.ok) return alert(r.error);
    setDraft({});
    onChanged();
  };

  return (
    <div className="panel mt-4 overflow-x-auto">
      <div className="mb-2 font-semibold">विषयगत पिरियड समय · Subject-wise period timing</div>
      <p className="mb-3 text-xs text-muted-foreground">
        यहाँ राखिएको समय त्यही विषयको रिपोर्टमा प्रयोग हुन्छ। नराखिएका पिरियडमा माथिको सामान्य समय लागू हुन्छ।
      </p>
      <select className="field mb-3 !w-72" value={subject} onChange={(e) => { setSubject(e.target.value); setDraft({}); }}>
        <option value="">— विषय छान्नुहोस् · Select subject —</option>
        {subjects.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
      {subject && (
        <>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="p-2">Period</th>
                <th className="p-2">Start</th>
                <th className="p-2">End</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
                const v = valueOf(n);
                return (
                  <tr key={n} className="border-b border-border">
                    <td className="p-2 font-medium">{n}</td>
                    <td className="p-2">
                      <input className="field !w-32" type="time" value={v.s} onChange={(e) => setDraft({ ...draft, [n]: { ...v, s: e.target.value } })} />
                    </td>
                    <td className="p-2">
                      <input className="field !w-32" type="time" value={v.e} onChange={(e) => setDraft({ ...draft, [n]: { ...v, e: e.target.value } })} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn" onClick={save}>सेभ गर्नुहोस् · Save</button>
            <button className="btn-soft" onClick={reset}>सामान्य समयमा फर्काउनुहोस्</button>
          </div>
        </>
      )}
    </div>
  );
}
