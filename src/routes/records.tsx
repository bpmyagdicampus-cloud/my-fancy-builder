import { RowActions } from "@/components/app/RowActions";
import { confirmEditedSave, useEditScroll } from "@/components/app/editing";
import { EntryDetails, DetailFields } from "@/components/app/EntryDetails";
import { PeerObservationSection } from "@/components/records/PeerObservationSection";
import { InternalEvaluation } from "@/components/records/InternalEvaluation";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Page, Tabs, Collection, ClassSelect, BsDate, Dt, NeedProfile } from "@/components/app/ui";
import { updateData, uid, useTeacher, studentsOf, type Assess } from "@/lib/store";
import { todayBs, daysBetween } from "@/lib/bs";
import { ACT_CATS, ASSESS_KINDS, LEAVE_TYPES, NOTE_CATS, RUBRIC } from "@/lib/constants";

export const Route = createFileRoute("/records")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: typeof search.tab === "string" ? search.tab : undefined,
    add: search.add === "1" || search.add === 1 ? ("1" as const) : undefined,
  }),
  head: () => ({ meta: [
    { title: "Records — Shikshak Diary" },
    { name: "description", content: "Student assessments and exams with comments, research and other activities, reminders." },
    { property: "og:title", content: "Records — Shikshak Diary" },
    { property: "og:description", content: "Student assessments, exams, activities and reminders." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Records,
});

function Records() {
  const { profile } = useTeacher();
  const search = Route.useSearch();
  const [tab, setTab] = useState<"assess" | "eval" | "acts" | "peer" | "rem" | "leave" | "notes">((search.tab as any) === "notes" ? "notes" : "assess");
  if (!profile) return <NeedProfile />;
  return (
    <Page title="Records">
      <Tabs value={tab} onChange={setTab} items={[["assess", "Student assessment & exams"], ["eval", "Internal evaluation"], ["acts", "Research & other activities"], ["peer", "Peer observation"], ["notes", "Today's notes"], ["rem", "Reminders"], ["leave", "Leave"]]} />
      {tab === "assess" && <Assessments />}
      {tab === "eval" && <InternalEvaluation />}
      {tab === "peer" && <PeerObservationSection />}
      {tab === "notes" && <Collection openNew={search.add === "1"} k="notes" title="Today's notes · special events, emergencies and reminders (shown on Home and in Reports)"
        fields={[{ k: "date", l: "Date", t: "date" }, { k: "category", l: "Category", t: "sel", opts: NOTE_CATS }, { k: "title", l: "Title", wide: true }, { k: "details", l: "Details", t: "ar" }]}
        summary={(n) => <><b>{n.category}</b> — {n.title}<div className="text-xs text-muted-foreground"><Dt d={n.date} /></div></>} />}
      {tab === "acts" && <Collection k="acts" title="Activities beyond teaching"
        fields={[{ k: "date", l: "Date", t: "date" }, { k: "category", l: "Category", t: "sel", opts: ACT_CATS }, { k: "title", l: "Title", wide: true }, { k: "details", l: "Details / outcome", t: "area" }]}
        summary={(a) => <><b>{a.category}</b> — {a.title}<div className="text-xs text-muted-foreground"><Dt d={a.date} /></div></>} />}
      {tab === "leave" && <Collection k="leaves" title="Teacher's leave record (not shown in academic calendar; counted in monthly report)" defaults={{ to: "" }}
        fields={[{ k: "kind", l: "Leave type", t: "sel", opts: LEAVE_TYPES }, { k: "from", l: "From", t: "date" }, { k: "to", l: "To (leave blank for one day)", t: "date" }, { k: "reason", l: "Reason / remark", t: "area" }]}
        summary={(l) => <><b>{l.kind}</b> — <Dt d={l.from} />{l.to && l.to !== l.from && <> → <Dt d={l.to} /></>}<div className="text-xs text-muted-foreground">{daysBetween(l.from, l.to)} day(s){l.reason && ` · ${l.reason}`}</div></>} />}
      {tab === "rem" && <Collection k="reminders" title="Reminders & future tasks" sort={(a, b) => a.date.localeCompare(b.date)}
        fields={[{ k: "date", l: "Date", t: "date" }, { k: "time", l: "Time", t: "time" }, { k: "title", l: "Task", wide: true }, { k: "note", l: "Note", t: "area" }, { k: "status", l: "Status", t: "sel", opts: ["Pending", "Done"] }]}
        summary={(r) => <><b><Dt d={r.date} /> {r.time}</b> — {r.title} <span className={r.status === "Done" ? "chip" : "chip-on"}>{r.status}</span></>} />}
    </Page>
  );
}

function Assessments() {
  const { data } = useTeacher();
  const [cls, setCls] = useState("");
  const [ed, setEd] = useState<Assess | null>(null);
  const editRef = useEditScroll(ed?.id);
  const [viewed, setViewed] = useState<Assess | null>(null);
  const c = data.classes.find((x) => x.id === (ed?.classId || cls));
  const stu = studentsOf(c);
  const isRubric = ed?.kind === "Unit assessment (rubric)";
  const setMark = (s: string, k: "m" | "c", v: string) => setEd((e) => e && { ...e, marks: { ...e.marks, [s]: { ...(e.marks[s] ?? { m: "", c: "" }), [k]: v } } });
  const save = () => {
    if (!ed?.classId) return alert("Select a class");
    if (!confirmEditedSave(ed.id)) return;
    updateData((d) => { const i = d.assess.findIndex((x) => x.id === ed.id); if (i >= 0) d.assess[i] = ed; else d.assess.push({ ...ed, id: uid() }); });
    setEd(null);
  };
  const list = data.assess.filter((a) => !cls || a.classId === cls).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <section className="panel">
      <EntryDetails title={viewed?.title || "मूल्याङ्कन"} open={!!viewed} onClose={() => setViewed(null)} onEdit={() => { if (viewed) setEd(structuredClone(viewed)); setViewed(null); }}>
        {viewed && <><DetailFields items={[["Type", viewed.kind], ["Date", <Dt d={viewed.date} />], ["Class", data.classes.find((x) => x.id === viewed.classId)?.name], ["Full marks", viewed.max]]} />
          <table className="rtable mt-3"><thead><tr><th>Student</th><th>Marks</th><th>Comment</th></tr></thead><tbody>{Object.entries(viewed.marks).map(([name, mark]) => <tr key={name}><td>{name}</td><td>{mark.m}</td><td>{mark.c}</td></tr>)}</tbody></table></>}
      </EntryDetails>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="w-72"><ClassSelect all value={cls} onChange={setCls} /></div>
        <div className="flex-1" />
        {!ed && <button className="btn" onClick={() => setEd({ id: "", classId: cls, date: todayBs(), kind: (ASSESS_KINDS[0] ?? ""), title: "", max: 10, marks: {} })}>+ New assessment</button>}
      </div>
      {ed && (
        <div ref={editRef} className="scroll-mt-24 mb-4 space-y-3 rounded-lg border border-primary/30 bg-secondary/40 p-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div><label className="lbl">Class</label><ClassSelect active value={ed.classId} onChange={(v) => setEd({ ...ed, classId: v })} /></div>
            <div><label className="lbl">Date</label><BsDate value={ed.date} onChange={(v) => setEd({ ...ed, date: v })} /></div>
            <div><label className="lbl">Type</label><select className="field" value={ed.kind} onChange={(e) => setEd({ ...ed, kind: e.target.value, max: e.target.value === "Unit assessment (rubric)" ? 100 : ed.max })}>{ASSESS_KINDS.map((k) => <option key={k}>{k}</option>)}</select></div>
            <div className="sm:col-span-2"><label className="lbl">Title / topic</label><input className="field" value={ed.title} onChange={(e) => setEd({ ...ed, title: e.target.value })} /></div>
            <div><label className="lbl">Full marks</label><input type="number" className="field" value={ed.max} onChange={(e) => setEd({ ...ed, max: +e.target.value })} /></div>
          </div>
          {isRubric && <div className="text-xs text-muted-foreground">Rubric (100): {RUBRIC.map(([n, m]) => `${n} ${m}`).join(" · ")} — grades A Excellent, B Good, C Satisfactory, D Needs improvement.</div>}
          {stu.length ? (
            <table className="rtable text-sm">
              <thead><tr><th>#</th><th>Student</th><th className="w-24">Marks</th><th>Teacher's comment / feedback</th></tr></thead>
              <tbody>{stu.map((s, i) => (
                <tr key={s}><td>{i + 1}</td><td>{s}</td>
                  <td><input className="field py-1" value={ed.marks[s]?.m ?? ""} onChange={(e) => setMark(s, "m", e.target.value)} /></td>
                  <td><input className="field py-1" value={ed.marks[s]?.c ?? ""} onChange={(e) => setMark(s, "c", e.target.value)} /></td></tr>
              ))}</tbody>
            </table>
          ) : <p className="text-sm text-muted-foreground">Add student names to this class in Setup to record marks.</p>}
          <div className="flex gap-2">
            <button className="btn" onClick={save}>Save</button>
            <button className="btn-soft" onClick={() => setEd(null)}>Cancel</button>
            {ed.id && <button className="btn-danger ml-auto" onClick={() => { if (confirm("Do you want to permanently delete this?")) { updateData((d) => { d.assess = d.assess.filter((x) => x.id !== ed.id); }); setEd(null); } }}>Delete</button>}
          </div>
        </div>
      )}
      <ul className="divide-y divide-border">
        {list.map((a) => {
          const cc = data.classes.find((x) => x.id === a.classId);
          return <li key={a.id} className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-start gap-2 py-2 text-sm hover:bg-muted/50" onClick={() => setViewed(a)} tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setViewed(a); } }}><div className="min-w-0 break-words"><b>{a.kind}</b> — {a.title}<div className="text-xs text-muted-foreground"><Dt d={a.date} /> · {cc?.name} {cc?.subject} · FM {a.max} · {Object.values(a.marks).filter((m) => m.m !== "").length} marked</div></div><RowActions onView={() => setViewed(a)} onEdit={() => setEd(structuredClone(a))} onDelete={() => { if (confirm("Do you want to permanently delete this?")) updateData((d) => { d.assess = d.assess.filter((x) => x.id !== a.id); }); }} /></li>;
        })}
        {!list.length && <li className="py-2 text-sm text-muted-foreground">No assessments yet.</li>}
      </ul>
    </section>
  );
}
