import { describe, expect, it } from "vitest";
import { bsMonthDays, eventsOnBsDay, nepalTodayBs, shiftBsMonth, tithiFromAngle, tithiOnBsDay } from "@/lib/month-calendar";

describe("Home BS calendar rules", () => {
  it("opens Nepal's current BS month even before UTC midnight", () => {
    expect(nepalTodayBs(new Date("2026-04-13T18:30:00Z"))).toBe("2083-01-01");
  });
  it("moves forward and backward across BS year boundaries", () => {
    expect(shiftBsMonth(2083, 11, 1)).toEqual({ y: 2084, m0: 0 });
    expect(shiftBsMonth(2083, 0, -1)).toEqual({ y: 2082, m0: 11 });
  });
  it("aligns Baishakh 2083 with Tuesday and includes its 31 days", () => {
    const month = bsMonthDays(2083, 0);
    expect(month.offset).toBe(2);
    expect(month.days).toHaveLength(31);
    expect(month.days[30]?.key).toBe("2083-01-31");
  });
  it("shows events on every included day without changing existing records", () => {
    const events = [
      { id: "exam", title: "Exam", type: "Exam", from: "2083-8-1", to: "2083-8-3", desc: "Exam hall" },
      { id: "one", title: "Meeting", type: "Event", from: "2083-08-02", to: "" },
    ];
    const snapshot = JSON.stringify(events);
    expect(eventsOnBsDay(events, "2083-08-02").map((e) => e.id)).toEqual(["exam", "one"]);
    expect(eventsOnBsDay(events, "2083-08-03").map((e) => e.id)).toEqual(["exam"]);
    expect(eventsOnBsDay(events, "2083-08-04")).toEqual([]);
    expect(JSON.stringify(events)).toBe(snapshot);
  });
  it("maps full moon and new moon to the correct tithi sectors", () => {
    expect(tithiFromAngle(168)).toEqual({ index: 15, name: "पूर्णिमा", label: "शुक्ल पूर्णिमा" });
    expect(tithiFromAngle(348)).toEqual({ index: 30, name: "औंसी", label: "कृष्ण औंसी" });
    expect(tithiFromAngle(360).index).toBe(1);
    // The 2026 April 17 new moon occurs after Kathmandu sunrise.
    expect(tithiOnBsDay("2083-01-04").index).toBe(30);
  });
});