import { useEffect, useState } from "react";
import { useTeacher } from "@/lib/store";
import { useCloud } from "@/lib/cloud";
import { KIND_LABEL, myReportStatus, submitMyReport, type Submission, type SubmissionKind } from "@/lib/submissions";

/**
 * Submit a report (or an annual unit plan) to the Department Head / Admin / Administration.
 * getHtml returns the report exactly as shown, so the reader can open it before approving or returning it.
 */
export function SubmitBar({
  kind, periodKey, summary, getHtml,
}: {
  kind: SubmissionKind;
  periodKey: string;
  summary: Record<string, any>;
  getHtml?: () => string | null | undefined;
}) {
  const { profile } = useTeacher();
  const cloud = useCloud();
  const [sub, setSub] = useState<Submission | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    if (profile?.id) void myReportStatus(profile.id, kind, periodKey).then(setSub);
  };
  useEffect(load, [profile?.id, kind, periodKey]);

  const submit = async () => {
    if (!profile?.id) return;
    const ask =
      kind === "annual"
        ? "यो वार्षिक / इकाई योजना submit गर्ने हो? सम्बन्धित विभागले हेरेर स्वीकृत गर्छ वा फिर्ता पठाउँछ।"
        : "यो रिपोर्ट submit गर्ने हो? Submit पछि जवाफ नआएसम्म सच्याउन सकिँदैन।";
    if (!confirm(ask)) return;
    setBusy(true);
    const r = await submitMyReport(profile.id, profile.name, kind, periodKey, { ...summary, dept: profile.dept }, getHtml?.() ?? null);
    setBusy(false);
    if (!r.ok) return alert(r.error);
    load();
  };

  // Looking at another teacher's diary: nothing can be submitted on their behalf.
  if (cloud.readOnly) return null;
  return (
    <div className="no-print mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border p-3 text-sm">
      <b>{KIND_LABEL[kind]}</b>
      {sub?.status === "submitted" && <span className="chip">Submitted · जवाफको पर्खाइमा</span>}
      {sub?.status === "approved" && <span className="chip-on">Approved ✓</span>}
      {sub?.status === "returned" && <span className="text-destructive">Returned: {sub.response_note || "—"}</span>}
      {(!sub || sub.status === "returned") && (
        <button type="button" className="btn" disabled={busy} onClick={submit}>
          {sub?.status === "returned" ? "पुनः Submit" : "Submit · पेश गर्नुहोस्"}
        </button>
      )}
    </div>
  );
}
