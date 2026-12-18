import { useEffect, useMemo, useRef, useState } from "react";
import { loadSubmissionHtml } from "@/lib/submissions";
import { cleanHtml } from "@/lib/capture-html";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Opens a submitted report exactly as the teacher submitted it, read-only (no scripts can run inside it). */
export function SubmittedHtmlView({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const [html, setHtml] = useState<string | null | undefined>(undefined);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let live = true;
    void loadSubmissionHtml(id).then((h) => live && setHtml(h));
    return () => {
      live = false;
    };
  }, [id]);

  // Same look as the app: copy its style sheets into the frame. Forced to a light page, like a printout.
  const doc = useMemo(() => {
    if (!html) return "";
    const styles = [...document.head.querySelectorAll('link[rel="stylesheet"], style')].map((n) => n.outerHTML).join("\n");
    return `<!doctype html><html><head><meta charset="utf-8">${styles}<style>html,body{background:#fff!important;color:#111!important}body{margin:0;padding:14px}</style></head><body>${cleanHtml(html)}</body></html>`;
  }, [html]);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[94vh] w-[96vw] flex-col gap-2 sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>शिक्षकले पेश गरेको रिपोर्ट, जस्ताको तस्तै (पढ्ने मात्र)।</DialogDescription>
        </DialogHeader>
        {html === undefined && <p className="text-sm text-muted-foreground">लोड हुँदै…</p>}
        {html === null && (
          <p className="rounded-lg border border-border p-3 text-sm">
            यो रिपोर्टको पूरा प्रति सुरक्षित छैन (यो सुविधा थप्नुअघि पेश गरिएको, वा docs/phase7/54_submissions_view.sql चलाइएको छैन)। शिक्षकलाई
            फेरि पेश गर्न लगाउन सकिन्छ।
          </p>
        )}
        {!!html && (
          <>
            <div className="flex justify-end">
              <button type="button" className="btn-soft" onClick={() => frame.current?.contentWindow?.print()}>
                🖨 Print
              </button>
            </div>
            <iframe
              ref={frame}
              title={title}
              sandbox="allow-same-origin allow-modals"
              srcDoc={doc}
              className="h-[72vh] w-full rounded-md border border-border bg-white"
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
