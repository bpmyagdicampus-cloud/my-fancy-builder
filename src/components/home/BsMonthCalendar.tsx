import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Grid2X2, List, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BS_MONTHS, bsToAd, fmtBs, normBs, WEEKDAYS } from "@/lib/bs";
import { bsMonthDays, currentBsMonth, eventsOnBsDay, nepalTodayBs, shiftBsMonth, tithiOnBsDay, type CalendarEvent } from "@/lib/month-calendar";

export function BsMonthCalendar({ events, loading = false, management }: {
  events: CalendarEvent[];
  loading?: boolean;
  management?: React.ReactNode;
}) {
  const [today, setToday] = useState(nepalTodayBs);
  const [month, setMonth] = useState(() => currentBsMonth(today));
  const [mode, setMode] = useState<"grid" | "list">("grid");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const lastSwipe = useRef(0);
  const wheel = useRef(0);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(nepalTodayBs()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const { days, offset } = useMemo(() => bsMonthDays(month.y, month.m0), [month.y, month.m0]);
  const visible = useMemo(() => events.filter((e) => !filter || e.type === filter), [events, filter]);
  const types = [...new Set(events.map((e) => e.type))].sort();
  const selectedEvents = selected ? eventsOnBsDay(events, selected) : [];
  const selectedTithi = selected ? tithiOnBsDay(selected) : null;
  const move = (delta: number) => {
    setMonth((m) => {
      const next = shiftBsMonth(m.y, m.m0, delta);
      return next.y >= 2000 && next.y <= 2090 ? next : m;
    });
  };
  const openDay = (day: string) => {
    if (Date.now() - lastSwipe.current > 350) setSelected(day);
  };

  return (
    <section className="mb-5 min-w-0 bg-card py-4" aria-label="Campus calendar" aria-busy={loading}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <CalendarDays className="size-5 shrink-0 text-primary" aria-hidden />
          <h2 className="text-lg font-bold">Campus Calendar</h2>
        </div>
        <div className="flex items-center gap-2">
          {management}
          <div className="flex rounded-md border border-border" role="group" aria-label="Calendar view">
            <Button size="icon" variant={mode === "grid" ? "secondary" : "ghost"} aria-label="Month view" title="Month view" aria-pressed={mode === "grid"} onClick={() => setMode("grid")}><Grid2X2 /></Button>
            <Button size="icon" variant={mode === "list" ? "secondary" : "ghost"} aria-label="Annual list" title="Annual list" aria-pressed={mode === "list"} onClick={() => setMode("list")}><List /></Button>
          </div>
        </div>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">क्याम्पस प्रशासनद्वारा निर्धारित वार्षिक शैक्षिक कार्यक्रम, परीक्षा र बिदाहरू</p>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" title="Previous month" aria-label="Previous month" disabled={month.y === 2000 && month.m0 === 0} onClick={() => move(-1)}><ChevronLeft /></Button>
          <h3 className="w-36 text-center text-base font-bold" aria-live="polite">{BS_MONTHS[month.m0]} {month.y}</h3>
          <Button variant="ghost" size="icon" title="Next month" aria-label="Next month" disabled={month.y === 2090 && month.m0 === 11} onClick={() => move(1)}><ChevronRight /></Button>
          <Button variant="outline" size="sm" onClick={() => setMonth(currentBsMonth(today))}>Today</Button>
        </div>
        {types.length > 0 && <select className="field !min-h-8 !w-auto max-w-full !py-1 !text-xs" aria-label="Event type" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All types</option>
          {types.map((type) => <option key={type}>{type}</option>)}
        </select>}
      </div>
      {loading && <p className="mb-2 text-xs text-muted-foreground" role="status">कार्यक्रम लोड हुँदैछन्…</p>}
      {mode === "grid" ? <div
        className="touch-pan-y select-none border-l border-t border-border"
        data-calendar-grid
        onTouchStart={(e) => {
          const point = e.touches[0];
          touch.current = point ? { x: point.clientX, y: point.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const point = e.changedTouches[0];
          const start = touch.current;
          touch.current = null;
          if (!point || !start) return;
          const dx = point.clientX - start.x;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(point.clientY - start.y) * 1.4) {
            lastSwipe.current = Date.now();
            move(dx < 0 ? 1 : -1);
          }
        }}
        onWheel={(e) => {
          if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 3) return;
          if (Date.now() - lastSwipe.current < 500) return;
          wheel.current += e.deltaX;
          if (Math.abs(wheel.current) > 60) {
            move(wheel.current > 0 ? 1 : -1);
            wheel.current = 0;
            lastSwipe.current = Date.now();
          }
        }}
      >
        <div className="grid grid-cols-7 bg-muted">
          {WEEKDAYS.map((day, i) => <div key={day} className={`border-b border-r border-border py-2 text-center text-xs font-semibold ${i === 6 ? "text-destructive" : "text-muted-foreground"}`}>{day}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {Array.from({ length: offset }, (_, i) => <div key={`blank-${i}`} aria-hidden className="h-28 border-b border-r border-border bg-muted/30 sm:h-32" />)}
          {days.map((day) => {
            const dayEvents = eventsOnBsDay(visible, day.key);
            const isToday = day.key === today;
            const holiday = dayEvents.some((e) => /holiday|vacation|बिदा/i.test(e.type));
            return <Button
              key={day.key} variant="ghost" title={`${fmtBs(day.key)} · ${day.tithi.label}`}
              aria-label={`${fmtBs(day.key)}, ${WEEKDAYS[day.weekday]}, ${day.tithi.label}, ${dayEvents.length} events`}
              aria-current={isToday ? "date" : undefined}
              onClick={() => openDay(day.key)}
              className={`!h-28 min-w-0 !flex-col !items-stretch !justify-start !gap-0 overflow-hidden !whitespace-normal !rounded-none border-b border-r border-border !px-1 !py-1.5 text-left sm:!h-32 sm:!px-2 ${isToday ? "bg-accent ring-1 ring-inset ring-primary" : "bg-card"}`}
            >
              <span className={`mb-0.5 block text-base font-bold ${day.weekday === 6 || holiday ? "text-destructive" : "text-foreground"}`}>{day.day}</span>
              <span className="block truncate text-[10px] leading-4 text-muted-foreground" title={day.tithi.label}>{day.tithi.name}</span>
              {dayEvents.slice(0, 2).map((event) => <span key={`${event.isCloud}-${event.id}`} className="mt-0.5 block truncate border-l-2 border-primary pl-1 text-[10px] leading-4 text-primary" title={event.title}>{event.title}</span>)}
              {dayEvents.length > 2 && <span className="text-[10px] leading-4 text-muted-foreground">+{dayEvents.length - 2}</span>}
            </Button>;
          })}
          {Array.from({ length: (7 - (offset + days.length) % 7) % 7 }, (_, i) => <div key={`end-${i}`} aria-hidden className="h-28 border-b border-r border-border bg-muted/30 sm:h-32" />)}
        </div>
      </div> : <div className="max-h-[36rem] overflow-y-auto divide-y divide-border">
        {[...visible].sort((a, b) => normBs(a.from).localeCompare(normBs(b.from))).map((event) => <Button
          key={`${event.isCloud}-${event.id}`} variant="ghost" onClick={() => setSelected(normBs(event.from))}
          className="!h-auto !w-full !justify-start !whitespace-normal !rounded-none !py-3 text-left"
        ><span className="flex min-w-0 flex-col gap-1"><span className="break-words font-semibold">{event.title}</span><span className="text-xs text-muted-foreground">{fmtBs(event.from)}{event.to && normBs(event.to) !== normBs(event.from) ? ` → ${fmtBs(event.to)}` : ""} · {event.type}</span></span></Button>)}
        {!visible.length && <p className="py-6 text-center text-sm text-muted-foreground">कुनै कार्यक्रम तोकिएको छैन।</p>}
      </div>}
      <p className="mt-2 text-[11px] text-muted-foreground">तिथी काठमाडौंको सूर्योदयमा आधारित खगोलीय गणना हो; आधिकारिक पञ्चाङ्ग वा स्थानीय तिथीमा फरक पर्न सक्छ।</p>
      <Dialog open={selected !== null} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg">
          <DialogHeader>
            <DialogTitle>Day Details — {fmtBs(selected ?? "")}</DialogTitle>
            <DialogDescription>{selected ? `${WEEKDAYS[bsToAd(selected).getDay()]} · ${bsToAd(selected).toLocaleDateString("en-GB")} AD · ${selectedTithi?.label ?? ""}` : ""}</DialogDescription>
          </DialogHeader>
          <div className="divide-y divide-border">
            {selectedEvents.map((event) => <article key={`${event.isCloud}-${event.id}`} className="py-3 first:pt-0">
              <span className="text-xs font-medium text-primary">{event.type}{event.isCloud === false ? " · Personal calendar" : " · Campus event"}</span>
              <h4 className="mt-1 break-words text-base font-bold">{event.title}</h4>
              <p className="mt-1 text-xs text-muted-foreground">{fmtBs(event.from)}{event.to && normBs(event.to) !== normBs(event.from) ? ` → ${fmtBs(event.to)}` : ""}</p>
              {event.desc && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{event.desc}</p>}
            </article>)}
            {!selectedEvents.length && <p className="py-4 text-sm text-muted-foreground">यस दिन कुनै विशेष कार्यक्रम तोकिएको छैन।</p>}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}