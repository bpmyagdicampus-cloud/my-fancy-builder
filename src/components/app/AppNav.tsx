import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { getLoadError, setEditGuard, useTeacher } from "@/lib/store";
import {
  getCloudState,
  isStaff,
  listUnsaved,
  openTeacher,
  resolveConflict,
  retryNow,
  useCloud,
} from "@/lib/cloud";
import { Avatar } from "@/components/app/auth";
import { activeYear, currentYear, isPast } from "@/lib/years";
import { fmtBs, todayBs } from "@/lib/bs";
import { Icon, useShell, type SubMenuItem } from "@/components/app/Shell";
import { OpenTabsBar, useCurrentTarget } from "@/components/app/OpenTabsBar";
import { goTo } from "@/lib/open-tabs";

const SAVE_LABEL: Record<string, string> = {
  dirty: "Saving…",
  saving: "Syncing…",
  saved: "Saved ✓",
  error: "Offline ☁️",
  conflict: "Conflict ⚠",
};

/** The list that hangs under a menu. Items of one kind sit under a small heading (`group`). */
function SubMenuList({
  subs,
  current,
  onPick,
}: {
  subs: SubMenuItem[];
  current: { to: string; tab?: string };
  onPick: (s: SubMenuItem) => void;
}) {
  return (
    <div className="max-h-[calc(100vh-9rem)] overflow-y-auto overflow-x-hidden rounded-lg border border-border bg-card text-foreground shadow-xl">
      {subs.map((sub, i) => {
        const on = current.to === sub.to && (sub.tab ? current.tab === sub.tab : true);
        return (
          <div key={`${sub.to}#${sub.tab ?? ""}-${i}`}>
            {sub.group && (
              <div className="border-b border-border bg-muted/70 px-4 py-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                {sub.group}
              </div>
            )}
            <button
              type="button"
              onClick={() => onPick(sub)}
              className={`block w-full border-b border-border px-4 py-2.5 text-left last:border-b-0 hover:bg-muted ${
                on ? "bg-secondary" : ""
              }`}
            >
              <span
                className={`block text-sm font-semibold ${on ? "text-primary" : "text-foreground"}`}
              >
                {sub.labelEn}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

/**
 * A link whose sub-menus hang below it: on mouse-over, keyboard focus or click. On a phone or tablet the first touch opens
 * the hanging menu and a second touch opens the page itself (same behaviour as the main menu bar).
 */
function HangLink({
  to,
  subs,
  current,
  onPick,
  className,
  title,
  children,
}: {
  to: string;
  subs?: SubMenuItem[];
  current: { to: string; tab?: string };
  onPick: (s: SubMenuItem) => void;
  className?: string;
  title?: string;
  children: React.ReactNode;
}) {
  const path = useRouterState({ select: (st) => st.location.pathname });
  const [open, setOpen] = useState(false);
  const press = useRef<{ touch: boolean; wasOpen: boolean } | null>(null);
  const hasSubs = !!subs && subs.length > 0;
  useEffect(() => setOpen(false), [path]);
  return (
    <div
      className="relative shrink-0"
      onMouseEnter={() => hasSubs && setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => hasSubs && setOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <Link
        to={to}
        title={title}
        className={className}
        aria-haspopup={hasSubs || undefined}
        aria-expanded={hasSubs ? open : undefined}
        onPointerDown={(e) => {
          press.current = { touch: e.pointerType === "touch", wasOpen: open };
        }}
        onClick={(e) => {
          const p = press.current;
          press.current = null;
          if (hasSubs && p?.touch && !p.wasOpen) {
            e.preventDefault();
            setOpen(true);
            return;
          }
          setOpen(false);
        }}
      >
        {children}
      </Link>
      {open && hasSubs && (
        <div className="absolute right-0 top-full z-50 w-max min-w-60 max-w-80 pt-1">
          <SubMenuList
            subs={subs!}
            current={current}
            onPick={(sub) => {
              setOpen(false);
              onPick(sub);
            }}
          />
        </div>
      )}
    </div>
  );
}

export function AppNav() {
  const { profile, data } = useTeacher();
  const c = useCloud();
  const nav = useNavigate();
  const { items, active } = useShell();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [err, setErr] = useState<string | null>(null);
  const [menuTo, setMenuTo] = useState<string | null>(null);
  const [menuSearch, setMenuSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const current = useCurrentTarget();
  /** Remembers how a main-menu item was pressed, so a first touch on a phone/tablet opens its sub-menu instead of leaving the page. */
  const press = useRef<{ to: string; touch: boolean; wasOpen: boolean } | null>(null);

  useEffect(() => {
    setErr(getLoadError());
  }, [profile?.id]);

  useEffect(() => {
    setMenuTo(null);
    setSearchFocused(false);
  }, [path]);

  useEffect(() => {
    setEditGuard((d) => {
      const cs = getCloudState();
      const signed = cs.status === "ready" && !!cs.userId;
      const isAdmin = signed ? cs.roles.includes("admin") : cs.localMode;
      if (isAdmin) return null;
      const cloudActive = cs.yearsReady ? cs.activeYear?.name : null;
      if (isPast(d, cloudActive)) {
        const act = activeYear(d, cloudActive);
        return `यो शैक्षिक वर्ष हेर्न मात्र मिल्छ (View only)। अघिल्लो वर्षमा बाँकी काम गर्नुपरेमा Admin बाट यस वर्षलाई Active बनाउन लगाउनुहोस्।${
          act ? ` (सक्रिय वर्ष: ${act.name})` : ""
        }\n\nThis academic year is view-only. Only the active academic year can be edited.`;
      }
      return null;
    });
    return () => setEditGuard(null);
  }, []);

  if (path === "/login") return null;

  const signedIn = c.status === "ready" && !!c.userId;
  const staff = signedIn && isStaff(c.roles);
  const isAdmin = signedIn ? c.roles.includes("admin") : c.localMode;
  const viewingOther = signedIn && !!c.activeId && c.activeId !== c.userId;
  const showLinks = !signedIn || staff;
  const cloudActiveName = c.yearsReady ? c.activeYear?.name : null;
  const yr = currentYear(data);
  const actYr = activeYear(data, cloudActiveName);
  const past = isPast(data, cloudActiveName);
  const today = todayBs();

  const navigateSub = (sub: SubMenuItem) => {
    setMenuTo(null);
    setMenuSearch("");
    setSearchFocused(false);
    goTo((o) => nav({ to: o.to as any }), sub.to, sub.tab);
  };

  // Blue bar से My account र Academic years हटाइएको (avatar र FY badge बाट पहुँच रहन्छ)
  const HIDDEN_FROM_BAR = ["/account", "/years"];
  const barItems = items.filter((i) => !HIDDEN_FROM_BAR.includes(i.to));
  // सब मेनु केवल माउस मुख्य मेनुमा हुँदा मात्र खुल्छ
  const shownItem = barItems.find((i) => i.to === menuTo);

  const seenSearch = new Set<string>();
  const allSearchItems: (SubMenuItem & { parent: string })[] = items
    .flatMap((m) =>
      (m.subs ? m.subs : [{ labelNe: m.ne, labelEn: m.en, to: m.to } as SubMenuItem]).map(
        (sub) => ({
          ...sub,
          parent: m.en,
        }),
      ),
    )
    .filter((sub) => {
      const k = `${sub.to}#${sub.tab ?? ""}`;
      if (seenSearch.has(k)) return false;
      seenSearch.add(k);
      return true;
    });
  const q = menuSearch.trim().toLowerCase();
  const filteredSearch = q
    ? allSearchItems.filter(
        (sub) =>
          sub.labelNe.toLowerCase().includes(q) ||
          sub.labelEn.toLowerCase().includes(q) ||
          sub.parent.toLowerCase().includes(q),
      )
    : [];
  const accountSubs = items.find((i) => i.to === "/account")?.subs;
  const yearSubs = items.find((i) => i.to === "/years")?.subs;

  return (
    <header className="no-print sticky top-0 z-30 w-full shrink-0 border-b border-border bg-card shadow-sm">
      {c.readOnly && (
        <div className="flex flex-wrap items-center gap-2 bg-amber-400 px-3 py-1.5 text-sm font-semibold text-black md:px-5">
          <span>
            👁 {profile?.name || "शिक्षक"} को डायरी हेर्दै · पढ्ने मात्र (केही परिवर्तन सेभ हुँदैन; नोट र रिमाइन्डर देखिँदैनन्)
          </span>
          <button
            type="button"
            className="rounded-md bg-black px-2.5 py-0.5 text-white"
            onClick={async () => {
              try {
                if (c.userId) await openTeacher(c.userId);
                void nav({ to: "/reports", search: { tab: "teachers" } });
              } catch (e: any) {
                setErr(e?.message || "Failed");
              }
            }}
          >
            ← आफ्नो डायरीमा फर्कनुहोस्
          </button>
        </div>
      )}
      {/* Top Tier: Campus Name & Address (Desktop), Quick Menu Search & User Account (No install button after login, no toggle button) */}
      <div className="flex items-center gap-2 px-3 py-1.5 sm:gap-2.5 md:px-5">
        {/* Mobile Logo & Title */}
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2 leading-none text-primary md:hidden"
        >
          <img
            src="/icon-192.png"
            alt="शिक्षक डायरी"
            className="h-8 w-8 shrink-0 rounded-lg shadow-sm"
          />
          <div className="whitespace-nowrap">
            <span className="block font-display text-base sm:text-lg">Shikshak Diary</span>
            <span className="block text-[10px] font-medium tracking-wide text-muted-foreground">
              Teacher's Diary
            </span>
          </div>
        </Link>

        {/* Desktop Brand & Campus Display on Left */}
        <div className="hidden min-w-0 items-center gap-2.5 md:flex">
          <Link to="/" className="flex shrink-0 items-center gap-2 text-primary">
            <img
              src="/icon-192.png"
              alt="शिक्षक डायरी"
              className="h-8 w-8 shrink-0 rounded-lg shadow-sm"
            />
            <span className="font-display text-lg tracking-wide text-primary">Shikshak Diary</span>
          </Link>
          <span className="text-muted-foreground/50">|</span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-secondary/70 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-primary">
            <span>🏛️</span>
            <span className="max-w-64 truncate">{profile?.campus || "MYAGDI MULTIPLE CAMPUS"}</span>
          </span>
          {profile?.address && (
            <span className="hidden truncate text-xs font-medium text-muted-foreground lg:inline">
              📍 {profile.address}
            </span>
          )}
          <span className="hidden items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-1 text-xs font-medium text-muted-foreground xl:inline-flex">
            🗓️ {fmtBs(today)}
          </span>
        </div>

        <div className="flex-1" />

        {/* Desktop Quick Menu Search */}
        <div className="relative hidden w-48 lg:block xl:w-56">
          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs">
            <Icon n="search" size={14} />
            <input
              type="search"
              placeholder="Search menu · मेनु खोज्नुहोस्..."
              className="w-full bg-transparent text-xs outline-none"
              value={menuSearch}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setMenuSearch(e.target.value)}
            />
          </div>
          {searchFocused && filteredSearch.length > 0 && (
            <div className="absolute left-0 right-0 top-9 z-50 max-h-64 overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-xl">
              {filteredSearch.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onMouseDown={() => navigateSub(s)}
                  className="flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left text-xs transition hover:bg-secondary"
                >
                  <span className="font-semibold text-foreground">{s.labelEn}</span>
                  <span className="text-[11px] text-muted-foreground">{s.parent}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {showLinks && profile && yr && (
          <HangLink
            to="/years"
            subs={yearSubs}
            current={current}
            onPick={navigateSub}
            className={`block whitespace-nowrap ${
              past
                ? "chip !border-destructive !text-destructive font-semibold"
                : "chip !border-primary/40 !text-primary font-semibold"
            }`}
            title="Academic year · शैक्षिक वर्ष परिवर्तन वा व्यवस्थापन गर्नुहोस्"
          >
            📅 FY {yr.name}
            {past ? (
              <span className="hidden sm:inline">{isAdmin ? " · inactive" : " · view only"}</span>
            ) : (
              ""
            )}
          </HangLink>
        )}

        {staff && c.save !== "idle" && (
          <span
            className={`chip shrink-0 whitespace-nowrap ${
              c.save === "conflict"
                ? "!border-destructive !text-destructive"
                : c.save === "error"
                  ? "!border-primary/40 !text-primary"
                  : ""
            }`}
            title={
              c.save === "error"
                ? "अफलाइनमा यस डिभाइसमा सुरक्षित छ, इन्टरनेट जोडिएपछि स्वतः क्लाउडमा सर्छ"
                : undefined
            }
          >
            {SAVE_LABEL[c.save]}
          </span>
        )}

        {signedIn ? (
          <HangLink
            to="/account"
            subs={accountSubs}
            current={current}
            onPick={navigateSub}
            className="flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-background py-0.5 pl-0.5 pr-1 sm:pr-3 text-xs font-semibold shadow-sm transition hover:bg-muted"
            title="My account & Sign out · मेरो खाता र बाहिरिनुहोस्"
          >
            <Avatar name={c.me?.name} path={c.me?.avatar_path} size={28} />
            <span className="hidden max-w-36 truncate sm:inline">{c.me?.name || c.email}</span>
          </HangLink>
        ) : (
          <Link
            to="/login"
            className="btn-soft shrink-0 whitespace-nowrap !min-h-8 !px-3 !py-1 text-xs"
          >
            Sign in
          </Link>
        )}
      </div>

      {/* Second Tier (Desktop Only): Clean Horizontal Menu Bar with Dropdown Sub-Menus */}
      {showLinks && (
        <nav
          className="hidden border-t border-primary/20 bg-primary text-primary-foreground md:block"
          aria-label="Main navigation"
        >
          <div className="flex flex-wrap items-center gap-1 px-3 py-2 lg:gap-1.5 lg:px-5">
            {barItems.map((item, idx) => {
              const isOn = active(item.to);
              const hasSubs = !!item.subs && item.subs.length > 0;
              const displayEn = item.en.toLowerCase().includes("student quality") ? "SQC" : item.en;
              const isShown = shownItem?.to === item.to && hasSubs;
              return (
                <div
                  key={item.to}
                  className="relative shrink-0"
                  onMouseEnter={() => hasSubs && setMenuTo(item.to)}
                  onMouseLeave={() => setMenuTo(null)}
                  onFocus={() => hasSubs && setMenuTo(item.to)}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setMenuTo(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setMenuTo(null);
                  }}
                >
                  <Link
                    to={item.to}
                    onPointerDown={(e) => {
                      press.current = {
                        to: item.to,
                        touch: e.pointerType === "touch",
                        wasOpen: menuTo === item.to,
                      };
                    }}
                    onClick={(e) => {
                      const p = press.current;
                      press.current = null;
                      // First touch on an item that has sub-menus: show them; a second touch opens the page itself.
                      if (hasSubs && p?.to === item.to && p.touch && !p.wasOpen) {
                        e.preventDefault();
                        setMenuTo(item.to);
                        return;
                      }
                      setMenuTo(null);
                    }}
                    aria-haspopup={hasSubs || undefined}
                    aria-expanded={hasSubs ? isShown : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13.5px] font-bold uppercase tracking-wide transition lg:px-3.5 lg:text-[15px] ${
                      isOn
                        ? "bg-white text-primary shadow-sm"
                        : "text-primary-foreground hover:bg-white/15 hover:text-white"
                    }`}
                    title={item.en}
                  >
                    <Icon n={item.icon} size={16} />
                    <span className="whitespace-nowrap">{displayEn}</span>
                    {hasSubs && <Icon n="chevDown" size={13} />}
                  </Link>

                  {isShown && (
                    <div
                      className={`absolute top-full z-50 w-max min-w-64 max-w-80 pt-1 ${idx >= barItems.length - 2 ? "right-0" : "left-0"}`}
                    >
                      <SubMenuList subs={item.subs!} current={current} onPick={navigateSub} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>
      )}

      {showLinks && barItems.length > 0 && <OpenTabsBar />}

      {showLinks && profile && past && (
        <div className="bg-accent px-4 py-1 text-center text-xs font-medium text-accent-foreground">
          {isAdmin ? (
            <>
              तपाइँ अघिल्लो/निष्क्रिय शैक्षिक वर्ष ({yr?.name}) मा हुनुहुन्छ। सबै शिक्षकका लागि यसमा काम गर्न मिल्ने
              बनाउन{" "}
              <Link to="/years" className="underline font-bold">
                Academic years
              </Link>{" "}
              मा गएर Active गर्नुहोस्।
            </>
          ) : (
            <>
              तपाइँ अघिल्लो शैक्षिक वर्ष ({yr?.name}) हेर्दै हुनुहुन्छ (View only · हेर्न मात्र मिल्ने)। काम गर्न{" "}
              <Link to="/years" className="underline font-bold">
                सक्रिय वर्ष ({actYr?.name}) खोल्नुहोस्
              </Link>
              ।
            </>
          )}
        </div>
      )}

      {err && (
        <div className="bg-destructive px-4 py-1.5 text-center text-xs font-semibold text-destructive-foreground">
          {err}
        </div>
      )}

      {staff && c.save === "conflict" && (
        <div className="flex flex-wrap items-center justify-center gap-3 bg-destructive px-4 py-1.5 text-xs text-destructive-foreground">
          <span>{c.saveMsg} Which copy do you want to keep?</span>
          <button
            className="rounded bg-background px-2 py-0.5 font-semibold text-foreground"
            onClick={() =>
              confirm("Keep THIS device's copy and overwrite the cloud copy?") &&
              void resolveConflict("keep-mine")
            }
          >
            Keep this device's copy
          </button>
          <button
            className="rounded bg-background px-2 py-0.5 font-semibold text-foreground"
            onClick={() =>
              confirm(
                "Use the cloud copy? This device's copy will be downloaded as a file first.",
              ) && void resolveConflict("use-cloud")
            }
          >
            Use cloud copy
          </button>
        </div>
      )}

      {staff && c.save === "error" && (
        <div className="flex flex-wrap items-center justify-center gap-3 bg-secondary px-4 py-1 text-xs font-medium text-secondary-foreground">
          <span>
            ☁️ अफलाइन सुरक्षा: तपाईंको काम यस मोबाइल/कम्प्युटरको स्पेसमा सुरक्षित छ। इन्टरनेट जोडिएपछि स्वतः
            क्लाउडमा सर्नेछ।
          </span>
          <button
            className="rounded border border-border bg-card px-2.5 py-0.5 font-semibold text-primary shadow-sm"
            onClick={() => void retryNow()}
          >
            Sync now · अहिले सिंक गर्नुहोस्
          </button>
        </div>
      )}

      {staff && listUnsaved(c.userId).length > 0 && (
        <div className="bg-accent px-4 py-1 text-center text-xs font-medium text-accent-foreground">
          A copy of earlier UNSAVED work is stored on this device.{" "}
          <Link to="/account" className="underline">
            Open My account
          </Link>{" "}
          to download or delete it.
        </div>
      )}
    </header>
  );
}
