import { useEffect, useState } from "react";
import { KIND_LABEL, loadAllSubmissions, respondSubmission, type Submission } from "@/lib/submissions";
import { isOversight, useCloud } from "@/lib/cloud";
import { SubmittedHtmlView } from "./SubmittedHtmlView";

const STATUS: Record<Submission["status"], string> = { submitted: "पर्खाइमा", approved: "स्वीकृत ✓", returned: "फिर्ता" };

/** Pretty text for what a submission covers (a month, a day, or a class's annual plan). */
const periodText = (r: Submission) =>
  r.kind === "annual" ? (r.snapshot?.label as string) || "वार्षिक योजना" : r.period_key;

export function SubmissionsInbox() {
  const cloud = useCloud();
  const reviewer = isOversight(cloud.roles);
  const [rows, setRows] = useState<Submission[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<"all" | Submission["status"]>("all");
  const [view, setView] = useState<Submission | null>(null);

  const load = () => {
    void loadAllSubmissions().then(setRows);
  };
  useEffect(load, []);

  const act = async (id: string, status: "returned" | "approved") => {
    if (status === "returned" && !(notes[id] || "").trim()) return alert("Return गर्दा कारण लेख्नुहोस्।");
    const r = await respondSubmission(id, status, notes[id] || "");
    if (!r.ok) return alert(r.error);
    load();
  };

  const shown = filter === "all" ? rows : rows.filter((r) => r.status === filter);
  const waiting = rows.filter((r) => r.status === "submitted" && r.teacher_id !== cloud.userId).length;

  return (
    <section className="panel overflow-x-auto">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold">Submitted reports · पेश भएका रिपोर्ट</h2>
        {reviewer && waiting > 0 && <span className="chip-on">{waiting} जवाफको पर्खाइमा</span>}
        <div className="ml-auto flex flex-wrap gap-1.5">
          {(["all", "submitted", "returned", "approved"] as const).map((f) => (
            <button key={f} type="button" className={filter === f ? "chip-on" : "chip"} onClick={() => setFilter(f)}>
              {f === "all" ? "सबै" : STATUS[f]}
            </button>
          ))}
        </div>
      </div>
      <table className="rtable text-sm">
        <thead>
          <tr>
            <th>शिक्षक</th>
            <th>विभाग</th>
            <th>प्रकार</th>
            <th>मिति / महिना / कक्षा</th>
            <th>स्थिति</th>
            <th>Submitted</th>
            <th>टिप्पणी</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => {
            const canRespond = reviewer && r.status === "submitted" && r.teacher_id !== cloud.userId;
            return (
              <tr key={r.id}>
                <td>{r.snapshot?.teacher_name || "—"}</td>
                <td>{r.snapshot?.dept || "—"}</td>
                <td>{KIND_LABEL[r.kind] ?? r.kind}</td>
                <td>{periodText(r)}</td>
                <td>{STATUS[r.status] ?? r.status}</td>
                <td>{new Date(r.submitted_at).toLocaleString()}</td>
                <td>
                  {canRespond ? (
                    <input
                      className="field !w-48"
                      value={notes[r.id] || ""}
                      onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
                    />
                  ) : (
                    r.response_note || "—"
                  )}
                </td>
                <td className="flex flex-wrap gap-2">
                  <button className="btn-soft" onClick={() => setView(r)}>
                    👁 हेर्नुहोस्
                  </button>
                  {canRespond && (
                    <>
                      <button className="btn-soft" onClick={() => act(r.id, "returned")}>
                        Return
                      </button>
                      <button className="btn" onClick={() => act(r.id, "approved")}>
                        Approve
                      </button>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
          {!shown.length && (
            <tr>
              <td colSpan={8}>कुनै रिपोर्ट छैन।</td>
            </tr>
          )}
        </tbody>
      </table>
      {view && (
        <SubmittedHtmlView
          id={view.id}
          title={`${view.snapshot?.teacher_name || ""} · ${KIND_LABEL[view.kind] ?? view.kind} · ${periodText(view)}`}
          onClose={() => setView(null)}
        />
      )}
    </section>
  );
}
