// Sales statistics for a vendor over a date range, in St. Vincent time (UTC-4, no daylight saving).
// Pure functions: the page loads orders from the database and passes them in.

export interface StatOrder {
  placedAt: Date;
  /** Only "completed" orders count as sales; open orders (placed, accepted, ready) are ignored. */
  status: "placed" | "accepted" | "ready" | "completed" | "cancelled" | "refunded";
  subtotalCents: number;
  items: { name: string; qty: number; priceCents: number }[];
}

export interface DateRange {
  /** inclusive, YYYY-MM-DD in St. Vincent time */
  from: string;
  /** inclusive, YYYY-MM-DD in St. Vincent time */
  to: string;
}

const SV_OFFSET_MS = 4 * 3_600_000; // midnight in St. Vincent is 04:00 UTC

/** Start of a St. Vincent calendar day as a UTC Date. */
export function dayStart(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + SV_OFFSET_MS);
}

/** St. Vincent calendar date (YYYY-MM-DD) of an instant. */
export function svDate(at: Date): string {
  return new Date(at.getTime() - SV_OFFSET_MS).toISOString().slice(0, 10);
}

export const svHour = (at: Date) => new Date(at.getTime() - SV_OFFSET_MS).getUTCHours();

export function addDays(ymd: string, days: number): string {
  return svDate(new Date(dayStart(ymd).getTime() + days * 86_400_000));
}

/** The UTC instants covering the whole range: [start, end). */
export function rangeBounds(r: DateRange): { start: Date; end: Date } {
  return { start: dayStart(r.from), end: dayStart(addDays(r.to, 1)) };
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** Reads ?from=&to= safely; falls back to the last 30 days. Swaps them if reversed; caps at 2 years. */
export function parseRange(from: string | undefined, to: string | undefined, today: string): DateRange {
  let f = from && YMD.test(from) ? from : addDays(today, -29);
  let t = to && YMD.test(to) ? to : today;
  if (f > t) [f, t] = [t, f];
  if (dayStart(t).getTime() - dayStart(f).getTime() > 731 * 86_400_000) f = addDays(t, -730);
  return { from: f, to: t };
}

export interface SalesStats {
  revenueCents: number;
  orders: number;
  cancelled: number;
  itemsSold: number;
  averageOrderCents: number;
  byDay: { date: string; revenueCents: number; orders: number }[];
  /** 24 buckets, St. Vincent hour of day */
  byHour: { hour: number; orders: number; revenueCents: number }[];
  topProducts: { name: string; qty: number; revenueCents: number }[];
  /** revenue change against the same-length period just before; null if there were no earlier sales */
  changeVsPrevious: number | null;
}

export function computeStats(orders: StatOrder[], range: DateRange, previous: StatOrder[] = []): SalesStats {
  const { start, end } = rangeBounds(range);
  const inRange = orders.filter((o) => o.placedAt >= start && o.placedAt < end);
  const done = inRange.filter((o) => o.status === "completed");

  const byDayMap = new Map<string, { revenueCents: number; orders: number }>();
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) byDayMap.set(d, { revenueCents: 0, orders: 0 });
  const byHour = Array.from({ length: 24 }, (_, hour) => ({ hour, orders: 0, revenueCents: 0 }));
  const products = new Map<string, { name: string; qty: number; revenueCents: number }>();

  let revenueCents = 0;
  let itemsSold = 0;
  for (const o of done) {
    revenueCents += o.subtotalCents;
    const day = byDayMap.get(svDate(o.placedAt));
    if (day) {
      day.revenueCents += o.subtotalCents;
      day.orders += 1;
    }
    const h = byHour[svHour(o.placedAt)];
    h.orders += 1;
    h.revenueCents += o.subtotalCents;
    for (const it of o.items) {
      itemsSold += it.qty;
      const p = products.get(it.name) ?? { name: it.name, qty: 0, revenueCents: 0 };
      p.qty += it.qty;
      p.revenueCents += it.qty * it.priceCents;
      products.set(it.name, p);
    }
  }

  const prevRevenue = previous.filter((o) => o.status === "completed").reduce((s, o) => s + o.subtotalCents, 0);

  return {
    revenueCents,
    orders: done.length,
    cancelled: inRange.length - done.length,
    itemsSold,
    averageOrderCents: done.length ? Math.round(revenueCents / done.length) : 0,
    byDay: [...byDayMap.entries()].map(([date, v]) => ({ date, ...v })),
    byHour,
    topProducts: [...products.values()].sort((a, b) => b.revenueCents - a.revenueCents).slice(0, 8),
    changeVsPrevious: prevRevenue ? (revenueCents - prevRevenue) / prevRevenue : null,
  };
}

/** The same-length period immediately before a range, for comparisons. */
export function previousRange(r: DateRange): DateRange {
  const days = Math.round((dayStart(r.to).getTime() - dayStart(r.from).getTime()) / 86_400_000) + 1;
  return { from: addDays(r.from, -days), to: addDays(r.from, -1) };
}
