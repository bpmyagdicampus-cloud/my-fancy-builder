import { useEffect, useState } from "react";
import { useTeacher } from "@/lib/store";
import { myReportStatus, submitMyReport, type Submission } from "@/lib/submissions";

export function SubmitBar({ kind, periodKey, summary }: { kind: "monthly" | "daily"; periodKey: string; summary: Record<string, any> }) {
  const { profile } = useTeacher();
  const [sub, setSub] = useState<Submission | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    if (profile?.id) void myReportStatus(profile.id, kind, periodKey).then(setSub);
  };
  useEffect(load, [profile?.id, kind, periodKey]);

  const submit = async () => {
    if (!profile?.id) return;
    if (!confirm("यो रिपोर्ट submit गर्ने हो? Submit पछि जवाफ नआएसम्म सच्याउन सकिँदैन।")) return;
    setBusy(true);
    const r = await submitMyReport(profile.id, profile.name, kind, periodKey, summary);
    setBusy(false);
    if (!r.ok) return alert(r.error);
    load();
  };

  const label = kind === "monthly" ? "मासिक रिपोर्ट" : "दैनिक रिपोर्ट";
  return (
    <div className="no-print mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border p-3 text-sm">
      <b>{label}</b>
      {sub?.status === "submitted" && <span className="chip">Submitted · जवाफको पर्खाइमा</span>}
      {sub?.status === "approved" && <span className="chip-on">Approved ✓</span>}
      {sub?.status === "returned" && (
        <span className="text-destructive">Returned: {sub.response_note || "—"}</span>
      )}
      {(!sub || sub.status === "returned") && (
        <button type="button" className="btn" disabled={busy} onClick={submit}>
          {sub?.status === "returned" ? "पुनः Submit" : "Submit · पेश गर्नुहोस्"}
        </button>
      )}
    </div>
  );
}
