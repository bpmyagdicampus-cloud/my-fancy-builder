import { useEffect, useMemo, useState } from "react";
import { selectActiveNotices } from "@/lib/data/notices";
import { useCloud } from "@/lib/cloud";
import * as C from "@/lib/campus";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type NoticeType = "general" | "urgent" | "holiday";
/** Who sees the notice: everyone, people of chosen department(s), or student (class representative) accounts. */
export type NoticeAudience = "all" | "department" | "students";

export type PopupNotice = {
  id: string;
  title: string;
  content: string;
  notice_type: NoticeType;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  /** missing on notices written before docs/popup_notices_audience.sql was run: treated as "all" */
  audience?: NoticeAudience | null;
  department_ids?: string[] | null;
};

export const NOTICE_META: Record<
  NoticeType,
  { label: string; icon: string; badge: string; bar: string; grad: string }
> = {
  general: {
    label: "सामान्य सूचना",
    icon: "📢",
    badge: "bg-primary/10 text-primary border-primary/30",
    bar: "border-primary/40",
    grad: "from-indigo-600 via-violet-600 to-fuchsia-600",
  },
  urgent: {
    label: "जरुरी सूचना",
    icon: "🚨",
    badge: "bg-destructive/10 text-destructive border-destructive/40",
    bar: "border-destructive/50",
    grad: "from-red-600 via-rose-600 to-orange-500",
  },
  holiday: {
    label: "बिदा सम्बन्धी",
    icon: "🏖️",
    badge: "bg-emerald-500/10 text-emerald-700 border-emerald-500/40 dark:text-emerald-300",
    bar: "border-emerald-500/50",
    grad: "from-emerald-600 via-teal-600 to-sky-600",
  },
};

export const noticeMeta = (t: string) => NOTICE_META[(t as NoticeType) in NOTICE_META ? (t as NoticeType) : "general"];

export const AUDIENCE_META: Record<NoticeAudience, { label: string; icon: string }> = {
  all: { label: "सबैका लागि", icon: "👥" },
  department: { label: "निश्चित विभागका लागि", icon: "🏢" },
  students: { label: "विद्यार्थीका लागि", icon: "🎓" },
};

/** Short text saying who a notice is for, e.g. "🏢 विभाग: Management, Education". */
export function audienceText(
  n: { audience?: NoticeAudience | null; department_ids?: string[] | null },
  departments: { id: string; name: string }[] = [],
): string {
  const a: NoticeAudience = n.audience && n.audience in AUDIENCE_META ? n.audience : "all";
  if (a === "department") {
    const names = (n.department_ids ?? [])
      .map((id) => departments.find((d) => d.id === id)?.name)
      .filter(Boolean);
    return `${AUDIENCE_META.department.icon} विभाग: ${names.length ? names.join(", ") : "छानिएका विभाग"}`;
  }
  return `${AUDIENCE_META[a].icon} ${AUDIENCE_META[a].label}`;
}

const legacyKey = (id: string) => `dismissed_notice_${id}`;
const key = (userId: string, id: string) => `dismissed_notice_${userId}_${id}`;

function wasDismissed(userId: string, id: string) {
  try {
    return localStorage.getItem(key(userId, id)) === "1" || localStorage.getItem(legacyKey(id)) === "1";
  } catch {
    return false;
  }
}

type ViewerContext = {
  userId: string;
  roles: string[];
  dept: string;
  departments: { id: string; name: string }[];
  heads: { user_id: string; department_id: string }[];
};

/** True when this signed-in person is one of the notice's intended readers. */
function visibleTo(n: PopupNotice, v: ViewerContext): boolean {
  const a = n.audience ?? "all";
  if (a === "students") return v.roles.includes("student");
  if (a === "department") {
    const ids = n.department_ids ?? [];
    if (!ids.length) return false;
    const mine = v.dept.trim().toLowerCase();
    const byProfile = !!mine && v.departments.some((d) => ids.includes(d.id) && d.name.trim().toLowerCase() === mine);
    const asHead = v.heads.some((h) => h.user_id === v.userId && ids.includes(h.department_id));
    return byProfile || asHead;
  }
  return true;
}

