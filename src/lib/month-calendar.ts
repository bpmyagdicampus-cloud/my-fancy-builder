import { Body, MoonPhase, Observer, SearchRiseSet } from "astronomy-engine";
import { adToBs, bsKey, bsToAd, daysInBsMonth, inRange, parseBs } from "@/lib/bs";

export type CalendarEvent = {
  id: string;
  title: string;
  type: string;
  from: string;
  to?: string;
  desc?: string;
  isCloud?: boolean;
};

/** Use the date in Nepal, regardless of the device or SSR machine's timezone. */
export function nepalTodayBs(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const value = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return adToBs(new Date(value("year"), value("month") - 1, value("day"), 12));
}

export function shiftBsMonth(y: number, m0: number, delta: number) {
  const total = y * 12 + m0 + delta;
  return { y: Math.floor(total / 12), m0: ((total % 12) + 12) % 12 };
}

export function eventsOnBsDay(events: CalendarEvent[], day: string) {
  return events.filter((event) => inRange(day, event.from, event.to));
}

const TITHIS = ["प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पञ्चमी", "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी", "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी"];
export function tithiFromAngle(angle: number) {
  const index = Math.floor((((angle % 360) + 360) % 360) / 12);
  const name = index === 14 ? "पूर्णिमा" : index === 29 ? "औंसी" : TITHIS[index % 15] ?? "";
  return { index: index + 1, name, label: `${index < 15 ? "शुक्ल" : "कृष्ण"} ${name}` };
}

/** Astronomical tithi at Kathmandu sunrise, not an official festival/panchang feed. */
export function tithiOnBsDay(day: string) {
  const ad = bsToAd(day);
  const midnight = new Date(Date.UTC(ad.getFullYear(), ad.getMonth(), ad.getDate()) - 345 * 60000);
  const sunrise = SearchRiseSet(Body.Sun, new Observer(27.7172, 85.324, 1400), 1, midnight, 1);
  return tithiFromAngle(MoonPhase(sunrise?.date ?? new Date(midnight.getTime() + 6 * 3600000)));
}

export function bsMonthDays(y: number, m0: number) {
  const count = daysInBsMonth(y, m0);
  const offset = bsToAd(bsKey(y, m0, 1)).getDay();
  return {
    offset,
    days: Array.from({ length: count }, (_, i) => {
      const key = bsKey(y, m0, i + 1);
      return { key, day: i + 1, weekday: (offset + i) % 7, tithi: tithiOnBsDay(key) };
    }),
  };
}

export const currentBsMonth = (today: string) => {
  const { y, m0 } = parseBs(today);
  return { y, m0 };
};

const AD_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** AD span of a BS month for the calendar title: "Nov/Dec 2026", "Nov 2026" or "Dec 2026/Jan 2027". */
export function adMonthRange(y: number, m0: number) {
  const first = bsToAd(bsKey(y, m0, 1));
  const last = bsToAd(bsKey(y, m0, daysInBsMonth(y, m0)));
  const [fy, fm, ly, lm] = [first.getFullYear(), first.getMonth(), last.getFullYear(), last.getMonth()];
  if (fy === ly && fm === lm) return `${AD_MONTHS[fm]} ${fy}`;
  if (fy === ly) return `${AD_MONTHS[fm]}/${AD_MONTHS[lm]} ${fy}`;
  return `${AD_MONTHS[fm]} ${fy}/${AD_MONTHS[lm]} ${ly}`;
}

/** Small AD label for a calendar cell: "17", and "Dec 1" on the 1st of an AD month or the first cell of the BS month. */
export function adDayLabel(bsDay: string, firstOfBsMonth = false) {
  const ad = bsToAd(bsDay);
  return ad.getDate() === 1 || firstOfBsMonth ? `${AD_MONTHS[ad.getMonth()]} ${ad.getDate()}` : String(ad.getDate());
}
