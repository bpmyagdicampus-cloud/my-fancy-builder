import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTeacher, studentsOf, updateData, uid } from "@/lib/store";
import { looksLikeSameEvent } from "@/lib/events";
import { todayBs, fmtBs, inRange, normBs } from "@/lib/bs";
import { pct, totalLhDone } from "@/lib/progress";
import { ACT_CATS } from "@/lib/constants";
import { Dt } from "@/components/app/ui";
import { LeaveNotices } from "@/components/app/LeaveNotices";
import { useCloud, isStaff } from "@/lib/cloud";
import { RepHome } from "@/components/home/RepHome";
import * as C from "@/lib/campus";
import * as D from "@/lib/dm";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Shikshak Diary — शिक्षक डायरी" },
      { name: "description", content: "Daily teaching diary, lesson plans, student attendance, assessments and printable monthly reports for teachers in Nepal." },
      { property: "og:title", content: "Shikshak Diary — शिक्षक डायरी" },
      { property: "og:description", content: "Daily teaching diary, lesson plans, attendance, assessments and monthly reports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

/** Current Bikram Sambat year (approximate: AD + 57). */
const bsYearNow = () => new Date().getFullYear() + 57;
/** A calendar row is usable only when its dates carry a plausible BS year (a saved AD year such as 2026 is rejected). */
const sanePeriod = (e: { from: string; to?: string }) => {
  const okYear = (d: string) => {
    const y = parseInt(normBs(d).slice(0, 4), 10);
    return !!y && Math.abs(y - bsYearNow()) <= 5;
  };
  return okYear(e.from) && (!e.to || okYear(e.to)) && normBs(e.to || e.from) >= normBs(e.from);
};
/** True only on the day(s) the event itself runs. */
const onDay = (e: { from: string; to?: string }, day: string) =>
  sanePeriod(e) && normBs(day) >= normBs(e.from) && normBs(day) <= normBs(e.to || e.from);

function HomeStaff() {
  const { profile, data } = useTeacher();
  const cl = useCloud();
  const lk = C.useLookup();
  const [actSum, setActSum] = useState<D.ActionSummary | null>(null);
  const [campusEvents, setCampusEvents] = useState<D.CampusAnnualEvent[]>([]);
  const [calTypes, setCalTypes] = useState<D.CampusCalType[]>([]);
  const [calFilter, setCalFilter] = useState("");
  const [showAllYear, setShowAllYear] = useState(false);
  const [calPage, setCalPage] = useState(0);
  const CAL_PAGE = 9;
  const today = todayBs();
  // Publish this teacher's course completion for the class representatives (see docs/phase6/51).
  const progressSig = data.classes
    .filter((c) => !c.closed)
    .map((c) => `${c.name}|${c.subject}|${c.code}|${c.totalLh}|${totalLhDone(data.diary, c.id)}|${data.diary.filter((e) => e.classId === c.id).length}`)
    .join(";");
  useEffect(() => {
    if (!profile || !progressSig) return;
    const rows = data.classes
      .filter((c) => !c.closed)
      .map((c) => {
        const done = totalLhDone(data.diary, c.id);
        const total = Number(c.totalLh) || 0;
        return {
          class_name: c.name,
          subject: c.subject || "",
          code: c.code || "",
          total_lh: total,
          taught_lh: done,
          pct: pct(done, total),
          classes_taken: data.diary.filter((e) => e.classId === c.id).length,
        };
      });
    void D.publishCourseProgress(rows, profile.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progressSig, profile?.name]);
  const [spOpen, setSpOpen] = useState(false);
  const [spTitle, setSpTitle] = useState("");
  /** Saves today's special event on this device's calendar (data.cal), so the calendar shows it too. */
  const saveSpecial = () => {
    const t = spTitle.trim();
    if (!t) return;
    updateData((d) => { d.cal.push({ id: uid(), type: "Event", title: t, from: today, to: today }); });
    void D.addSpecialEvent(t, today).then((r) => {
      if (!r.ok) alert(`Saved on this device, but not shared with students: ${r.error}`);
    });
    setSpTitle("");
    setSpOpen(false);
  };

  const admin = cl.roles.includes("admin");
  const headDepts = lk.heads.filter((h) => h.user_id === cl.userId).map((h) => h.department_id);

  useEffect(() => {
    void Promise.all([D.loadCampusAnnualEvents(), D.loadCalTypes()]).then(([evList, tList]) => {
      setCampusEvents(evList);
      setCalTypes(tList);
    });
  }, []);

  useEffect(() => {
    if (cl.status !== "ready" || !cl.userId) {
      setActSum(null);
      return;
    }
    void D.loadActionSummary(cl.userId, admin, headDepts).then(setActSum);
  }, [cl.status, cl.userId, admin, headDepts.join(",")]);

  if (!profile) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="panel py-10">
          <img src="/icon-192.png" alt="शिक्षक डायरी" className="mx-auto mb-3 h-16 w-16 rounded-2xl shadow-sm" />
          <h1 className="font-display text-4xl text-primary sm:text-5xl">Shikshak Diary</h1>
          <p className="mt-1 text-sm font-semibold tracking-wide text-muted-foreground">
            Teacher's Diary · Academic Management System
          </p>
          <p className="mx-auto mt-3 max-w-md text-xs text-muted-foreground sm:text-sm">
            दैनिक शिक्षण अभिलेख, पाठ योजना, विद्यार्थी हाजिरी, मूल्याङ्कन र मासिक प्रतिवेदन व्यवस्थापन प्रणाली।
          </p>
          <Link to="/profiles" className="btn mt-6">
            सुरु गर्नुहोस् — शिक्षक प्रोफाइल छान्नुहोस् →
          </Link>
          <p className="mt-6 text-xs text-muted-foreground">
            © 2026 Shikshak Diary. Developed by Bishnu Acharya. All rights reserved.
          </p>
        </div>
      </main>
    );
  }

  // Combine Admin's Campus Annual Calendar events + local events with strict deduplication
  const allRawEvents = [
    ...campusEvents.map((e) => ({
      id: e.id,
      title: e.title.trim(),
      type: e.event_type,
      from: e.from_date,
      to: e.to_date || "",
      desc: e.description,
      isCloud: true,
    })),
    ...data.cal.map((c) => ({
      id: c.id,
      title: c.title.trim(),
      type: c.type,
      from: c.from,
      to: c.to || "",
      desc: "",
      isCloud: false,
    })),
  ];

  const mergedAnnualEventsMap = new Map<string, typeof allRawEvents[0]>();
  for (const e of allRawEvents) {
    if (!e.title || !e.from) continue;
    const key = `${e.title.toLowerCase()}|${e.from}|${e.to || ""}`;
    if (!mergedAnnualEventsMap.has(key)) {
      mergedAnnualEventsMap.set(key, e);
    }
  }
  const mergedAnnualEvents = Array.from(mergedAnnualEventsMap.values()).sort((a, b) =>
    (sanePeriod(a) ? 0 : 1) - (sanePeriod(b) ? 0 : 1) || normBs(a.from).localeCompare(normBs(b.from))
  );

  const upcomingAnnualEvents = mergedAnnualEvents.filter((e) => normBs(e.to || e.from) >= normBs(today));
  const targetAnnualEvents =
    showAllYear || upcomingAnnualEvents.length === 0 ? mergedAnnualEvents : upcomingAnnualEvents;
  const filteredAnnualEvents = calFilter
    ? targetAnnualEvents.filter((e) => e.type === calFilter)
    : targetAnnualEvents;

  // Exact unique events active for today:
  const todayEvMap = new Map<string, typeof mergedAnnualEvents[0]>();
  for (const e of mergedAnnualEvents) {
    if (onDay(e, today)) {
      const k = e.title.toLowerCase();
      if (!todayEvMap.has(k)) {
        todayEvMap.set(k, e);
      }
    }
  }
  const todayEv = Array.from(todayEvMap.values());

  const upcomingReminders = [
    ...data.reminders
      .filter((r) => r.date >= today && r.status !== "Done")
      .map((r) => ({ d: r.date, t: `${r.time ? r.time + " · " : ""}${r.title}`, k: "Reminder" })),
    ...data.plans
      .filter((p) => p.date >= today && p.status !== "Done")
      .map((p) => ({ d: p.date, t: `${p.type}: ${p.title}`, k: "Plan" })),
  ]
    .sort((a, b) => a.d.localeCompare(b.d))
    .slice(0, 8);

  const actCounts = ACT_CATS.map((c) => [c, data.acts.filter((a) => a.category === c).length] as const).filter(
    ([, n]) => n > 0
  );

  const hasAlerts =
    !!actSum &&
    (actSum.submittedPlans > 0 ||
      actSum.pendingBudgetLines > 0 ||
      actSum.pendingRevisions > 0 ||
      actSum.myAssignedActivities > 0 ||
      actSum.pendingSqcReports > 0);

  // KPI metrics
  const openClasses = data.classes.filter((c) => !c.closed);
  const totalStudentsCount = openClasses.reduce((sum, c) => sum + studentsOf(c).length, 0);
  const totalPlannedLh = openClasses.reduce((sum, c) => sum + (Number(c.totalLh) || 0), 0);
  const totalDoneLh = openClasses.reduce((sum, c) => sum + totalLhDone(data.diary, c.id), 0);
  const overallCoursePct = pct(totalDoneLh, totalPlannedLh);
  const todayDiaryEntries = data.diary.filter((d) => d.date === today);
  const todayLhCount = todayDiaryEntries.reduce((sum, d) => sum + (Number(d.lh) || 0), 0);

  return (
    <main className="mx-auto max-w-6xl px-3 py-4 sm:px-4 sm:py-6">
      {/* Hero Banner: Large Campus Name + Campus Address underneath */}
      <section className="panel mb-5 bg-gradient-to-br from-secondary to-card">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-primary sm:text-3xl">
              {profile.campus || "MYAGDI MULTIPLE CAMPUS"}
            </h1>
            {profile.address && (
              <div className="text-xs font-medium text-muted-foreground sm:text-sm">
                📍 {profile.address}
              </div>
            )}

            <div className="mt-2 border-t border-border/60 pt-2">
              <div className="text-lg font-bold text-foreground sm:text-xl">{profile.name}</div>
              <div className="text-xs text-muted-foreground sm:text-sm">
                {profile.designation}
                {profile.dept && ` · ${profile.dept}`}
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs sm:text-sm">
              <span>
                Today: <b>{fmtBs(today)}</b>
              </span>
              {todayEv.map((e) => {
                const isHol = /holiday|बिदा|vacation/i.test(e.type);
                return (
                  <span
                    key={e.id}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold text-white shadow-sm ${
                      isHol ? "bg-red-600" : "bg-blue-600"
                    }`}
                  >
                    {isHol ? `${e.title} (${e.type})` : `आजको विशेष कार्यक्रम: ${e.title}`}
                  </span>
                );
              })}
              {!todayEv.some((e) => !/holiday|बिदा|vacation/i.test(e.type)) && !spOpen && (
                <button
                  type="button"
                  title="आजको विशेष कार्यक्रम थप्न थिच्नुहोस्"
                  className="rounded-full bg-slate-500 px-2.5 py-0.5 text-xs font-bold text-white shadow-sm hover:bg-slate-600"
                  onClick={() => setSpOpen(true)}
                >
                  आजको विशेष कार्यक्रम: छैन
                </button>
              )}
              {spOpen && (
                <div className="flex w-full flex-wrap items-center gap-1.5">
                  <input
                    className="field !w-64 !py-1 text-sm"
                    placeholder="आजको विशेष कार्यक्रमको नाम"
                    value={spTitle}
                    autoFocus
                    onChange={(e) => setSpTitle(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") saveSpecial(); }}
                  />
                  <button type="button" className="btn !py-1 text-xs" disabled={!spTitle.trim()} onClick={saveSpecial}>Save</button>
                  <button type="button" className="btn-soft !py-1 text-xs" onClick={() => { setSpOpen(false); setSpTitle(""); }}>Cancel</button>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link to="/diary" className="btn">
              + Today's diary
            </Link>
            <Link to="/records" search={{ tab: "notes", add: "1" }} className="btn-soft">
              + Today's note
            </Link>
            <Link to="/reports" className="btn-soft">
              Monthly report
            </Link>
            <Link to="/department" className="btn-soft">
              Department
            </Link>
            <Link to="/sqc" className="btn-soft">
              SQC
            </Link>
          </div>
        </div>
      </section>

      {/* 4 Uniform, Balanced KPI Cards (2x2 on mobile, 4 equal columns on desktop) */}
      <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link to="/setup" className="kpi-card flex min-w-0 flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-muted-foreground">सक्रिय कक्षा र विषय · Classes</div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-extrabold text-primary">{openClasses.length}</span>
              <span className="chip">{totalStudentsCount} विद्यार्थी</span>
            </div>
          </div>
          <div className="mt-2 text-xs text-muted-foreground">कुल दर्ता भएका सक्रिय विषयहरू</div>
        </Link>

        {/* Course Progress Card with Per-Class Mini Bar Charts fitting inside the same card size */}
        <Link to="/reports" className="kpi-card flex min-w-0 flex-col justify-between">
          <div className="flex items-baseline justify-between gap-1">
            <span className="truncate text-xs font-semibold text-muted-foreground">कुल कोर्स प्रगति</span>
            <span className="shrink-0 text-sm font-extrabold text-primary">
              {overallCoursePct}% <span className="text-[11px] font-normal text-muted-foreground">({totalDoneLh}/{totalPlannedLh})</span>
            </span>
          </div>
          <div className="mt-1.5 max-h-24 space-y-1 overflow-y-auto pr-0.5">
            {openClasses.map((c) => {
              const done = totalLhDone(data.diary, c.id);
              const p = pct(done, c.totalLh);
              return (
                <div key={c.id} className="flex items-center gap-1.5 text-[11px]">
                  <span className="w-20 shrink-0 truncate font-medium text-foreground" title={`${c.name} · ${c.subject}`}>
                    {c.name}
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(p, done > 0 ? 5 : 0)}%` }}
                    />
                  </div>
                  <span className="w-7 shrink-0 text-right font-bold text-primary">{p}%</span>
                </div>
              );
            })}
            {!openClasses.length && <div className="text-xs text-muted-foreground">कुनै कक्षा छैन</div>}
          </div>
        </Link>

        <Link to="/diary" className="kpi-card flex min-w-0 flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-muted-foreground">आजको अध्यापन · Today's Diary</div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-extrabold text-foreground">{todayDiaryEntries.length}</span>
              <span className="chip">{todayLhCount} LH आज</span>
            </div>
          </div>
          <div className="mt-2 text-xs text-muted-foreground">
            कुल डायरी रेकर्ड: <b>{data.diary.length}</b>
          </div>
        </Link>

        <div className="kpi-card flex min-w-0 flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-muted-foreground">आगामी कार्यक्रम र कार्य · Upcoming</div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-extrabold text-primary">{upcomingAnnualEvents.length}</span>
              <span className="chip">{upcomingReminders.length} रिमाइन्डर</span>
            </div>
          </div>
          <div className="mt-2 text-xs text-muted-foreground">क्याम्पस वार्षिक पात्रो र कार्यसूची</div>
        </div>
      </section>

      {hasAlerts && actSum && (
        <section className="panel mb-5 border-primary/40">
          <h2 className="mb-2 text-base font-bold">Action Notifications</h2>
          <div className="flex flex-wrap gap-2 text-xs">
            {admin && actSum.submittedPlans > 0 && (
              <Link to="/department" className="chip-on">
                स्वीकृतिको लागि पेस भएका वार्षिक योजना: {actSum.submittedPlans}
              </Link>
            )}
            {admin && actSum.pendingBudgetLines > 0 && (
              <Link to="/department" className="chip-on">
                स्वीकृतिको लागि पेस भएका बजेट शीर्षक: {actSum.pendingBudgetLines}
              </Link>
            )}
            {admin && actSum.pendingRevisions > 0 && (
              <Link to="/department" className="chip-on">
                बजेट संशोधन अनुरोध (Pending revisions): {actSum.pendingRevisions}
              </Link>
            )}
            {actSum.pendingSqcReports > 0 && (
              <Link
                to="/sqc"
                search={{ pending: "1" }}
                className="sqc-request-alert rounded-full bg-accent px-3 py-1 font-extrabold text-accent-foreground ring-2 ring-primary/30"
              >
                ⚠ SQC रिपोर्ट सम्बोधन हुन बाँकी: {actSum.pendingSqcReports}
              </Link>
            )}
            {!admin && headDepts.length > 0 && actSum.submittedPlans > 0 && (
              <Link to="/department" className="chip">
                Draft annual plans: {actSum.submittedPlans}
              </Link>
            )}
            {actSum.myAssignedActivities > 0 && (
              <Link to="/department" className="chip-on">
                My assigned department activities: {actSum.myAssignedActivities}
              </Link>
            )}
          </div>
        </section>
      )}

      <LeaveNotices
        userId={cl.userId}
        today={today}
        departments={lk.departments}
        managedDeptIds={admin ? null : headDepts}
      />

      {/* Campus Annual Calendar — 2 per row on mobile, 3 on tablet/desktop */}
      <section className="panel mb-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
          <div>
            <h2 className="text-base font-bold sm:text-lg">Campus Annual Calendar</h2>
            <p className="text-xs text-muted-foreground">
              क्याम्पस प्रशासनद्वारा निर्धारित वार्षिक शैक्षिक कार्यक्रम, परीक्षा र बिदाहरू
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {mergedAnnualEvents.length > 0 && (
              <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
                <button
                  type="button"
                  className={`rounded px-2.5 py-1 text-xs transition-colors ${
                    !showAllYear && upcomingAnnualEvents.length > 0
                      ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setShowAllYear(false)}
                >
                  आगामी ({upcomingAnnualEvents.length})
                </button>
                <button
                  type="button"
                  className={`rounded px-2.5 py-1 text-xs transition-colors ${
                    showAllYear || upcomingAnnualEvents.length === 0
                      ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setShowAllYear(true)}
                >
                  वर्षभरिका सबै ({mergedAnnualEvents.length})
                </button>
              </div>
            )}

            {calTypes.length > 0 && (
              <select
                className="field !h-8 !w-auto !py-0 !text-xs"
                value={calFilter}
                onChange={(e) => setCalFilter(e.target.value)}
              >
                <option value="">All types · सबै प्रकार ({targetAnnualEvents.length})</option>
                {calTypes.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            {admin && (
              <Link to="/setup" className="btn-soft !px-2.5 !py-1 text-xs">
                Manage in Setup →
              </Link>
            )}
          </div>
        </div>

        {(() => {
          const calPages = Math.max(1, Math.ceil(filteredAnnualEvents.length / CAL_PAGE));
          const page = Math.min(calPage, calPages - 1);
          return (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <div className="grid min-w-0 flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3">
          {filteredAnnualEvents.slice(page * CAL_PAGE, page * CAL_PAGE + CAL_PAGE).map((ev) => {
            const isToday = onDay(ev, today);
            const isHol = /holiday|बिदा|vacation/i.test(ev.type);
            return (
              <div
                key={ev.id}
                className={`min-w-0 rounded-lg border p-2.5 text-xs ${
                  isToday
                    ? "border-primary bg-primary/10 shadow-sm"
                    : isHol
                    ? "border-destructive/30 bg-destructive/5"
                    : "border-border bg-card"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`truncate rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      isHol
                        ? "bg-destructive text-destructive-foreground"
                        : "bg-secondary text-secondary-foreground"
                    }`}
                  >
                    {ev.type}
                  </span>
                  {isToday && <span className="shrink-0 font-bold text-primary">आज</span>}
                  {!sanePeriod(ev) && <span className="shrink-0 font-bold text-amber-700">मिति मिलाउनुहोस् (Fix date)</span>}
                </div>
                <div className="mt-1.5 truncate font-bold text-sm text-foreground" title={ev.title}>
                  {ev.title}
                </div>
                <div className="mt-0.5 truncate font-medium text-muted-foreground">
                  📅 {fmtBs(ev.from)}
                  {ev.to && ev.to !== ev.from && ` → ${fmtBs(ev.to)}`}
                </div>
              </div>
            );
          })}
        </div>
        {calPages > 1 && (
          <div className="flex flex-row items-center justify-between gap-2 sm:flex-col sm:justify-center">
            <button type="button" className="btn-soft !px-3 !py-1.5 text-xs" disabled={page === 0} onClick={() => setCalPage(page - 1)}>
              ▲ पछिल्लो · Prev
            </button>
            <span className="text-xs text-muted-foreground">{page + 1} / {calPages}</span>
            <button type="button" className="btn-soft !px-3 !py-1.5 text-xs" disabled={page >= calPages - 1} onClick={() => setCalPage(page + 1)}>
              ▼ अर्को · Next
            </button>
          </div>
        )}
        </div>
          );
        })()}

        {!filteredAnnualEvents.length && (
          <div className="py-4 text-center text-xs text-muted-foreground">
            {mergedAnnualEvents.length > 0 && !showAllYear ? (
              <p>
                आगामी मितिमा कुनै नयाँ कार्यक्रम छैन।{" "}
                <button
                  type="button"
                  className="ml-1 font-semibold text-primary underline"
                  onClick={() => setShowAllYear(true)}
                >
                  View all events ({mergedAnnualEvents.length})
                </button>
              </p>
            ) : (
              <p>क्याम्पस वार्षिक क्यालेन्डरमा हाल कुनै कार्यक्रम भेटिएन।</p>
            )}
          </div>
        )}
      </section>

      {/* My Classes — 2 columns on mobile, 3 on desktop */}
      <h2 className="mb-2 text-lg font-bold">My classes — course completion</h2>
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {openClasses.map((c) => {
          const done = totalLhDone(data.diary, c.id);
          const p = pct(done, c.totalLh);
          const n = data.diary.filter((e) => e.classId === c.id).length;
          return (
            <Link
              to="/plans"
              key={c.id}
              className="panel block min-w-0 transition hover:border-primary"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-foreground">{c.name}</div>
                  <div className="truncate text-xs text-muted-foreground sm:text-sm">
                    {c.subject} {c.code}
                  </div>
                </div>
                <span className="chip shrink-0 font-bold text-primary">{p}%</span>
              </div>
              <div className="my-2 h-2 overflow-hidden rounded bg-muted">
                <div className="h-full bg-primary" style={{ width: `${p}%` }} />
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {done} / {c.totalLh} LH · {p}% · {n} classes taken
              </div>
            </Link>
          );
        })}
        {!openClasses.length && (
          <p className="col-span-full text-sm text-muted-foreground">
            No classes yet — add your classes in <Link to="/setup" className="underline">Setup</Link>.
          </p>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="panel">
          <h2 className="mb-2 font-bold">Upcoming reminders & plans</h2>
          <ul className="divide-y divide-border text-sm">
            {upcomingReminders.map((u, i) => (
              <li key={i} className="flex justify-between gap-2 py-1.5">
                <span className="min-w-0 truncate">{u.t}</span>
                <span className="shrink-0 whitespace-nowrap text-xs text-muted-foreground">
                  <Dt d={u.d} />
                </span>
              </li>
            ))}
            {!upcomingReminders.length && (
              <li className="text-muted-foreground">Nothing pending.</li>
            )}
          </ul>
        </section>

        <section className="panel">
          <h2 className="mb-2 font-bold">Research & other activities recorded</h2>
          <div className="flex flex-wrap gap-1.5">
            {actCounts.map(([c, n]) => (
              <span key={c} className="chip">
                {c}: <b>{n}</b>
              </span>
            ))}
            {!actCounts.length && (
              <span className="text-sm text-muted-foreground">
                None yet — add in <Link to="/records" className="underline">Records</Link>.
              </span>
            )}
          </div>
        </section>
      </div>

      <footer className="no-print mt-10 border-t border-border pt-4 text-center text-xs font-medium text-muted-foreground">
        © 2026 Shikshak Diary. Developed by Bishnu Acharya. All rights reserved.
      </footer>
    </main>
  );
}

/** Class representatives (non-staff accounts) get the representative Home; teachers and admins get the full Home. */
function Home() {
  const c = useCloud();
  if (c.status === "ready" && c.roles.length > 0 && !isStaff(c.roles)) return <RepHome />;
  return <HomeStaff />;
}
