import type { Vendor } from "./types";

/** St. Vincent and the Grenadines: UTC-4 all year (no daylight saving). */
export const TIME_ZONE = "America/St_Vincent";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Day of week (0 = Sunday) and minutes after midnight, in St. Vincent time. */
export function localParts(at: Date): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { day: DAYS.indexOf(get("weekday")), minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

/** Works for sample shops and real shops: only the opening hours are needed. */
export function isOpenAt(vendor: Pick<Vendor, "hours">, at: Date): boolean {
  if (vendor.hours === "always") return true;
  const { day, minutes } = localParts(at);
  const today = vendor.hours[day];
  if (today && minutes >= today.open && minutes < today.close) return true;
  // Still inside yesterday's hours that run past midnight?
  const yesterday = vendor.hours[(day + 6) % 7];
  return !!yesterday && yesterday.close > 1440 && minutes + 1440 < yesterday.close;
}

/** "11:40 p.m.", "2 a.m.", "midnight" */
export function formatMinutes(m: number): string {
  const mins = ((m % 1440) + 1440) % 1440;
  if (mins === 0) return "midnight";
  const hh = Math.floor(mins / 60);
  const mm = mins % 60;
  return `${hh % 12 || 12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${hh < 12 ? "a.m." : "p.m."}`;
}

export function statusLabel(vendor: Pick<Vendor, "hours">, at: Date): string {
  if (vendor.hours === "always") return "Open 24 hours";
  const { day, minutes } = localParts(at);
  if (isOpenAt(vendor, at)) {
    const today = vendor.hours[day];
    const yesterday = vendor.hours[(day + 6) % 7];
    const close = today && minutes >= today.open && minutes < today.close ? today.close : yesterday!.close;
    return `Open · closes ${formatMinutes(close)}`;
  }
  const today = vendor.hours[day];
  if (today && minutes < today.open) return `Closed · opens ${formatMinutes(today.open)}`;
  for (let i = 1; i <= 7; i++) {
    const next = vendor.hours[(day + i) % 7];
    if (next) return `Closed · opens ${i === 1 ? "" : DAYS[(day + i) % 7] + " "}${formatMinutes(next.open)}`;
  }
  return "Closed";
}

/** A Date for "today at this St. Vincent clock time". Used by the demo time bar. */
export function atLocalTime(minutes: number, base = new Date()): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(base); // YYYY-MM-DD
  const [y, mo, d] = ymd.split("-").map(Number);
  // Midnight in St. Vincent is 04:00 UTC.
  return new Date(Date.UTC(y, mo - 1, d, 4, 0) + minutes * 60_000);
}
