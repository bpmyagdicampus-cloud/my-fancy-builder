import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import * as O from "@/lib/data/oversight";
import * as C from "@/lib/campus";
import { useCloud, viewTeacherReadOnly } from "@/lib/cloud";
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
/** One class/subject of one teacher: course total, done till the end of the period, classes taken. */
type Prog = {
  teacher_id: string;
  teacher_name: string;
  dept: string;
  class_id: string;
  class_name: string;
  subject: string;
  code: string;
  total_lh: number;
  done_lh: number;
  entries: number;
  not_held: number;
  last_date: string | null;
};

const classLabel = (r: { code: string; subject: string; class_name: string }) =>
  `${r.code ? `${r.code} · ` : ""}${r.subject || "—"} (${r.class_name || "—"})`;
const n2 = (x: number) => Math.round(x * 100) / 100;
const pct = (done: number, total: number) => (total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0);
const explain = (e: { message?: string } | null | undefined) =>
  /report_(teachers|diary|progress)|open_teacher_readonly|does not exist|schema cache|Not allowed/i.test(e?.message ?? "")
    ? "यो रिपोर्ट हेर्न अनुमति छैन, वा docs/phase7 को SQL फाइल (53 र 55) अझै चलाइएको छैन। (Not allowed, or run those SQL files first.)"
    : (e?.message ?? "Failed");

/**
 * Admin, Administration and Department Heads: the daily diary of other teachers, with a subject-wise and
 * teacher-wise summary of what is finished and what is left. Read-only.
 * Which teachers appear is decided by the database (Admin = all, Administration = chosen departments or all,
 * Department Head = own department); this screen only filters and groups what it is given.
 */
