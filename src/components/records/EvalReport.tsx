import { PrintHead } from "@/components/app/ui";
import { useTeacher, studentsOf, attendanceTakenOf, type EvalScheme } from "@/lib/store";

export const ATT = "attendance";
const PART_NAMES: Record<string, string> = { [ATT]: "Attendance" };
/** English label shown for a scheme part (stored labels may be from older Nepali versions). */
export const evalPartLabel = (key: string) => PART_NAMES[key] ?? key;

type TData = ReturnType<typeof useTeacher>["data"];

/** Per-student marks for a saved scheme. Attendance is the share of this class's counted periods the student attended. */
export function buildEvalRows(scheme: EvalScheme, classId: string, data: TData) {
  const students = studentsOf(data.classes.find((c) => c.id === classId));
  const diaries = data.diary.filter((e) => e.classId === classId && !e.notHeld && attendanceTakenOf(e) && (e.total ?? 0) > 0);
  return students.map((name, i) => {
    const cells: (number | null)[] = scheme.parts.map((p) => {
      if (p.key === ATT) {
        if (!diaries.length) return null;
        const present = diaries.filter((e) => !e.absent.includes(name)).length;
        return (present / diaries.length) * p.weight;
      }
      const ratios = data.assess
        .filter((a) => a.classId === classId && a.kind === p.key && Number(a.max) > 0)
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
  });
}

/** Printable internal evaluation report (English only), with the class teacher's name and signature on the right. */
export function EvalReport({ classId }: { classId: string }) {
  const { profile, data } = useTeacher();
  const c = data.classes.find((x) => x.id === classId);
  const scheme = data.evalSchemes?.find((s) => s.classId === classId);
  if (!c || !scheme) return null;
  const rows = buildEvalRows(scheme, classId, data);

  return (
    <section className="panel overflow-x-auto print-scroll-reset">
      <PrintHead title={<>Internal Evaluation Report — {c.name}, {c.subject} {c.code}</>} />
      <div className="mb-2 text-sm">
        Full marks: <b>{scheme.fullMarks}</b>
      </div>
      <table className="rtable text-sm">
        <thead>
          <tr>
            <th>S.N.</th>
            <th>Student</th>
            {scheme.parts.map((p, i) => (
              <th key={i}>{evalPartLabel(p.key)} ({p.weight})</th>
            ))}
            <th>Total ({scheme.fullMarks})</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td>{r.no}</td>
              <td>{r.name}</td>
              {r.cells.map((v, i) => (
                <td key={i}>{v === null ? "—" : v.toFixed(1)}</td>
              ))}
              <td className="font-semibold">{r.total.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="no-print mt-2 text-xs text-muted-foreground">
        — means the marks for this part have not been entered yet. All marks are counted as an average.
      </p>
      <div className="mt-12 flex justify-end">
        <div className="w-64 text-center text-sm">
          <div className="h-10 border-b border-foreground" />
          <div className="pt-1.5 font-bold">{profile?.name}</div>
          <div className="text-muted-foreground">Class teacher{profile?.designation ? ` · ${profile.designation}` : ""}</div>
          <div className="text-xs text-muted-foreground">Signature</div>
        </div>
      </div>
    </section>
  );
}
