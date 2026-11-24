import { useRef, useState } from "react";
import { exportAll, importAll, markBackup } from "@/lib/store";

/** One backup file for everything on this device. The same file is used to restore. */
export function DeviceBackup() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");

  const download = () => {
    const blob = new Blob([exportAll()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `shikshak-diary-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    markBackup();
    setNote("Backup फाइल डाउनलोड भयो।");
  };

  const restore = async (file?: File) => {
    if (!file) return;
    if (!confirm("यो फाइलबाट यस डिभाइसको सबै डाटा बदलिनेछ। जारी राख्ने? · This replaces all data on this device. Continue?")) {
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    try {
      importAll(await file.text());
      alert("Restore सफल भयो। पेज रिफ्रेस हुँदैछ।");
      window.location.reload();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  return (
    <section className="panel mb-4">
      <h2 className="mb-1 text-lg font-bold">Backup & restore · ब्याकअप र पुनर्स्थापना</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        एउटै फाइलमा यस डिभाइसको सबै डाटा। Restore गर्दा त्यही फाइल अपलोड गर्नुहोस्।
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn" onClick={download}>Backup डाउनलोड गर्नुहोस्</button>
        <label className="btn-soft cursor-pointer">
          Backup फाइल अपलोड (Restore)
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => void restore(e.target.files?.[0])} />
        </label>
      </div>
      {note && <p className="mt-2 text-sm">{note}</p>}
    </section>
  );
}
