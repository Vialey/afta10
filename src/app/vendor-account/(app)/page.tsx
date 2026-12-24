import Link from "next/link";
import { and, eq, gte, inArray, lt } from "drizzle-orm";
import { BarChart } from "@/components/charts";
import { db, orderItems, orders } from "@/db";
import { formatMinutes } from "@/lib/hours";
import { formatEC } from "@/lib/money";
import { addDays, computeStats, parseRange, previousRange, rangeBounds, svDate, type DateRange, type StatOrder } from "@/lib/stats";
import { loadVendor } from "@/lib/vendor";

export const metadata = { title: "Sales dashboard" };

async function loadOrders(vendorId: string, range: DateRange): Promise<StatOrder[]> {
  const { start, end } = rangeBounds(range);
  const rows = await db
    .select()
    .from(orders)
    .where(and(eq(orders.vendorId, vendorId), gte(orders.placedAt, start), lt(orders.placedAt, end)))
    .all();
  if (!rows.length) return [];
  const items = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, rows.map((r) => r.id)))
    .all();
  const byOrder = new Map<string, typeof items>();
  for (const i of items) byOrder.set(i.orderId, [...(byOrder.get(i.orderId) ?? []), i]);
  return rows.map((r) => ({ placedAt: r.placedAt, status: r.status, subtotalCents: r.subtotalCents, items: byOrder.get(r.id) ?? [] }));
}

const shortDate = (ymd: string) => new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export default async function VendorDashboard({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { user } = await loadVendor();
  const sp = await searchParams;
  const today = svDate(new Date());
  const range = parseRange(sp.from, sp.to, today);
  const [current, previous] = await Promise.all([loadOrders(user.id, range), loadOrders(user.id, previousRange(range))]);
  const s = computeStats(current, range, previous);
  const monthStart = today.slice(0, 8) + "01";
  const presets: [string, DateRange][] = [
    ["Last 7 days", { from: addDays(today, -6), to: today }],
    ["Last 30 days", { from: addDays(today, -29), to: today }],
    ["Last 90 days", { from: addDays(today, -89), to: today }],
    ["This month", { from: monthStart, to: today }],
  ];
  const busiest = [...s.byHour].sort((a, b) => b.orders - a.orders)[0];
  const change = s.changeVsPrevious;

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-xl border border-line bg-white p-5">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            From
            <input type="date" name="from" defaultValue={range.from} max={today} className="h-11 rounded-lg border border-line px-3 font-normal" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            To
            <input type="date" name="to" defaultValue={range.to} max={today} className="h-11 rounded-lg border border-line px-3 font-normal" />
          </label>
          <button className="min-h-11 rounded-lg bg-sun px-5 font-semibold text-night hover:bg-sun-dark">Show</button>
          <div className="flex flex-wrap gap-1.5 sm:ml-auto">
            {presets.map(([label, r]) => {
              const active = r.from === range.from && r.to === range.to;
              return (
                <Link
                  key={label}
                  href={`?from=${r.from}&to=${r.to}`}
                  className={`rounded-full px-3 py-2 text-sm font-semibold ${active ? "bg-night text-cream" : "bg-paper hover:bg-line/60"}`}
                >
                  {label}
                </Link>
              );
            })}
          </div>
        </form>
        <p className="mt-3 text-sm text-mute">
          {shortDate(range.from)} to {shortDate(range.to)} ({s.byDay.length} days), St. Vincent time. Completed orders only; {s.cancelled} cancelled.
        </p>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Totals">
        {[
          ["Sales", formatEC(s.revenueCents), change == null ? "No sales in the period before" : `${change >= 0 ? "▲" : "▼"} ${Math.abs(change * 100).toFixed(0)}% vs previous ${s.byDay.length} days`],
          ["Orders", s.orders.toLocaleString(), `${s.cancelled} cancelled`],
          ["Average order", formatEC(s.averageOrderCents), "per completed order"],
          ["Items sold", s.itemsSold.toLocaleString(), busiest?.orders ? `Busiest hour: ${formatMinutes(busiest.hour * 60)}` : "—"],
        ].map(([label, value, sub]) => (
          <div key={label} className="rounded-xl border border-line bg-white p-4">
            <p className="text-sm text-mute">{label}</p>
            <p className="mt-1 text-xl font-extrabold whitespace-nowrap sm:text-3xl">{value}</p>
            <p className="mt-1 text-xs text-mute">{sub}</p>
          </div>
        ))}
      </section>

      {s.orders === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-mute">
          No completed sales in these dates. Try a wider range.
        </p>
      ) : (
        <>
          <section className="rounded-xl border border-line bg-white p-5">
            <h2 className="mb-1 text-lg font-bold">Sales by day</h2>
            <p className="mb-3 text-sm text-mute">Hover a bar for the day&apos;s total. Orders placed after midnight count on the new calendar date.</p>
            <BarChart
              title="Sales by day"
              width={1180}
              height={300}
              format={(v) => `EC$${Math.round(v / 100)}`}
              bars={s.byDay.map((d) => ({
                key: d.date,
                label: shortDate(d.date),
                value: d.revenueCents,
                tooltip: `${shortDate(d.date)}: ${formatEC(d.revenueCents)} from ${d.orders} order${d.orders === 1 ? "" : "s"}`,
              }))}
            />
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold">Show as a table</summary>
              <div className="mt-2 max-h-72 overflow-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-mute">
                      <th className="py-1">Date</th>
                      <th className="py-1 text-right">Orders</th>
                      <th className="py-1 text-right">Sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.byDay.map((d) => (
                      <tr key={d.date} className="border-t border-line">
                        <td className="py-1">{shortDate(d.date)}</td>
                        <td className="py-1 text-right">{d.orders}</td>
                        <td className="py-1 text-right whitespace-nowrap">{formatEC(d.revenueCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-line bg-white p-5">
              <h2 className="mb-1 text-lg font-bold">Orders by time of day</h2>
              <p className="mb-3 text-sm text-mute">Shows when customers order, so you can plan staff and stock. Busiest hour highlighted.</p>
              <BarChart
                title="Orders by hour of day"
                width={560}
                height={240}
                format={(v) => String(Math.round(v))}
                bars={s.byHour.map((h) => ({
                  key: String(h.hour),
                  label: h.hour % 3 === 0 ? formatMinutes(h.hour * 60).replace(" a.m.", "a").replace(" p.m.", "p").replace("midnight", "12a") : "",
                  value: h.orders,
                  tooltip: `${formatMinutes(h.hour * 60)}: ${h.orders} orders, ${formatEC(h.revenueCents)}`,
                  highlight: h.hour === busiest?.hour,
                }))}
              />
            </section>
            <section className="rounded-xl border border-line bg-white p-5">
              <h2 className="mb-3 text-lg font-bold">Top products</h2>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-mute">
                    <th className="pb-2">Product</th>
                    <th className="pb-2 text-right">Sold</th>
                    <th className="pb-2 text-right">Sales</th>
                  </tr>
                </thead>
                <tbody>
                  {s.topProducts.map((p) => (
                    <tr key={p.name} className="border-t border-line">
                      <td className="py-2">{p.name}</td>
                      <td className="py-2 text-right">{p.qty}</td>
                      <td className="py-2 text-right whitespace-nowrap">{formatEC(p.revenueCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
