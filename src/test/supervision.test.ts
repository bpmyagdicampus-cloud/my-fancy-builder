import { beforeEach, describe, expect, it, vi } from "vitest";
const { rows, fail } = vi.hoisted(() => ({ rows: {} as Record<string, any[]>, fail: { value: false } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  rows[table] ??= [];
  const filters: [string, unknown][] = [];
  let action = "read"; let patch: any; let duplicates = false;
  const builder: any = {
    select: () => builder, order: () => builder,
    eq: (key: string, value: unknown) => { filters.push([key, value]); return builder; },
    is: (key: string, value: unknown) => { filters.push([key, value]); return builder; },
    insert: (value: any) => { action = "insert"; patch = value; return builder; },
    update: (value: any) => { action = "update"; patch = value; return builder; },
    upsert: (value: any, options: any) => { action = "upsert"; patch = value; duplicates = options.ignoreDuplicates; return builder; },
    single: () => builder,
    then: (resolve: any) => {
      if (fail.value) return Promise.resolve({ data: null, error: { message: "Permission denied" } }).then(resolve);
      if (action === "insert" || action === "upsert") for (const value of Array.isArray(patch) ? patch : [patch]) {
        const old = rows[table]?.find(r => r.id === value.id && r.department_id === value.department_id && r.academic_year === value.academic_year);
        if (!old) rows[table]?.push({ deleted_at: null, ...value });
        else if (!duplicates) Object.assign(old, value);
      }
      const selected = rows[table]?.filter(r => filters.every(([key, value]) => r[key] === value)) ?? [];
      if (action === "update") selected.forEach(r => Object.assign(r, patch));
      return Promise.resolve({ data: selected, error: action === "update" && !selected.length ? { message: "No row" } : null }).then(resolve);
    },
  };
  return builder;
} } }));
import { importLegacySupervision, loadSupervision, readLegacySupervision, removeSupervisionRecord, writeSupervisionRecord, type SupervisionData } from "@/lib/supervision";
const legacy = { logs: [{ id: "obs-1", deptId: "dept-a", year: "2083", topic: "Accounting" }], reviews: { "teacher-7": { teacherId: "teacher", month: "7", remarks: "Good", status: "reviewed", updatedAt: "2083-07-01" } }, meetings: [{ id: "meet-1", deptId: "dept-a", year: "2083", title: "Department meeting", decisions: "Continue" }] } as unknown as SupervisionData;
beforeEach(() => { Object.keys(rows).forEach(k => delete rows[k]); localStorage.clear(); fail.value = false; });
describe("Department Cloud records", () => {
  it("reads all three record types across accounts by department and year, not creator", async () => {
    await importLegacySupervision("dept-a", "2083", legacy);
    const records = await loadSupervision("dept-a", "2083");
    expect(records.logs[0]?.topic).toBe("Accounting");
    expect(records.reviews["teacher-7"]?.remarks).toBe("Good");
    expect(records.meetings[0]?.decisions).toBe("Continue");
    expect((await loadSupervision("dept-b", "2083")).logs).toEqual([]);
    expect((await loadSupervision("dept-a", "2082")).meetings).toEqual([]);
  });
  it("imports missing local records without overwriting settled shared records or deleting originals", async () => {
    localStorage.setItem("shikshak-dept-meetings-dept-a-2083", JSON.stringify(legacy.meetings));
    await importLegacySupervision("dept-a", "2083", legacy);
    await writeSupervisionRecord("dept_meetings", "dept-a", "2083", "meet-1", { ...legacy.meetings[0], decisions: "Updated by new head" }, true);
    await importLegacySupervision("dept-a", "2083", readLegacySupervision("dept-a", "2083"));
    expect((await loadSupervision("dept-a", "2083")).meetings[0]?.decisions).toBe("Updated by new head");
    expect(localStorage.getItem("shikshak-dept-meetings-dept-a-2083")).toBe(JSON.stringify(legacy.meetings));
  });
  it("does not resurrect deleted observations and meetings from stale device copies", async () => {
    await importLegacySupervision("dept-a", "2083", legacy);
    await removeSupervisionRecord("dept_supervision_logs", "dept-a", "2083", "obs-1");
    await removeSupervisionRecord("dept_meetings", "dept-a", "2083", "meet-1");
    await importLegacySupervision("dept-a", "2083", legacy);
    const records = await loadSupervision("dept-a", "2083");
    expect(records.logs).toEqual([]); expect(records.meetings).toEqual([]);
    await expect(writeSupervisionRecord("dept_meetings", "dept-a", "2083", "meet-1", legacy.meetings[0], true)).rejects.toThrow("No row");
  });
  it("surfaces failed saves instead of reporting success", async () => {
    fail.value = true;
    await expect(writeSupervisionRecord("dept_meetings", "dept-a", "2083", "meet-1", legacy.meetings[0], false)).rejects.toThrow("Permission denied");
    expect(rows["dept_meetings"]).toEqual([]);
  });
  it("preserves malformed local data and refuses cross-department imports", () => {
    const key = "shikshak-dept-meetings-dept-a-2083";
    localStorage.setItem(key, '{bad');
    expect(() => readLegacySupervision("dept-a", "2083")).toThrow();
    expect(localStorage.getItem(key)).toBe('{bad');
    localStorage.setItem(key, JSON.stringify([{ id: "other", deptId: "dept-b", year: "2083" }]));
    expect(() => readLegacySupervision("dept-a", "2083")).toThrow("विभाग वा वर्ष मिलेन");
  });
});
