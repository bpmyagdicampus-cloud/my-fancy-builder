import { useSyncExternalStore } from "react";
import type { MenuItem } from "@/components/app/Shell";

/** One opened page in the tab strip under the main menu. */
export type OpenTab = { key: string; to: string; tab?: string; label: string };

export const tabKey = (to: string, tab?: string) => (tab ? `${to}#${tab}` : to);
export const HOME_TAB: OpenTab = { key: "/", to: "/", label: "Home" };
export const MAX_TABS = 12;

/** Adds a tab (no duplicates). Over the limit, the oldest closable tab other than the new one is dropped. */
export function addTab(list: OpenTab[], t: OpenTab, max = MAX_TABS): OpenTab[] {
  if (list.some((x) => x.key === t.key)) return list;
  const next = [...list, t];
  while (next.length > max) {
    const i = next.findIndex((x) => x.key !== HOME_TAB.key && x.key !== t.key);
    if (i < 0) break;
    next.splice(i, 1);
  }
  return next;
}

/** Removes a tab. `goto` is the tab to show next when the closed tab was the active one (right neighbour, else left, else Home). */
export function removeTab(
  list: OpenTab[],
  key: string,
  activeKey: string,
): { list: OpenTab[]; goto: OpenTab | null } {
  const idx = list.findIndex((x) => x.key === key);
  if (key === HOME_TAB.key || idx < 0) return { list, goto: null };
  const next = list.filter((x) => x.key !== key);
  if (activeKey !== key) return { list: next, goto: null };
  return { list: next, goto: next[idx] ?? next[idx - 1] ?? HOME_TAB };
}

/** Reads a stored list defensively; Home is always first. */
export function sanitizeTabs(raw: unknown): OpenTab[] {
  const out: OpenTab[] = [HOME_TAB];
  if (!Array.isArray(raw)) return out;
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const { key, to, tab, label } = r as Record<string, unknown>;
    if (typeof key !== "string" || typeof to !== "string" || typeof label !== "string") continue;
    if (!to.startsWith("/") || to === "/" || to === "/login") continue;
    const t = typeof tab === "string" ? tab : undefined;
    if (key !== tabKey(to, t)) continue;
    if (!out.some((x) => x.key === key)) out.push({ key, to, tab: t, label });
  }
  return out.slice(0, MAX_TABS);
}

type Subs = Pick<MenuItem, "to" | "en" | "subs">[];

const knownTabs = (menu: Subs, path: string) =>
  menu
    .flatMap((m) => m.subs ?? [])
    .filter((s) => s.to === path && s.tab)
    .map((s) => s.tab as string);

/** The page's own default in-page tab: the first menu sub-item that points at it. */
export const defaultTabOf = (menu: Subs, path: string) => knownTabs(menu, path)[0];

/** Which page + in-page tab is on screen. `pending` is a tab we are just navigating to (URL not updated yet). */
export function resolveTarget(
  menu: Subs,
  path: string,
  search: string,
  pending?: { to: string; tab?: string; at: number } | null,
  now = Date.now(),
): { to: string; tab?: string; key: string } {
  const known = knownTabs(menu, path);
  let tab: string | undefined;
  if (
    pending &&
    pending.to === path &&
    now - pending.at < 4000 &&
    pending.tab &&
    known.includes(pending.tab)
  )
    tab = pending.tab;
  else {
    let urlTab: string | null = null;
    try {
      urlTab = new URLSearchParams(search).get("tab");
    } catch {
      /* ignore */
    }
    tab = urlTab && known.includes(urlTab) ? urlTab : known[0];
  }
  return { to: path, tab, key: tabKey(path, tab) };
}

export function labelFor(menu: Subs, to: string, tab?: string): string {
  const subs = menu.flatMap((m) => m.subs ?? []);
  const sub = subs.find((s) => s.to === to && (tab ? s.tab === tab : !s.tab));
  if (sub) return sub.labelEn;
  const item = menu.find((m) => m.to === to);
  if (item) return item.en;
  const seg = to.split("/").filter(Boolean).pop() ?? to;
  return seg.charAt(0).toUpperCase() + seg.slice(1);
}

// ---- tiny store (sessionStorage keeps the strip across reloads in the same browser tab) ----
const STORE_KEY = "shikshak-open-tabs-v1";
let state: OpenTab[] = [HOME_TAB];
let owner: string | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const save = () => {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify({ uid: owner, tabs: state }));
  } catch {
    /* ignore */
  }
};
const set = (next: OpenTab[]) => {
  if (next === state) return;
  state = next;
  save();
  emit();
};

export const useOpenTabs = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => [HOME_TAB],
  );

/** Loads this user's saved strip once; a different user starts from an empty strip. */
export function hydrateTabs(uid: string) {
  if (owner === uid) return;
  owner = uid;
  let next: OpenTab[] = [HOME_TAB];
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORE_KEY) || "null");
    if (raw && raw.uid === uid) next = sanitizeTabs(raw.tabs);
  } catch {
    /* ignore */
  }
  state = next;
  save();
  emit();
}
export const openTabEntry = (t: OpenTab) => set(addTab(state, t));
export function closeTabEntry(key: string, activeKey: string) {
  const r = removeTab(state, key, activeKey);
  set(r.list);
  return r.goto;
}

// ---- navigation helper shared by the menu, search box and tab strip ----
let pending: { to: string; tab?: string; at: number } | null = null;
export const getPending = () => pending;

/** Navigates to a page and selects its in-page tab (the pages read `?tab=` and the select-tab event). */
export function goTo(nav: (o: { to: string }) => unknown, to: string, tab?: string) {
  pending = { to, tab, at: Date.now() };
  const done = () => {
    pending = null;
    window.dispatchEvent(new CustomEvent("shikshak-tab-changed"));
  };
  void Promise.resolve(nav({ to })).then(() => {
    if (tab) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("tab", tab);
        window.history.replaceState({}, "", url.toString());
      } catch {
        /* ignore */
      }
      window.dispatchEvent(new CustomEvent("shikshak-select-tab", { detail: tab }));
      setTimeout(
        () => window.dispatchEvent(new CustomEvent("shikshak-select-tab", { detail: tab })),
        40,
      );
    }
    done();
  }, done);
}
