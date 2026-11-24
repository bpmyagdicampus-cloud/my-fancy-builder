import { useEffect, useState } from "react";
import { useTeacher } from "@/lib/store";
import { getObservationsByObserver, getObservationsForTeacher, type PeerObservation } from "@/lib/peer-obs";

/** Peer observations for a period: the ones I conducted, and the ones conducted on me, in date order. */
export function PeerObsList({ match }: { match: (date: string) => boolean }) {
  const { profile } = useTeacher();
  const [given, setGiven] = useState<PeerObservation[]>([]);
  const [received, setReceived] = useState<PeerObservation[]>([]);
  const [printIt, setPrintIt] = useState(true);

  useEffect(() => {
    if (!profile) return;
    void Promise.all([
      getObservationsByObserver(profile.name, profile.id),
      getObservationsForTeacher(profile.name, profile.id),
    ]).then(([g, r]) => {
      setGiven(g);
      setReceived(r);
    });
  }, [profile?.name, profile?.id]);

  const pick = (list: PeerObservation[]) => list.filter((o) => match(o.date)).sort((a, b) => a.date.localeCompare(b.date));
  const g = pick(given);
  const r = pick(received);

  const table = (rows: PeerObservation[], other: (o: PeerObservation) => string, otherLabel: string) => (
    <table className="rtable text-sm">
      <thead>
        <tr><th>मिति · Date</th><th>विषय · Subject</th><th>कक्षा · Class</th><th>{otherLabel}</th><th>अंक · Score</th></tr>
      </thead>
      <tbody>
        {rows.map((o) => (
          <tr key={o.id}>
            <td>{o.date}</td>
            <td>{o.subject || "—"}</td>
            <td>{o.className || "—"}</td>
            <td>{other(o) || "—"}</td>
            <td>{o.percentage}% · {o.grade}</td>
          </tr>
        ))}
        {!rows.length && <tr><td colSpan={5}>कुनै अवलोकन छैन।</td></tr>}
      </tbody>
    </table>
  );

  return (
    <div className="mt-4 space-y-4">
      <label className="no-print flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={printIt} onChange={(e) => setPrintIt(e.target.checked)} />
        प्रिन्टमा देखाउने · Show in print
      </label>
      <div className={printIt ? "" : "no-print"}>
      <div>
        <h3 className="mb-1 font-bold">मैले गरेको peer observation · Observations I conducted</h3>
        {table(g, (o) => o.teacherName, "शिक्षक (Observed teacher)")}
      </div>
      <div>
        <h3 className="mb-1 font-bold">मलाई गरिएको peer observation · Observations on me</h3>
        {table(r, (o) => o.observerName, "अवलोकनकर्ता (Observer)")}
      </div>
      </div>
    </div>
  );
}
