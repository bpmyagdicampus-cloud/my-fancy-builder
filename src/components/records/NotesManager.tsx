import { useMemo, useState } from "react";
import { BsDate } from "@/components/app/ui";
import { useTeacher, updateData, uid, type Note } from "@/lib/store";
import { NOTE_CATS, NOTE_DEFAULT } from "@/lib/constants";
import { fmtBs, todayBs } from "@/lib/bs";

type Draft = {
  id: string;
  date: string;
  category: string;
  title: string;
  details: string;
  agenda: string;
  discussion: string;
  decisions: string;
};

const blankDraft = (): Draft => ({
  id: "",
  date: todayBs(),
  category: NOTE_DEFAULT,
  title: "",
  details: "",
  agenda: "",
  discussion: "",
  decisions: "",
});

const fieldClass = "field w-full whitespace-pre-wrap leading-relaxed";

/**
 * Today's notes: private records (not events). Multi-paragraph text: Enter starts a new line,
 * Ctrl+Enter (⌘+Enter on Mac) saves. Meeting notes have Agenda, Discussion and Decisions sections.
 */
export function NotesManager({ openNew = false }: { openNew?: boolean }) {
  const { data } = useTeacher();
  const [draft, setDraft] = useState<Draft | null>(openNew ? blankDraft() : null);
  const [err, setErr] = useState("");
  const [query, setQuery] = useState("");
  const [showList, setShowList] = useState(false);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...data.notes]
      .filter((n) => !q || `${n.title} ${n.details} ${n.agenda ?? ""} ${n.discussion ?? ""} ${n.decisions ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.notes, query]);

  const save = () => {
    if (!draft) return;
    if (!draft.title.trim()) return setErr("शीर्षक लेख्नुहोस् · Enter a title");
    const clean: Note = {
      id: draft.id || uid(),
      date: draft.date,
      category: draft.category,
      title: draft.title.trim(),
      details: draft.details.trim(),
      agenda: draft.agenda.trim(),
      discussion: draft.discussion.trim(),
      decisions: draft.decisions.trim(),
    };
    updateData((d) => {
      const i = d.notes.findIndex((n) => n.id === clean.id);
      if (i >= 0) d.notes[i] = clean;
      else d.notes.push(clean);
    });
    setErr("");
    setDraft(null);
  };

  const edit = (n: Note) => {
    setErr("");
    setDraft({
      id: n.id,
      date: n.date,
      category: n.category,
      title: n.title,
      details: n.details ?? "",
      agenda: n.agenda ?? "",
      discussion: n.discussion ?? "",
      decisions: n.decisions ?? "",
    });
  };

  const remove = (n: Note) => {
    if (!confirm("Delete this note?")) return;
    updateData((d) => {
      d.notes = d.notes.filter((x) => x.id !== n.id);
    });
    if (draft?.id === n.id) setDraft(null);
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      save();
    }
  };

  const isMeeting = draft?.category === "Meeting";

  return (
    <div className="space-y-4">
      {!draft && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            className="field !w-64 !py-1.5 text-sm"
            placeholder="Search notes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="btn" onClick={() => setDraft(blankDraft())}>+ Add note</button>
        </div>
      )}

      {draft && (
        <div className="panel space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="lbl">Date · मिति</label>
              <BsDate value={draft.date} onChange={(v) => setDraft({ ...draft, date: v })} />
            </div>
            <div>
              <label className="lbl">Category</label>
              <select className="field" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                {NOTE_CATS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="lbl">Title</label>
            <input
              className="field w-full"
              value={draft.title}
              autoFocus
              onKeyDown={onKey}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </div>

          {isMeeting ? (
            <>
              <div>
                <label className="lbl">Agenda · एजेण्डा</label>
                <textarea rows={4} className={fieldClass} value={draft.agenda} onKeyDown={onKey} onChange={(e) => setDraft({ ...draft, agenda: e.target.value })} />
              </div>
              <div>
                <label className="lbl">Discussion · छलफलमा उठेका कुरा</label>
                <textarea rows={6} className={fieldClass} value={draft.discussion} onKeyDown={onKey} onChange={(e) => setDraft({ ...draft, discussion: e.target.value })} />
              </div>
              <div>
                <label className="lbl">Decisions · निर्णय</label>
                <textarea rows={6} className={fieldClass} value={draft.decisions} onKeyDown={onKey} onChange={(e) => setDraft({ ...draft, decisions: e.target.value })} />
              </div>
            </>
          ) : (
            <div>
              <label className="lbl">Details · विवरण</label>
              <textarea rows={8} className={fieldClass} value={draft.details} onKeyDown={onKey} onChange={(e) => setDraft({ ...draft, details: e.target.value })} />
            </div>
          )}

          {err && <p className="text-xs text-destructive">{err}</p>}
          <p className="text-xs text-muted-foreground">Enter starts a new line · Ctrl+Enter saves</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={save}>Save</button>
            <button type="button" className="btn-soft" onClick={() => { setDraft(null); setErr(""); }}>Cancel</button>
          </div>
          <label className="flex items-center gap-1 text-xs font-semibold">
            <input type="checkbox" checked={showList} onChange={(e) => setShowList(e.target.checked)} />
            Show list · सूची देखाउने
          </label>
        </div>
      )}

      {(!draft || showList) && (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((n) => (
            <div key={n.id} className="panel min-w-0 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="chip !py-0.5 text-xs">{n.category}</span>
                <span className="text-xs text-muted-foreground">{fmtBs(n.date)}</span>
              </div>
              <div className="break-words font-semibold">{n.title}</div>
              {n.category === "Meeting" ? (
                <div className="space-y-1 text-sm">
                  {n.agenda && <Para label="Agenda" text={n.agenda} />}
                  {n.discussion && <Para label="Discussion" text={n.discussion} />}
                  {n.decisions && <Para label="Decisions" text={n.decisions} />}
                </div>
              ) : (
                n.details && <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{n.details}</p>
              )}
              <div className="flex gap-2 pt-1">
                <button type="button" className="btn-soft !py-1 text-xs" onClick={() => edit(n)}>Edit</button>
                <button type="button" className="btn-soft !py-1 text-xs text-destructive" onClick={() => remove(n)}>Delete</button>
              </div>
            </div>
          ))}
          {!list.length && <p className="text-sm text-muted-foreground md:col-span-2">No notes yet. Use “+ Add note”.</p>}
        </div>
      )}
    </div>
  );
}

function Para({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <div className="text-xs font-semibold text-primary">{label}</div>
      <div className="whitespace-pre-line break-words text-muted-foreground">{text}</div>
    </div>
  );
}
