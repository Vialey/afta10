import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCustomer } from "@/lib/customer";
import { formatEC } from "@/lib/money";
import { customerOrder } from "@/lib/orders";
import { SHOPPER_STATUS, shortOrderNo, TONE_CLASS } from "@/lib/orderStatus";

export const metadata = { title: "Order" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCustomer();
  const { id } = await params;
  const found = await customerOrder(user.id, id);
  if (!found) notFound();
  const { order: o, vendorName, vendorArea, items } = found;
  const s = SHOPPER_STATUS[o.status];
  const open = o.status === "placed" || o.status === "accepted" || o.status === "ready";

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/orders" className="mb-3 inline-flex min-h-11 items-center text-sm font-semibold underline">← All orders</Link>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Order #{shortOrderNo(o.id)}</h1>
          <p className="text-mute">
            {vendorName} · {vendorArea} · {o.placedAt.toLocaleString("en-US", { timeZone: "America/St_Vincent", dateStyle: "medium", timeStyle: "short" })}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 font-semibold ${TONE_CLASS[s.tone]}`}>{s.label}</span>
      </div>

      {open && o.handoffCode && (
        <section className="mb-4 rounded-xl bg-night p-5 text-cream">
          <h2 className="text-lg font-bold">Hand-off code</h2>
          <p className="my-1 font-mono text-4xl font-extrabold tracking-[0.3em] text-sun">{o.handoffCode}</p>
          <p className="text-sm text-cream/80">
            Give this code to the shop {o.fulfilment === "delivery" ? "or driver when your order arrives" : "when you collect"}, and only then. It shows them it&apos;s really you.
          </p>
        </section>
      )}

      {o.status === "placed" && (
        <p className="mb-4 rounded-xl border border-line bg-white p-4">
          The shop has your order and needs to accept it. Shops will be able to accept, prepare and complete orders in the next update; until then this is a test order.
        </p>
      )}

      <section className="mb-4 rounded-xl border border-line bg-white p-5">
        <h2 className="mb-2 text-lg font-bold">Items</h2>
        {items.map((it) => (
          <div key={it.id} className="flex justify-between border-t border-line py-2">
            <span>{it.qty} × {it.name}</span>
            <span>{formatEC(it.qty * it.priceCents)}</span>
          </div>
        ))}
        {(
          [
            ["Items", o.subtotalCents],
            [o.fulfilment === "delivery" ? "Delivery" : "Pickup", o.deliveryFeeCents],
            ["Service fee", o.serviceFeeCents],
          ] as const
        ).map(([label, cents]) => (
          <div key={label} className="flex justify-between border-t border-line py-2 text-mute">
            <span>{label}</span>
            <span>{formatEC(cents)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t border-line pt-3 text-lg font-bold">
          <span>Total</span>
          <span>{formatEC(o.totalCents)}</span>
        </div>
        {o.payment === "pretend" && <p className="mt-2 text-sm text-mute">Pretend payment: no money was taken.</p>}
      </section>

      <section className="rounded-xl border border-line bg-white p-5">
        <h2 className="mb-2 text-lg font-bold">{o.fulfilment === "delivery" ? "Delivery to" : "Pickup"}</h2>
        {o.fulfilment === "delivery" ? (
          <p>
            {o.deliveryAddress}
            {o.deliveryNotes && <span className="block text-sm text-mute">{o.deliveryNotes}</span>}
          </p>
        ) : (
          <p>From {vendorName} in {vendorArea}. The exact pickup spot is shared once the shop accepts.</p>
        )}
      </section>
    </div>
  );
}
