import { describe, expect, it } from "vitest";
import {
  addTab,
  defaultTabOf,
  HOME_TAB,
  labelFor,
  MAX_TABS,
  removeTab,
  resolveTarget,
  sanitizeTabs,
  tabKey,
  type OpenTab,
} from "@/lib/open-tabs";

const menu = [
  {
    to: "/plans",
    en: "Plans",
    subs: [
      { labelNe: "", labelEn: "Annual / Unit Plan", to: "/plans", tab: "annual" },
      { labelNe: "", labelEn: "Lesson Plans", to: "/plans", tab: "lesson" },
    ],
  },
  {
    to: "/department",
    en: "Department",
    subs: [
      { labelNe: "", labelEn: "Department Overview", to: "/department", tab: "overview" },
      { labelNe: "", labelEn: "Budget & Expenses", to: "/department", tab: "budget" },
    ],
  },
  { to: "/account", en: "My account" },
];
const t = (to: string, tab?: string): OpenTab => ({
  key: tabKey(to, tab),
  to,
  tab,
  label: labelFor(menu, to, tab),
});

describe("open page tabs", () => {
  it("opens each page once and keeps Home first", () => {
    let list = [HOME_TAB];
    list = addTab(list, t("/plans", "annual"));
    list = addTab(list, t("/plans", "lesson"));
    list = addTab(list, t("/plans", "annual"));
    expect(list.map((x) => x.key)).toEqual(["/", "/plans#annual", "/plans#lesson"]);
  });
  it("never drops Home or the new tab when over the limit", () => {
    let list = [HOME_TAB];
    for (let i = 0; i < MAX_TABS + 5; i++) list = addTab(list, t(`/p${i}`));
    expect(list).toHaveLength(MAX_TABS);
    expect(list[0]).toBe(HOME_TAB);
    expect(list.at(-1)?.key).toBe(`/p${MAX_TABS + 4}`);
  });
  it("closing the active tab goes to its right neighbour, then left, then Home", () => {
    const list = [HOME_TAB, t("/a"), t("/b"), t("/c")];
    expect(removeTab(list, "/b", "/b").goto?.key).toBe("/c");
    expect(removeTab(list, "/c", "/c").goto?.key).toBe("/b");
    expect(removeTab([HOME_TAB, t("/a")], "/a", "/a").goto?.key).toBe("/");
    expect(removeTab(list, "/a", "/c").goto).toBeNull();
    expect(removeTab(list, "/", "/").list).toBe(list);
  });
  it("knows the default in-page tab and ignores unknown ones", () => {
    expect(defaultTabOf(menu, "/department")).toBe("overview");
    expect(resolveTarget(menu, "/plans", "").key).toBe("/plans#annual");
    expect(resolveTarget(menu, "/plans", "?tab=lesson").key).toBe("/plans#lesson");
    expect(resolveTarget(menu, "/plans", "?tab=nope").key).toBe("/plans#annual");
    expect(resolveTarget(menu, "/account", "?tab=x").key).toBe("/account");
  });
  it("prefers the tab being navigated to over a stale URL", () => {
    const now = 10_000;
    expect(
      resolveTarget(
        menu,
        "/department",
        "?tab=overview",
        { to: "/department", tab: "budget", at: now - 500 },
        now,
      ).key,
    ).toBe("/department#budget");
    expect(
      resolveTarget(
        menu,
        "/department",
        "?tab=overview",
        { to: "/department", tab: "budget", at: now - 9000 },
        now,
      ).key,
    ).toBe("/department#overview");
  });
  it("labels tabs from the menu and restores a saved strip safely", () => {
    expect(labelFor(menu, "/plans", "lesson")).toBe("Lesson Plans");
    expect(labelFor(menu, "/account")).toBe("My account");
    expect(labelFor(menu, "/something")).toBe("Something");
    const saved = sanitizeTabs([
      t("/plans", "annual"),
      { key: "x", to: "/plans", label: "bad" },
      null,
      t("/login"),
    ]);
    expect(saved.map((x) => x.key)).toEqual(["/", "/plans#annual"]);
  });
});
