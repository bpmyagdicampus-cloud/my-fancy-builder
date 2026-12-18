import { useEffect, useMemo, useState } from "react";
import * as O from "@/lib/data/oversight";
import { BsDate, BsMonth, PrintHead } from "@/components/app/ui";
import { BS_MONTHS, fmtBs, todayBs } from "@/lib/bs";

type Teacher = { teacher_id: string; teacher_name: string; designation: string; dept: string };
type Row = {
  teacher_id: string;
  teacher_name: string;
  dept: string;
  class_id: string;
  class_name: string;
  subject: string;
  code: string;
  entry_id: string;
  entry_date: string;
  lh: number;
  topic: string;
  methods: string;
  total: number;
  present: number;
  not_held: string;
  remarks: string;
};

const classLabel = (r: Row) => `${r.code ? `${r.code} · ` : ""}${r.subject || "—"} (${r.class_name || "—"})`;
const explain = (e: { message?: string } | null | undefined) =>
  /report_(teachers|diary)|does not exist|schema cache|Not allowed/i.test(e?.message ?? "")
    ? "यो रिपोर्ट हेर्न अनुमति छैन, वा docs/phase7/53_roles_step2_access.sql अझै चलाइएको छैन। (Not allowed, or run that SQL file first.)"
    : (e?.message ?? "Failed");

/**
 * Admin, Administration and Department Heads: the daily diary of other teachers (read-only).
 * Which teachers appear is decided by the database (Admin = all, Administration = chosen departments or all,
 * Department Head = own department); this screen only filters and groups what it is given.
 */