/** The notice card itself (also used for the admin's preview). */
export function NoticeDialog({
  notice,
  open,
  onClose,
  more = 0,
  audience,
}: {
  notice: Pick<PopupNotice, "title" | "content" | "notice_type"> & { created_at?: string };
  open: boolean;
  onClose: () => void;
  /** how many further notices are waiting after this one */
  more?: number;
  audience?: string;
}) {
  const meta = noticeMeta(notice.notice_type);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] gap-0 overflow-hidden border-0 p-0 text-white shadow-2xl sm:max-w-lg sm:rounded-2xl">
        <div className={`relative overflow-hidden bg-gradient-to-br ${meta.grad} px-6 pb-6 pt-7`}>
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full bg-white/15 blur-2xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-16 -left-10 size-40 rounded-full bg-white/10 blur-2xl" />
          <DialogHeader className="relative text-left">
            <div className="flex items-center gap-3 pr-6">
              <span
                aria-hidden="true"
                className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/20 text-3xl shadow-inner ring-1 ring-white/40"
              >
                {meta.icon}
              </span>
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold tracking-wide ring-1 ring-white/30">
                {meta.label}
              </span>
            </div>
            <DialogTitle className="mt-3 break-words text-2xl font-extrabold leading-snug text-white">
              {notice.title}
            </DialogTitle>
            <DialogDescription className="sr-only">पप-अप सूचना · Popup notice</DialogDescription>
          </DialogHeader>
        </div>

        <div className="max-h-[45vh] overflow-y-auto bg-background px-6 py-5 text-foreground">
          <div className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{notice.content}</div>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {audience && (
              <span className="rounded-full border border-border bg-muted/60 px-2.5 py-0.5 font-semibold">{audience}</span>
            )}
            {notice.created_at && <span>{new Date(notice.created_at).toLocaleDateString()}</span>}
            {more > 0 && <span className="font-semibold text-primary">+ {more} थप सूचना बाँकी</span>}
          </div>
        </div>

        <DialogFooter className="bg-background px-6 pb-5 pt-1">
          <button type="button" className="btn w-full" onClick={onClose} autoFocus>
            {more > 0 ? "बुझें · अर्को सूचना →" : "बुझें / बन्द गर्नुहोस्"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Shown in the middle of the screen only AFTER sign-in, and only for notices meant for this person
 * (everyone, the person's department, or students). Newest first; each is shown once per person on a device.
 */
export function GlobalNoticeModal() {
  const cl = useCloud();
  const lk = C.useLookup();
  const [list, setList] = useState<PopupNotice[]>([]);
  const [tick, setTick] = useState(0);
  const userId = cl.status === "ready" ? cl.userId : null;

  useEffect(() => {
    if (!userId) {
      setList([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await selectActiveNotices();
        if (cancelled || error) return;
        setList((data ?? []) as PopupNotice[]);
      } catch {
        // a notice must never break the app
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // wait until the department list has been tried, so a department notice is not skipped or shown late
  const lookupDone = lk.ready || lk.failed;

  const queue = useMemo(() => {
    if (!userId || !lookupDone) return [];
    const viewer: ViewerContext = {
      userId,
      roles: cl.roles,
      dept: cl.me?.dept ?? "",
      departments: lk.departments,
      heads: lk.heads,
    };
    return list.filter((n) => visibleTo(n, viewer) && !wasDismissed(userId, n.id));
    // `tick` makes the list re-filter after a notice is closed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, userId, lookupDone, lk.departments, lk.heads, cl.roles, cl.me?.dept, tick]);

  const current = queue[0];
  if (!userId || !current) return null;

  const close = () => {
    try {
      localStorage.setItem(key(userId, current.id), "1");
    } catch {
      /* storage unavailable — just close */
    }
    setTick((t) => t + 1);
  };

  return (
    <NoticeDialog
      key={current.id}
      notice={current}
      open
      onClose={close}
      more={queue.length - 1}
      audience={audienceText(current, lk.departments)}
    />
  );
}
