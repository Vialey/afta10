// Staff order desk: every order across all shops, today's numbers, and what needs attention.
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { formatEC } from "@/lib/money";
import { shortOrderNo } from "@/lib/orderStatus";
import { ATTENTION_STUCK_HOURS, ATTENTION_WAITING_MINUTES } from "@/lib/orderFlow";
import { deskOrders, deskToday, type DeskFilter } from "@/lib/staffOrders";
import { AutoRefresh } from "@/components/AutoRefresh";
import { STAFF_STATUS } from "./status";

export const metadata = { title: "Orders desk" };
export const dynamic = "force-dynamic";

const FILTERS: [DeskFilter, string][] = [
  ["attention", "Needs attention"],
  ["open", "Open"],
  ["finished", "Finished"],
  ["all", "All"],
];
const when = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/St_Vincent", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default async function OrdersDeskPage({ searchParams }: { searchParams: Promise<{ show?: string; q?: string }> }) {
  await requireUser(["master", "admin"], "/admin/login");
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 40);
  const show: DeskFilter = q ? "all" : FILTERS.some(([k]) => k === sp.show) ? (sp.show as DeskFilter) : "attention";
  const [today, { orders: list, attentionCount }] = await Promise.all([deskToday(), deskOrders(show, q)]);

  const tiles: [string, string | number][] = [
    ["Placed today", today.placed],
    ["Waiting", today.waiting],
    ["Being prepared", today.preparing],
    ["Completed", today.completed],
    ["Cancelled", today.autoCancelled ? `${today.cancelled} (${today.autoCancelled} auto)` : today.cancelled],
    ["Sales today", formatEC(today.salesCents)],
  ];

  return (
    <div>
      <AutoRefresh seconds={30} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-2xl font-extrabold">Orders desk</h2>
        <p className="text-sm text-mute">St. Vincent time. Updates every 30 seconds. Payments are pretend for now.</p>
      </div>
      <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-line bg-white p-4">
            <dt className="text-sm text-mute">{label}</dt>
            <dd className="text-2xl font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <nav aria-label="Show orders" className="flex flex-wrap gap-1.5">
          {FILTERS.map(([key, label]) => (
            <Link
              key={key}
              href={`/admin/orders?show=${key}`}
              aria-current={show === key && !q ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${show === key && !q ? "bg-night text-cream" : "border border-line bg-white hover:bg-paper"}`}
            >
              {label}
              {key === "attention" && attentionCount > 0 && <span className="ml-1.5 rounded-full bg-sun px-2 text-xs text-night">{attentionCount}</span>}
            </Link>
          ))}
        </nav>
        <form action="/admin/orders" className="ml-auto flex gap-2" role="search">
          <label htmlFor="q" className="sr-only">Order number</label>
          <input id="q" name="q" defaultValue={q} placeholder="Order number, e.g. 4538A9" className="h-11 w-56 rounded-lg border border-line bg-white px-3" />
          <button className="min-h-11 rounded-lg bg-sun px-4 font-semibold text-night hover:bg-sun-dark">Find</button>
        </form>
      </div>

      {show === "attention" && !q && (
        <p className="mb-3 text-sm text-mute">
          New orders waiting {ATTENTION_WAITING_MINUTES}+ minutes, orders preparing or ready for over {ATTENTION_STUCK_HOURS} hours, locked hand-off codes, and open orders with
          flagged chat messages.
        </p>
      )}
      {list.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-mute">
          {q ? `No order starting with “${q}”.` : show === "attention" ? "Nothing needs attention right now." : "No orders here yet."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-paper text-mute">
              <tr>
                <th className="p-3">Order</th>
                <th className="p-3">Placed</th>
                <th className="p-3">Shop</th>
                <th className="p-3">Shopper</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.id} className="border-t border-line align-top">
                  <td className="p-3">
                    <Link href={`/admin/orders/${o.id}`} className="font-bold underline">#{shortOrderNo(o.id)}</Link>
                    {o.attention.map((a) => (
                      <span key={a} className="mt-1 block w-fit rounded-full bg-cream px-2 py-0.5 text-xs font-bold text-night">⚠ {a}</span>
                    ))}
                  </td>
                  <td className="p-3 whitespace-nowrap">{when(o.placedAt)}</td>
                  <td className="p-3">{o.shopName}</td>
                  <td className="p-3">{o.shopperName}</td>
                  <td className="p-3">{STAFF_STATUS(o.status, o.cancelledBy)} · {o.fulfilment === "delivery" ? "Delivery" : "Pickup"}</td>
                  <td className="p-3 text-right font-semibold">{formatEC(o.totalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
