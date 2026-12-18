/** The printable report as shown on screen, without buttons and controls, to be kept with a submitted report. */
export function captureHtml(el: HTMLElement | null | undefined): string | null {
  if (!el) return null;
  const copy = el.cloneNode(true) as HTMLElement;
  copy.querySelectorAll(".no-print, script, button, input, select, textarea").forEach((n) => n.remove());
  const html = copy.innerHTML.trim();
  return html || null;
}

/** Drops anything that could run code or load other pages from HTML written by another user. */
export function cleanHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, style, iframe, frame, object, embed, link, meta, base, form, svg script").forEach((n) => n.remove());
  doc.body.querySelectorAll("*").forEach((n) => {
    for (const a of [...n.attributes]) {
      const name = a.name.toLowerCase();
      const val = a.value.trim().toLowerCase();
      if (name.startsWith("on") || ((name === "href" || name === "src" || name === "xlink:href") && /^(javascript|data:text\/html|vbscript)/.test(val)))
        n.removeAttribute(a.name);
    }
  });
  return doc.body.innerHTML;
}
