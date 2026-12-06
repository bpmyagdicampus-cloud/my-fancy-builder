import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useCloud } from "@/lib/cloud";
import {
  closeTabEntry,
  getPending,
  goTo,
  hydrateTabs,
  labelFor,
  openTabEntry,
  resolveTarget,
  useOpenTabs,
  type OpenTab,
} from "@/lib/open-tabs";
import { Icon, MENU_ITEMS } from "@/components/app/Shell";

/** Page + in-page tab currently on screen; refreshes when an in-page tab is clicked. */
export function useCurrentTarget() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [ver, setVer] = useState(0);
  useEffect(() => {
    const f = () => setVer((v) => v + 1);
    window.addEventListener("shikshak-tab-changed", f);
    window.addEventListener("shikshak-select-tab", f);
    return () => {
      window.removeEventListener("shikshak-tab-changed", f);
      window.removeEventListener("shikshak-select-tab", f);
    };
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(
    () =>
      resolveTarget(
        MENU_ITEMS,
        path,
        typeof window === "undefined" ? "" : window.location.search,
        getPending(),
      ),
    [path, ver],
  );
}

/** Opened pages as tabs under the main menu. Every page you visit stays here until you close it. */
export function OpenTabsBar() {
  const c = useCloud();
  const nav = useNavigate();
  const tabs = useOpenTabs();
  const target = useCurrentTarget();
  const uid = c.userId ?? "local";

  useEffect(() => {
    hydrateTabs(uid);
    if (target.to === "/login" || target.to === "/") return;
    openTabEntry({
      key: target.key,
      to: target.to,
      tab: target.tab,
      label: labelFor(MENU_ITEMS, target.to, target.tab),
    });
  }, [uid, target.key, target.to, target.tab]);

  const go = (t: Pick<OpenTab, "to" | "tab">) =>
    goTo((o) => nav({ to: o.to as never }), t.to, t.tab);
  const close = (t: OpenTab) => {
    const next = closeTabEntry(t.key, target.key);
    if (next) go(next);
  };

  return (
    <div className="hidden border-b border-border bg-card px-3 pt-1.5 md:block lg:px-5">
      <div
        className="flex items-end gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="Open pages"
        role="tablist"
      >
        {tabs.map((t) => {
          const on = t.key === target.key;
          return (
            <div
              key={t.key}
              onAuxClick={(e) => {
                if (e.button === 1 && t.key !== "/") {
                  e.preventDefault();
                  close(t);
                }
              }}
              className={`-mb-px flex shrink-0 items-center rounded-t-lg border text-[15px] font-medium transition-colors ${
                on
                  ? "border-border border-b-background bg-background text-indigo-700"
                  : "border-transparent bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={on}
                title={t.label}
                onClick={() => go(t)}
                className={`max-w-56 truncate py-2 pl-4 ${t.key === "/" ? "pr-4" : "pr-2"}`}
              >
                {t.label}
              </button>
              {t.key !== "/" && (
                <button
                  type="button"
                  aria-label={`Close ${t.label}`}
                  title="Close"
                  onClick={() => close(t)}
                  className="mr-2 rounded p-0.5 text-slate-500 transition-colors hover:bg-slate-300/70 hover:text-slate-800"
                >
                  <Icon n="x" size={14} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