export function TeacherDiaryReport() {
  const cl = useCloud();
  const lk = C.useLookup();
  const nav = useNavigate();
  const [mode, setMode] = useState<"month" | "range">("month");
  const [month, setMonth] = useState(todayBs().slice(0, 7));
  const [from, setFrom] = useState(`${todayBs().slice(0, 7)}-01`);
  const [to, setTo] = useState(todayBs());
  const [teacherId, setTeacherId] = useState("");
  const [dept, setDept] = useState("");
  const [classKey, setClassKey] = useState("");
  const [group, setGroup] = useState<"teacher" | "date">("teacher");
  const [details, setDetails] = useState(true);

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [scopeIds, setScopeIds] = useState<string[] | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [progress, setProgress] = useState<Prog[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [progErr, setProgErr] = useState("");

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

  // Administration: the departments chosen for this person (none chosen = all departments)
  const isAdmin = cl.roles.includes("admin");
  const isAdministration = cl.roles.includes("administration");
  useEffect(() => {
    if (isAdmin || !isAdministration || !cl.userId) return;
    let live = true;
    void O.selectAdministrationScope(cl.userId).then(({ data }: any) => {
      if (live) setScopeIds(((data ?? []) as { department_id: string }[]).map((r) => r.department_id));
    });
    return () => {
      live = false;
    };
  }, [isAdmin, isAdministration, cl.userId]);

  // All departments this person may look at (not only those that already have a teacher in the list)
  const { deptNames, deptOf } = useMemo(() => {
    let list = lk.departments;
    if (!isAdmin) {
      if (isAdministration) {
        if (scopeIds?.length) list = list.filter((d) => scopeIds.includes(d.id));
      } else {
        const mine = lk.heads.filter((h) => h.user_id === cl.userId).map((h) => h.department_id);
        list = list.filter((d) => mine.includes(d.id));
      }
    }
    const canon = new Map(list.map((d) => [d.name.trim().toLowerCase(), d.name]));
    const of = (t: { dept: string }) => canon.get((t.dept || "").trim().toLowerCase()) ?? (t.dept || "");
    const names = [...new Set([...list.map((d) => d.name), ...teachers.map(of).filter(Boolean)])].sort();
    return { deptNames: names, deptOf: of };
  }, [lk.departments, lk.heads, isAdmin, isAdministration, scopeIds, cl.userId, teachers]);

  const visibleTeachers = dept ? teachers.filter((t) => deptOf(t) === dept) : teachers;

  const rangeFrom = mode === "month" ? `${month}-01` : from;
  const rangeTo = mode === "month" ? `${month}-32` : to;
  const ids = teacherId ? [teacherId] : dept ? visibleTeachers.map((t) => t.teacher_id) : null;

  useEffect(() => {
    if (!rangeFrom || !rangeTo) return;
    if (ids && !ids.length) {
      setRows([]);
      setProgress([]);
      return;
    }
    let live = true;
    setLoading(true);
    setErr("");
    setProgErr("");
    void O.rpcReportDiary(rangeFrom, rangeTo, ids).then(({ data, error }: any) => {
      if (!live) return;
      setLoading(false);
      if (error) {
        setRows([]);
        return setErr(explain(error));
      }
      setRows(((data ?? []) as Row[]).map((r) => ({ ...r, lh: Number(r.lh) || 0, total: Number(r.total) || 0, present: Number(r.present) || 0 })));
    });
    void O.rpcReportProgress(rangeTo, ids).then(({ data, error }: any) => {
      if (!live) return;
      if (error) {
        setProgress([]);
        return setProgErr(explain(error));
      }
      setProgress(
        ((data ?? []) as Prog[]).map((r) => ({ ...r, total_lh: Number(r.total_lh) || 0, done_lh: Number(r.done_lh) || 0, entries: Number(r.entries) || 0, not_held: Number(r.not_held) || 0 })),
      );
    });
    return () => {
      live = false;
    };
    // `ids` is rebuilt every render; its content is what matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeFrom, rangeTo, teacherId, dept, teachers.length]);

  const classOptions = useMemo(
    () => [...new Set([...rows.map(classLabel), ...progress.map(classLabel)])].sort(),
    [rows, progress],
  );
  const activeClass = classOptions.includes(classKey) ? classKey : "";
  const shown = useMemo(
    () => (activeClass ? rows.filter((r) => classLabel(r) === activeClass) : rows),
    [rows, activeClass],
  );
  const shownProgress = useMemo(
    () => (activeClass ? progress.filter((r) => classLabel(r) === activeClass) : progress),
    [progress, activeClass],
  );

  const held = (r: Row) => !r.not_held;
  const lhOf = (list: Row[]) => list.filter(held).reduce((a, r) => a + r.lh, 0);
  const attendance = (r: Row) => (r.total ? `${r.present} / ${r.total}` : "—");
  const status = (r: Row) =>
    r.not_held === "SA" ? "Not held · students absent" : r.not_held === "TA" ? "Not held · teacher absent" : "";

  const byTeacher = useMemo(() => {
    const t = new Map<string, { id: string; name: string; dept: string; classes: Map<string, Row[]> }>();
    for (const r of shown) {
      if (!t.has(r.teacher_id)) t.set(r.teacher_id, { id: r.teacher_id, name: r.teacher_name, dept: r.dept, classes: new Map() });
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

  // Summary: LH taught inside the chosen period, per teacher and class
  const periodLh = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) if (held(r)) m.set(`${r.teacher_id}|${r.class_id}`, (m.get(`${r.teacher_id}|${r.class_id}`) ?? 0) + r.lh);
    return m;
  }, [rows]);

  const summary = useMemo(() => {
    const t = new Map<string, { id: string; name: string; dept: string; rows: Prog[] }>();
    for (const r of shownProgress) {
      if (!t.has(r.teacher_id)) t.set(r.teacher_id, { id: r.teacher_id, name: r.teacher_name, dept: r.dept, rows: [] });
      t.get(r.teacher_id)!.rows.push(r);
    }
    return [...t.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [shownProgress]);
  const sum = (list: Prog[], f: (p: Prog) => number) => list.reduce((a, p) => a + f(p), 0);

  const [y = 2083, m = 1] = month.split("-").map(Number);
  const periodText = mode === "month" ? `${BS_MONTHS[m - 1]} ${y}` : `${fmtBs(from)} – ${fmtBs(to)}`;
  const asOf = mode === "month" ? `${BS_MONTHS[m - 1]} ${y} सम्म` : `${fmtBs(to)} सम्म`;
  const teacherCount = new Set(shown.map((r) => r.teacher_id)).size;

  const openDiary = async (id: string) => {
    try {
      await viewTeacherReadOnly(id);
      void nav({ to: "/reports", search: { tab: "month" } });
    } catch (e: any) {
      alert(explain(e));
    }
  };

  const bar = (p: number) => (
    <div className="flex items-center gap-2">
      <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${p >= 80 ? "bg-emerald-500" : p >= 40 ? "bg-sky-500" : "bg-amber-500"}`} style={{ width: `${p}%` }} />
      </div>
      <span className="font-semibold">{p}%</span>
    </div>
  );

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
        {deptNames.length > 0 && (
          <div>
            <label className="lbl">विभाग · Department</label>
            <select
              className="field !w-56"
              value={dept}
              onChange={(e) => {
                setDept(e.target.value);
                setTeacherId("");
              }}
            >
              <option value="">सबै विभाग ({teachers.length} शिक्षक)</option>
              {deptNames.map((d) => (
                <option key={d} value={d}>
                  {d} ({teachers.filter((t) => deptOf(t) === d).length})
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
          <label className="lbl">विवरण · Details</label>
          <div className="flex gap-1.5">
            <button type="button" className={details ? "chip-on" : "chip"} onClick={() => setDetails(true)}>
              सारांश + विवरण
            </button>
            <button type="button" className={!details ? "chip-on" : "chip"} onClick={() => setDetails(false)}>
              सारांश मात्र
            </button>
          </div>
        </div>
        {details && (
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
        )}
      </div>

      <section className="panel overflow-x-auto print-scroll-reset">
        <PrintHead
          title={
            <>
              Teachers' diary report — <b>{periodText}</b>
            </>
          }
        />
        {err && <p className="mb-2 text-sm font-semibold text-destructive">{err}</p>}
        <p className="mb-3 text-sm font-semibold">
          {loading
            ? "लोड हुँदै…"
            : `जम्मा: ${teacherCount} शिक्षक · ${shown.length} प्रविष्टि · ${shown.filter(held).length} पिरियड सञ्चालित · ${n2(lhOf(shown))} LH (यस अवधिमा)`}
        </p>

        {/* ---------- subject-wise and teacher-wise summary: what is finished and what is left ---------- */}
        <h3 className="mb-1.5 border-b border-border pb-1 text-base font-bold text-primary">
          सारांश · Summary <span className="text-sm font-semibold text-muted-foreground">({asOf})</span>
        </h3>
        {progErr && <p className="mb-2 text-sm font-semibold text-destructive">{progErr}</p>}
        {!!summary.length && (
          <table className="rtable mb-6 text-sm">
            <thead>
              <tr>
                <th>शिक्षक / कक्षा · विषय</th>
                <th className="w-20">Course LH</th>
                <th className="w-20">Done LH</th>
                <th className="w-24">Remaining LH</th>
                <th className="w-40">Progress</th>
                <th className="w-24">Classes taken</th>
                <th className="w-20">Not held</th>
                <th className="w-24">यस अवधिमा LH</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((t) => {
                const total = sum(t.rows, (p) => p.total_lh);
                const done = sum(t.rows, (p) => p.done_lh);
                return [
                  <tr key={`${t.id}-h`} className="bg-muted/40 font-bold">
                    <td>
                      {t.name} {t.dept ? <span className="font-semibold text-muted-foreground">· {t.dept}</span> : null}
                      <button type="button" className="no-print btn-soft ml-2 !py-0.5 text-xs" onClick={() => openDiary(t.id)}>
                        👁 डायरी / रिपोर्ट खोल्नुहोस्
                      </button>
                    </td>
                    <td>{n2(total)}</td>
                    <td>{n2(done)}</td>
                    <td>{n2(Math.max(0, total - done))}</td>
                    <td>{bar(pct(done, total))}</td>
                    <td>{sum(t.rows, (p) => p.entries)}</td>
                    <td>{sum(t.rows, (p) => p.not_held)}</td>
                    <td>{n2(sum(t.rows, (p) => periodLh.get(`${p.teacher_id}|${p.class_id}`) ?? 0))}</td>
                  </tr>,
                  ...t.rows.map((p) => (
                    <tr key={`${p.teacher_id}-${p.class_id}`}>
                      <td className="pl-6">{classLabel(p)}</td>
                      <td>{n2(p.total_lh)}</td>
                      <td>{n2(p.done_lh)}</td>
                      <td>{n2(Math.max(0, p.total_lh - p.done_lh))}</td>
                      <td>{bar(pct(p.done_lh, p.total_lh))}</td>
                      <td>{p.entries}</td>
                      <td>{p.not_held}</td>
                      <td>{n2(periodLh.get(`${p.teacher_id}|${p.class_id}`) ?? 0)}</td>
                    </tr>
                  )),
                ];
              })}
              <tr className="font-extrabold">
                <td>जम्मा · Total ({summary.length} शिक्षक)</td>
                <td>{n2(sum(shownProgress, (p) => p.total_lh))}</td>
                <td>{n2(sum(shownProgress, (p) => p.done_lh))}</td>
                <td>{n2(Math.max(0, sum(shownProgress, (p) => p.total_lh) - sum(shownProgress, (p) => p.done_lh)))}</td>
                <td>{bar(pct(sum(shownProgress, (p) => p.done_lh), sum(shownProgress, (p) => p.total_lh)))}</td>
                <td>{sum(shownProgress, (p) => p.entries)}</td>
                <td>{sum(shownProgress, (p) => p.not_held)}</td>
                <td>{n2(sum(shownProgress, (p) => periodLh.get(`${p.teacher_id}|${p.class_id}`) ?? 0))}</td>
              </tr>
            </tbody>
          </table>
        )}
        {!loading && !progErr && !summary.length && (
          <p className="mb-4 text-sm text-muted-foreground">सारांशका लागि कुनै कक्षा/विषय भेटिएन।</p>
        )}

        {details && group === "teacher" &&
          byTeacher.map((t) => (
            <div key={t.id} className="mb-6 break-inside-avoid-page">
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
                        ({rs.filter(held).length} पिरियड · {n2(lhOf(rs))} LH)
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

        {details && group === "date" && !!byDate.length && (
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

        {details && !loading && !err && !shown.length && (
          <p className="text-sm text-muted-foreground">यस अवधिमा कुनै डायरी प्रविष्टि भेटिएन। (No diary entries found.)</p>
        )}
      </section>
    </>
  );
}