export function TeacherDiaryReport() {
  const [mode, setMode] = useState<"month" | "range">("month");
  const [month, setMonth] = useState(todayBs().slice(0, 7));
  const [from, setFrom] = useState(`${todayBs().slice(0, 7)}-01`);
  const [to, setTo] = useState(todayBs());
  const [teacherId, setTeacherId] = useState("");
  const [dept, setDept] = useState("");
  const [classKey, setClassKey] = useState("");
  const [group, setGroup] = useState<"teacher" | "date">("teacher");

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let live = true;
    void O.rpcReportTeachers().then(({ data, error }: any) => {
      if (!live) return;
      if (error) return setErr(explain(error));
      setTeachers((data ?? []) as Teacher[]);
    });
    return () => {
      live = false;
    };
  }, []);

  const depts = useMemo(() => [...new Set(teachers.map((t) => t.dept).filter(Boolean))].sort(), [teachers]);
  const visibleTeachers = dept ? teachers.filter((t) => t.dept === dept) : teachers;

  const rangeFrom = mode === "month" ? `${month}-01` : from;
  const rangeTo = mode === "month" ? `${month}-32` : to;
  const ids = teacherId ? [teacherId] : dept ? visibleTeachers.map((t) => t.teacher_id) : null;

  useEffect(() => {
    if (!rangeFrom || !rangeTo) return;
    if (ids && !ids.length) {
      setRows([]);
      return;
    }
    let live = true;
    setLoading(true);
    setErr("");
    void O.rpcReportDiary(rangeFrom, rangeTo, ids).then(({ data, error }: any) => {
      if (!live) return;
      setLoading(false);
      if (error) {
        setRows([]);
        return setErr(explain(error));
      }
      setRows(((data ?? []) as Row[]).map((r) => ({ ...r, lh: Number(r.lh) || 0, total: Number(r.total) || 0, present: Number(r.present) || 0 })));
    });
    return () => {
      live = false;
    };
    // `ids` is rebuilt every render; its content is what matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeFrom, rangeTo, teacherId, dept, teachers.length]);

  const classOptions = useMemo(() => [...new Set(rows.map(classLabel))].sort(), [rows]);
  const activeClass = classOptions.includes(classKey) ? classKey : "";
  const shown = useMemo(
    () => (activeClass ? rows.filter((r) => classLabel(r) === activeClass) : rows),
    [rows, activeClass],
  );

  const held = (r: Row) => !r.not_held;
  const lhOf = (list: Row[]) => list.filter(held).reduce((a, r) => a + r.lh, 0);
  const attendance = (r: Row) => (r.total ? `${r.present} / ${r.total}` : "—");
  const status = (r: Row) =>
    r.not_held === "SA" ? "Not held · students absent" : r.not_held === "TA" ? "Not held · teacher absent" : "";

  const byTeacher = useMemo(() => {
    const t = new Map<string, { name: string; dept: string; classes: Map<string, Row[]> }>();
    for (const r of shown) {
      if (!t.has(r.teacher_id)) t.set(r.teacher_id, { name: r.teacher_name, dept: r.dept, classes: new Map() });
      const cm = t.get(r.teacher_id)!.classes;
      const k = classLabel(r);
      if (!cm.has(k)) cm.set(k, []);
      cm.get(k)!.push(r);
    }
    const list = [...t.values()].sort((a, b) => a.name.localeCompare(b.name));
    for (const x of list)
      for (const rs of x.classes.values()) rs.sort((a, b) => a.entry_date.localeCompare(b.entry_date));
    return list;
  }, [shown]);

  const byDate = useMemo(
    () => [...shown].sort((a, b) => a.entry_date.localeCompare(b.entry_date) || a.teacher_name.localeCompare(b.teacher_name)),
    [shown],
  );

  const [y = 2083, m = 1] = month.split("-").map(Number);
  const periodText = mode === "month" ? `${BS_MONTHS[m - 1]} ${y}` : `${fmtBs(from)} – ${fmtBs(to)}`;
  const teacherCount = new Set(shown.map((r) => r.teacher_id)).size;

  return (
    <>
      <div className="no-print mb-3 flex flex-wrap items-end gap-3">
        <div>
          <label className="lbl">अवधि · Period</label>
          <div className="flex gap-1.5">
            <button type="button" className={mode === "month" ? "chip-on" : "chip"} onClick={() => setMode("month")}>
              महिना
            </button>
            <button type="button" className={mode === "range" ? "chip-on" : "chip"} onClick={() => setMode("range")}>
              मिति अवधि
            </button>
          </div>
        </div>
        {mode === "month" ? (
          <div className="w-64">
            <label className="lbl">महिना · Month</label>
            <BsMonth value={month} onChange={setMonth} />
          </div>
        ) : (
          <>
            <div className="w-44">
              <label className="lbl">From</label>
              <BsDate value={from} onChange={setFrom} />
            </div>
            <div className="w-44">
              <label className="lbl">To</label>
              <BsDate value={to} onChange={setTo} />
            </div>
          </>
        )}
        {depts.length > 1 && (
          <div>
            <label className="lbl">विभाग · Department</label>
            <select
              className="field !w-52"
              value={dept}
              onChange={(e) => {
                setDept(e.target.value);
                setTeacherId("");
              }}
            >
              <option value="">सबै विभाग</option>
              {depts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="lbl">शिक्षक · Teacher</label>
          <select className="field !w-60" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
            <option value="">सबै शिक्षक ({visibleTeachers.length})</option>
            {visibleTeachers.map((t) => (
              <option key={t.teacher_id} value={t.teacher_id}>
                {t.teacher_name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl">कक्षा / विषय · Class / Subject</label>
          <select className="field !w-64" value={activeClass} onChange={(e) => setClassKey(e.target.value)}>
            <option value="">सबै कक्षा / विषय</option>
            {classOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="lbl">समूह · Group by</label>
          <div className="flex gap-1.5">
            <button type="button" className={group === "teacher" ? "chip-on" : "chip"} onClick={() => setGroup("teacher")}>
              शिक्षक → कक्षा/विषय
            </button>
            <button type="button" className={group === "date" ? "chip-on" : "chip"} onClick={() => setGroup("date")}>
              मिति अनुसार
            </button>
          </div>
        </div>
      </div>

      <section className="panel overflow-x-auto print-scroll-reset">
        <PrintHead
          title={
            <>
              Teachers' daily diary report — <b>{periodText}</b>
            </>
          }
        />
        {err && <p className="mb-2 text-sm font-semibold text-destructive">{err}</p>}
        <p className="mb-3 text-sm font-semibold">
          {loading
            ? "लोड हुँदै…"
            : `जम्मा: ${teacherCount} शिक्षक · ${shown.length} प्रविष्टि · ${shown.filter(held).length} पिरियड सञ्चालित · ${lhOf(shown)} LH`}
        </p>

        {group === "teacher" &&
          byTeacher.map((t) => (
            <div key={t.name + t.dept} className="mb-6 break-inside-avoid-page">
              <h3 className="mb-1 border-b border-border pb-1 text-base font-bold text-primary">
                {t.name} <span className="text-sm font-semibold text-muted-foreground">{t.dept ? `· ${t.dept}` : ""}</span>
              </h3>
              {[...t.classes.entries()]
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([label, rs]) => (
                  <div key={label} className="mb-3">
                    <div className="mb-1 text-sm font-bold">
                      {label}{" "}
                      <span className="font-semibold text-muted-foreground">
                        ({rs.filter(held).length} पिरियड · {lhOf(rs)} LH)
                      </span>
                    </div>
                    <table className="rtable text-sm">
                      <thead>
                        <tr>
                          <th className="w-32">Date</th>
                          <th>Topic</th>
                          <th className="w-16">LH</th>
                          <th className="w-24">Present</th>
                          <th>Remarks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rs.map((r) => (
                          <tr key={r.entry_id + r.teacher_id}>
                            <td className="whitespace-nowrap">{fmtBs(r.entry_date)}</td>
                            <td>{r.topic}</td>
                            <td>{held(r) ? r.lh : "—"}</td>
                            <td>{attendance(r)}</td>
                            <td>
                              {status(r) && <b>{status(r)}</b>} {r.remarks}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
            </div>
          ))}

        {group === "date" && !!byDate.length && (
          <table className="rtable text-sm">
            <thead>
              <tr>
                <th className="w-32">Date</th>
                <th>Teacher</th>
                <th>Class / Subject</th>
                <th>Topic</th>
                <th className="w-16">LH</th>
                <th className="w-24">Present</th>
                <th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {byDate.map((r) => (
                <tr key={r.entry_id + r.teacher_id}>
                  <td className="whitespace-nowrap">{fmtBs(r.entry_date)}</td>
                  <td>{r.teacher_name}</td>
                  <td>{classLabel(r)}</td>
                  <td>{r.topic}</td>
                  <td>{held(r) ? r.lh : "—"}</td>
                  <td>{attendance(r)}</td>
                  <td>
                    {status(r) && <b>{status(r)}</b>} {r.remarks}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {!loading && !err && !shown.length && (
          <p className="text-sm text-muted-foreground">यस अवधिमा कुनै डायरी प्रविष्टि भेटिएन। (No diary entries found.)</p>
        )}
      </section>
    </>
  );
}
