import { useState } from "react";
import { buildFullBackup } from "@/lib/full-backup";

/** Admin only: one file with all campus common data and every user's data from the cloud. */
export function AdminFullBackup() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const run = async () => {
    setBusy(true);
    setNote("तयार हुँदैछ…");
    try {
      const r = await buildFullBackup((t) => setNote(`पढ्दै: ${t}`));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([r.json], { type: "application/json" }));
      a.download = `campus-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      const total = Object.values(r.counts).reduce((s, n) => s + n, 0);
      setNote(
        `पूरा ब्याकअप डाउनलोड भयो: ${Object.keys(r.counts).length} तालिका, ${total} रेकर्ड।` +
          (r.failed.length ? ` पढ्न नसकिएका: ${r.failed.join(", ")}` : ""),
      );
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel mb-4">
      <h2 className="mb-1 text-lg font-bold">Full campus backup · सम्पूर्ण ब्याकअप (Admin)</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        क्याम्पसका साझा डाटा (सेटअप, विभाग, क्यालेन्डर, सूचना, SQC, विभाग व्यवस्थापन) र सबै युजरका डायरी डाटा एउटै फाइलमा। युजरका पासवर्ड र फोटो यसमा पर्दैनन्।
      </p>
      <button type="button" className="btn" disabled={busy} onClick={() => void run()}>
        {busy ? "ब्याकअप हुँदैछ…" : "सम्पूर्ण ब्याकअप डाउनलोड"}
      </button>
      {note && <p className="mt-2 text-sm">{note}</p>}
    </section>
  );
}
