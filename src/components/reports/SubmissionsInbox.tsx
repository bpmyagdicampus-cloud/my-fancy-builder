import { useEffect, useState } from "react";
import { loadAllSubmissions, respondSubmission, type Submission } from "@/lib/submissions";

export function SubmissionsInbox() {
  const [rows, setRows] = useState<Submission[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = () => { void loadAllSubmissions().then(setRows); };
  useEffect(load, []);

  const act = async (id: string, status: "returned" | "approved") => {
    if (status === "returned" && !(notes[id] || "").trim()) return alert("Return गर्दा कारण लेख्नुहोस्।");
    const r = await respondSubmission(id, status, notes[id] || "");
    if (!r.ok) return alert(r.error);
    load();
  };

  return (
    <section className="panel overflow-x-auto">
      <h2 className="mb-2 text-lg font-bold">Submitted reports · पेश भएका रिपोर्ट</h2>
      <table className="rtable text-sm">
        <thead>
          <tr><th>शिक्षक</th><th>प्रकार</th><th>मिति / महिना</th><th>स्थिति</th><th>Submitted</th><th>टिप्पणी</th><th></th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.snapshot?.teacher_name || "—"}</td>
              <td>{r.kind === "monthly" ? "मासिक" : "दैनिक"}</td>
              <td>{r.period_key}</td>
              <td>{r.status}</td>
              <td>{new Date(r.submitted_at).toLocaleString()}</td>
              <td>
                {r.status === "submitted" ? (
                  <input className="field !w-48" value={notes[r.id] || ""} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
                ) : (r.response_note || "—")}
              </td>
              <td className="flex gap-2">
                {r.status === "submitted" && (
                  <>
                    <button className="btn-soft" onClick={() => act(r.id, "returned")}>Return</button>
                    <button className="btn" onClick={() => act(r.id, "approved")}>Approve</button>
                  </>
                )}
              </td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={7}>कुनै रिपोर्ट छैन।</td></tr>}
        </tbody>
      </table>
    </section>
  );
}
