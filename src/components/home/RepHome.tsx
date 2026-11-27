import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Page } from "@/components/app/ui";
import { useCloud } from "@/lib/cloud";
import * as D from "@/lib/dm";
import { fmtBs, todayBs } from "@/lib/bs";

/** Home for class representatives (student accounts). Same navigation as teachers: Home, SQC, My account. */
export function RepHome() {
  const c = useCloud();
  const today = todayBs();
  const [events, setEvents] = useState<D.CampusAnnualEvent[]>([]);
  const [special, setSpecial] = useState<{ id: string; title: string }[]>([]);
  const [progress, setProgress] = useState<D.RepProgress[] | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let live = true;
    void Promise.all([D.loadCampusAnnualEvents(), D.loadSpecialEventsOn(today), D.loadRepCourseProgress()]).then(([ev, sp, pr]) => {
      if (!live) return;
      setEvents(ev || []);
      setSpecial(sp || []);
      setProgress(pr || []);
      setLoaded(true);
    });
    return () => {
      live = false;
    };
  }, [today]);

  const sorted = [...events].sort((a, b) => a.from_date.localeCompare(b.from_date));
  const todaysCampus = sorted.filter((e) => e.from_date <= today && (e.to_date || e.from_date) >= today);
  const upcoming = sorted.filter((e) => e.from_date > today).slice(0, 24);

  return (
    <Page title="Home" sub="Campus calendar and class representative tools.">
      <section className="panel mb-4">
        <div className="text-sm text-muted-foreground">स्वागत छ · Welcome</div>
        <div className="text-xl font-bold">{c.me?.name ?? ""}</div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Link to="/sqc" className="btn text-center">+ New SQC entry</Link>
          <Link to="/sqc" className="btn-soft text-center">SQC reports</Link>
          <Link to="/account" className="btn-soft text-center">My account</Link>
        </div>
      </section>

      <section className="panel mb-4">
        <h2 className="mb-2 text-base font-bold">आजको कार्यक्रम · Today ({fmtBs(today)})</h2>
        {!loaded ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : special.length === 0 && todaysCampus.length === 0 ? (
          <p className="text-sm text-muted-foreground">No event today · आज कुनै कार्यक्रम छैन।</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {special.map((e) => (
              <div key={e.id} className="min-w-0 rounded-lg border border-primary/40 bg-muted/40 p-3">
                <span className="chip !py-0.5 text-xs">आजको विशेष कार्यक्रम · Special event</span>
                <div className="mt-1 break-words text-sm font-semibold">{e.title}</div>
              </div>
            ))}
            {todaysCampus.map((e) => (
              <div key={e.id} className="min-w-0 rounded-lg border border-border bg-muted/40 p-3">
                <span className="chip !py-0.5 text-xs">{e.event_type}</span>
                <div className="mt-1 break-words text-sm font-semibold">{e.title}</div>
                {e.description && <p className="mt-1 whitespace-pre-line break-words text-xs text-muted-foreground">{e.description}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel mb-4">
        <h2 className="mb-2 text-base font-bold">Campus Annual Calendar</h2>
        {loaded && upcoming.length === 0 && <p className="text-sm text-muted-foreground">No upcoming events.</p>}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {upcoming.map((e) => (
            <div key={e.id} className="min-w-0 rounded-lg border border-border p-2.5">
              <div className="text-[11px] font-semibold text-primary">
                {fmtBs(e.from_date)}
                {e.to_date && e.to_date !== e.from_date ? ` → ${fmtBs(e.to_date)}` : ""}
              </div>
              <div className="break-words text-sm">{e.title}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-4">
        <h2 className="mb-2 text-base font-bold">My classes — course completion</h2>
        {progress === null ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : progress.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No course completion for your subjects yet · तपाईंको विषयको कक्षा प्रगति अहिलेसम्म छैन।
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {progress.map((p, i) => (
              <div key={`${p.class_name}-${p.subject}-${p.code}-${i}`} className="panel">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-bold">{p.class_name}</div>
                    <div className="truncate text-sm text-muted-foreground">
                      {p.subject}
                      {p.code ? ` ${p.code}` : ""}
                    </div>
                  </div>
                  <span className="chip shrink-0">{p.pct}%</span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(100, p.pct)}%` }} />
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {p.taught_lh} / {p.total_lh} LH · {p.pct}% · {p.classes_taken} classes taken
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </Page>
  );
}
