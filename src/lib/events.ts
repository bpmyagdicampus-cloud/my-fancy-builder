/** Edit distance between two strings (used only to spot spelling slips in event titles). */
export function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur: number[] = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, "");

/**
 * True when two calendar events are the same event written with a small spelling
 * difference (e.g. "Christmas" / "Cristmas") on exactly the same dates.
 */
export function looksLikeSameEvent(
  a: { title: string; from: string; to?: string },
  b: { title: string; from: string; to?: string },
): boolean {
  if (a.from !== b.from || (a.to || "") !== (b.to || "")) return false;
  const x = norm(a.title), y = norm(b.title);
  if (!x || !y) return false;
  if (x === y) return true;
  const maxLen = Math.max(x.length, y.length);
  return maxLen >= 6 && levenshtein(x, y) <= Math.max(1, Math.floor(maxLen / 6));
}
