import { InstallApp } from "@/components/AppInstall";
import { PushToggle } from "@/components/PushToggle";
import Link from "next/link";
import { requireCustomer } from "@/lib/customer";
import { formatEC } from "@/lib/money";
import { customerOrders } from "@/lib/orders";
import { unreadCounts } from "@/lib/chat";
import { SHOPPER_STATUS, shortOrderNo, TONE_CLASS } from "@/lib/orderStatus";
import { ClearCart } from "./ClearCart";

export const metadata = { title: "Your orders" };

const when = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/St_Vincent", dateStyle: "medium", timeStyle: "short" });

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ placed?: string }> }) {
  const user = await requireCustomer();
  const { placed } = await searchParams;
  const list = await customerOrders(user.id);
  const unread = await unreadCounts("customer", list.map((r) => r.order.id));
  const justPlaced = placed ? list.filter((r) => r.order.checkoutId === placed) : [];

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-3xl font-extrabold">Your orders</h1>
      <PushToggle className="mb-4" />
      <InstallApp className="mb-4" />
      {justPlaced.length > 0 && (
        <div role="status" className="mb-4 rounded-xl bg-ok-bg p-4 text-ok">
          <ClearCart />
          <b>Thank you! {justPlaced.length > 1 ? `Your ${justPlaced.length} orders were` : "Your order was"} sent to the shop.</b> This was a pretend payment: no money was taken. Open an
          order to see its hand-off code.
        </div>
      )}
      {list.length === 0 && (
        <p className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-mute">
          No orders yet. <Link href="/" className="font-semibold text-ink underline">Start shopping</Link>
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {list.map(({ order: o, vendorName }) => {
          const s = SHOPPER_STATUS[o.status];
          return (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-white p-4 hover:border-night">
                <span className="min-w-0 flex-1">
                  <b>Order #{shortOrderNo(o.id)}</b> · {vendorName}
                  <span className="block text-sm text-mute">{when(o.placedAt)} · {o.fulfilment === "delivery" ? "Delivery" : "Pickup"}</span>
                </span>
                {unread.get(o.id) ? (
                  <span className="rounded-full bg-sun px-3 py-1 text-sm font-bold text-night">
                    {unread.get(o.id)} new message{unread.get(o.id) === 1 ? "" : "s"}
                  </span>
                ) : null}
                <span className={`rounded-full px-3 py-1 text-sm font-semibold ${TONE_CLASS[s.tone]}`}>{s.label}</span>
                <b className="whitespace-nowrap">{formatEC(o.totalCents)}</b>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
