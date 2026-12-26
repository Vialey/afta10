// Opening hours and order options for real shops. Pure functions (tested); times are St. Vincent time.
import { isOpenAt, statusLabel } from "./hours";
import type { DayHours, Fulfilment, WeeklyHours } from "./types";

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** Reads the saved JSON. Anything unreadable counts as "open 24 hours", so a bad value never hides a shop. */
export function parseHours(json: string | null | undefined): WeeklyHours {
  try {
    const v: unknown = JSON.parse(json ?? "");
    if (v === "always") return "always";
    if (Array.isArray(v) && v.length === 7) {
      const days = v.map((d): DayHours | null =>
        d && typeof d === "object" && Number.isInteger(d.open) && Number.isInteger(d.close) && d.open >= 0 && d.open < 1440 && d.close > d.open && d.close <= d.open + 1440
          ? { open: d.open, close: d.close }
          : null,
      );
      return days;
    }
  } catch {
    /* fall through */
  }
  return "always";
}

/** "21:30" → 1290. Returns null for anything else. */
export function timeToMinutes(t: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/** 1290 → "21:30" (for time inputs). Times after midnight wrap round. */
export const minutesToTime = (m: number) => {
  const x = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};

/**
 * One day's hours from the form. A closing time at or before the opening time means "after midnight"
 * (8 p.m. to 3 a.m.); the same time for both means open around the clock from that time.
 */
export function dayFromForm(open: string, close: string): DayHours | { error: string } {
  const o = timeToMinutes(open);
  const c = timeToMinutes(close);
  if (o == null || c == null) return { error: "Enter an opening and a closing time." };
  return { open: o, close: c > o ? c : c + 1440 };
}

export interface ShopSettings {
  hours: WeeklyHours;
  offersDelivery: boolean;
  offersPickup: boolean;
  paused: boolean;
}

/** The settings saved on a shop's profile. */
export const shopSettings = (profile: { hours: string; offersDelivery: boolean; offersPickup: boolean; paused: boolean }): ShopSettings => ({
  hours: parseHours(profile.hours),
  offersDelivery: profile.offersDelivery,
  offersPickup: profile.offersPickup,
  paused: profile.paused,
});

export interface Availability {
  /** Can take an order right now. */
  open: boolean;
  /** "Open 24 hours", "Open · closes 2 a.m.", "Closed · opens 9 p.m.", "Not taking orders right now". */
  label: string;
  offers: Fulfilment[];
}

export function availability(shop: ShopSettings, at: Date): Availability {
  const offers: Fulfilment[] = [...(shop.offersDelivery ? (["delivery"] as const) : []), ...(shop.offersPickup ? (["pickup"] as const) : [])];
  if (shop.paused) return { open: false, label: "Not taking orders right now", offers };
  return { open: isOpenAt(shop, at), label: statusLabel(shop, at), offers };
}

/** "Delivery and pickup", "Pickup only", "Delivery only". */
export const offersLabel = (offers: Fulfilment[]) =>
  offers.length === 2 ? "Delivery and pickup" : offers[0] === "pickup" ? "Pickup only" : offers[0] === "delivery" ? "Delivery only" : "Not taking orders";
