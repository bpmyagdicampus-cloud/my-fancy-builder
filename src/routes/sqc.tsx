import { Link, createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Page, Tabs } from "@/components/app/ui";
import { ReportForm } from "@/components/sqc/ReportForm";
import { ReportList } from "@/components/sqc/ReportList";
import { SqcSetup, type StudentUser } from "@/components/sqc/SqcSetup";
import { ClassPeriodEditor } from "@/components/sqc/SubjectPeriodEditor";
import { Summary } from "@/components/sqc/Summary";
import { isStaff, useCloud } from "@/lib/cloud";
import { adminListUsers, type AdminUser, type Result } from "@/lib/admin.functions";
import {
  syncClasses,
  loadSubjects,
  loadActions,
  loadAllMembers,
  loadClasses,
  loadMemberships,
  loadPeriods,
  loadClassPeriods,
  loadReports,
  loadTeachers,
  type ClassTeaching,
  type Membership,
  type Teacher,
} from "@/lib/sqc-data";
import type { Action, Period, Report, SqcClass } from "@/lib/sqc";
import * as D from "@/lib/dm";

export const Route = createFileRoute("/sqc")({
  validateSearch: (search: Record<string, unknown>) => ({ pending: search.pending === "1" ? ("1" as const) : undefined }),
  head: () => ({
    meta: [
      { title: "SQC — Student Quality Control" },
      {
        name: "description",
        content: "Class representatives report teacher attendance and teaching-learning issues; administrators respond and track them.",
      },
      { property: "og:title", content: "SQC — Student Quality Control" },
      { property: "og:description", content: "Class reports, administrator responses, summaries and printable reports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Sqc,
});

type T = "new" | "list" | "summary" | "setup";
type Data = {
  classes: SqcClass[];
  periods: Period[];
  reports: Report[];
  actions: Action[];
  teachers: Teacher[];
  mine: Membership[];
  members: Membership[];
  students: StudentUser[];
  people: StudentUser[];
  teaching: ClassTeaching[];
};
const EMPTY: Data = {
  classes: [],
  periods: [],
  reports: [],
  actions: [],
  teachers: [],
  mine: [],
  members: [],
  students: [],
  people: [],
  teaching: [],
};

// Module-level cache for instant rendering when revisiting SQC
let cachedSqcData: Data | null = null;
let lastSyncTime = 0;

function Sqc() {
  const c = useCloud();
  const admin = c.roles.includes("admin");
  const staff = isStaff(c.roles);
  const [d, setD] = useState<Data>(() => cachedSqcData ?? EMPTY);
  const [state, setState] = useState<"loading" | "ok" | "error">(() => (cachedSqcData ? "ok" : "loading"));
  const [error, setError] = useState("");
  const search = Route.useSearch();
  const [tab, setTab] = useState<T>("list");
  const [autoTabSet, setAutoTabSet] = useState(false);
  const [pendingOnly, setPendingOnly] = useState(search.pending === "1");
  const [editing, setEditing] = useState<Report | null>(null);
  const [setupLoaded, setSetupLoaded] = useState(false);

  const isRep = d.mine.some((m) => m.is_rep);
  const formClasses = admin
    ? d.classes
    : d.classes.filter((x) => d.mine.some((m) => m.class_id === x.id && m.is_rep));

  const load = useCallback(async () => {
    if (!c.userId) return;

    // 1. Fetch all primary SQC tables in a SINGLE parallel roundtrip (without blocking on syncClasses first!)
    const [cl, pe, re, ac, me, tRes, sjRes, spRes] = await Promise.all([
      loadClasses(),
      loadPeriods(),
      loadReports(),
      loadActions(),
      loadMemberships(c.userId),
      loadTeachers(),
      loadSubjects(),
      loadClassPeriods(),
    ]);

    const bad = [cl, pe, re, ac, me].find((x) => !x.ok);
    if (bad && !bad.ok) {
      setError(bad.error);
      setState("error");
      return;
    }

    const nextData: Data = {
      classes: cl.ok ? cl.data : [],
      periods: pe.ok ? [...pe.data, ...(spRes.ok ? spRes.data : [])] : [],
      reports: re.ok ? re.data : [],
      actions: ac.ok ? ac.data : [],
      mine: me.ok ? me.data : [],
      teachers: tRes.ok ? tRes.data : [],
      teaching: sjRes.ok ? sjRes.data : [],
      members: cachedSqcData?.members ?? [],
      students: cachedSqcData?.students ?? [],
      people: cachedSqcData?.people ?? [],
    };

    cachedSqcData = nextData;
    setD(nextData);
    setError("");
    setState("ok");

    // 2. Run syncClasses in background at most once every 2 minutes so it never slows down opening SQC
    const now = Date.now();
    if (now - lastSyncTime > 120_000) {
      lastSyncTime = now;
      void syncClasses().then(async (syncRes) => {
        if (syncRes.ok && syncRes.data > 0) {
          const freshCl = await loadClasses();
          if (freshCl.ok) {
            setD((prev) => {
              const updated = { ...prev, classes: freshCl.data };
              cachedSqcData = updated;
              return updated;
            });
          }
        }
      });
    }
  }, [c.userId]);

  // 3. Lazy-load heavy admin Setup data (all memberships + auth user list) only when Admin opens the Setup tab
  useEffect(() => {
    if (!admin || tab !== "setup" || setupLoaded) return;
    setSetupLoaded(true);
    void Promise.all([
      loadAllMembers(),
      (adminListUsers as any)({ data: {} }).catch(() => ({ ok: false })) as Promise<Result<{ users: AdminUser[] }>>,
    ]).then(([mRes, uRes]) => {
      setD((prev) => {
        const updated = {
          ...prev,
          members: mRes.ok ? mRes.data : prev.members,
          people: uRes && uRes.ok ? uRes.users.map((x) => ({ id: x.id, name: x.name, login: x.login })) : prev.people,
          students:
            uRes && uRes.ok
              ? uRes.users
                  .filter((x) => x.roles.includes("student"))
                  .map((x) => ({ id: x.id, name: x.name, login: x.login }))
              : prev.students,
        };
        cachedSqcData = updated;
        return updated;
      });
    });
  }, [admin, tab, setupLoaded]);

  useEffect(() => {
    if (c.status === "ready") void load();
  }, [c.status, load]);

  useEffect(() => {
    setTab(admin ? "list" : isRep ? "new" : "list");
  }, [admin, isRep]);

  if (c.status !== "ready") return null;
  const tabs: [T, string][] = [];
  if (admin || isRep) tabs.push(["new", "New record"]);
  tabs.push(["list", "Reports"], ["summary", "Summary"]);
  if (admin) tabs.push(["setup", "Setup"]);
  // Staff and class representatives land on "New record" first; the Reports list stays one tap away.
  useEffect(() => {
    if (!autoTabSet && (admin || isRep) && search.pending !== "1") {
      setTab("new");
      setAutoTabSet(true);
    }
  }, [admin, isRep, autoTabSet, search.pending]);


  return (
    <Page
      title="SQC"
      sub="Student Quality Control — class reports on teaching and learning, with administrator response and follow-up."
    >
      {state === "loading" && <p className="text-sm text-muted-foreground">Loading…</p>}
      {state === "error" && (
        <p className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>
      )}
      {state === "ok" && (
        <>
          {!admin && !staff && !isRep && (
            <p className="panel text-sm">
              You are not a class representative, so you cannot submit or view SQC reports. Please contact the administrator.
            </p>
          )}
          {(admin || staff || isRep) && (
            <>
              {isRep && !admin && !staff && <RepPanel onNew={() => { setEditing(null); setTab("new"); }} />}
              <Tabs
                value={tab}
                onChange={(t) => {
                  setTab(t);
                  setEditing(null);
                }}
                items={tabs}
              />
              {tab === "new" &&
                (editing ? (
                  <ReportForm
                    teaching={d.teaching}
                    key={editing.id}
                    classes={formClasses}
                    teachers={d.teachers}
                    periods={d.periods}
                    initial={editing}
                    onSaved={() => {
                      setEditing(null);
                      setTab("list");
                      void load();
                    }}
                    onCancel={() => setEditing(null)}
                  />
                ) : formClasses.length === 0 ? (
                  <p className="panel text-sm">No class is assigned to you yet. Ask the administrator.</p>
                ) : (
                  <ReportForm
                    teaching={d.teaching}
                    classes={formClasses}
                    teachers={d.teachers}
                    periods={d.periods}
                    onSaved={() => {
                      setTab("list");
                      void load();
                    }}
                  />
                ))}
              {tab === "list" &&
                (editing ? (
                  <ReportForm
                    teaching={d.teaching}
                    key={editing.id}
                    classes={formClasses}
                    teachers={d.teachers}
                    periods={d.periods}
                    initial={editing}
                    onSaved={() => {
                      setEditing(null);
                      void load();
                    }}
                    onCancel={() => setEditing(null)}
                  />
                ) : (
                  <ReportList
                    pendingOnly={pendingOnly}
                    rows={d.reports}
                    classes={d.classes}
                    periods={d.periods}
                    actions={d.actions}
                    admin={admin}
                    canEdit={admin || isRep}
                    onEdit={(r) => { setEditing(r); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                    onChanged={() => {
                      setSetupLoaded(false);
                      void load();
                    }}
                  />
                ))}
              {tab === "summary" && <Summary rows={d.reports} periods={d.periods} classes={d.classes} />}
              {tab === "setup" && admin && (
                <SqcSetup
                  classes={d.classes}
                  periods={d.periods.filter((p) => !p.class_id)}
                  members={d.members}
                  students={d.students}
                  people={d.people}
                  onChanged={() => {
                    setSetupLoaded(false);
                    void load();
                  }}
                />
              )}
              {tab === "setup" && admin && (
                <ClassPeriodEditor
    classes={d.classes}
    periods={d.periods}
    onChanged={() => void load()}
  />
              )}
            </>
          )}
        </>
      )}
    </Page>
  );
}

/** Class representatives' start panel: Home button, a "+ New SQC entry" button outside the tabs, and the campus calendar. */
function RepPanel({ onNew }: { onNew: () => void }) {
  const [events, setEvents] = useState<D.CampusAnnualEvent[]>([]);
  useEffect(() => {
    void D.loadCampusAnnualEvents().then((r) => setEvents(r || []));
  }, []);
  const upcoming = [...events].sort((a, b) => a.from_date.localeCompare(b.from_date)).slice(0, 12);
  return (
    <section className="panel mb-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/" className="btn-soft">Home</Link>
        <button type="button" className="btn" onClick={onNew}>+ New SQC entry</button>
      </div>
      <div>
        <div className="mb-1 text-sm font-semibold">Campus Annual Calendar</div>
        {upcoming.length === 0 ? (
          <p className="text-xs text-muted-foreground">No campus calendar events found.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {upcoming.map((e) => (
              <span key={e.id} className="chip !py-0.5 text-xs">
                <b>{e.from_date}</b> · {e.title}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
