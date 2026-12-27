import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCustomer } from "@/lib/customer";
import { formatEC } from "@/lib/money";
import { customerOrder } from "@/lib/orders";
import { AutoRefresh } from "@/components/AutoRefresh";
import { ACCEPT_WINDOW_MINUTES } from "@/lib/orderFlow";
import { SHOPPER_STATUS, shortOrderNo, TONE_CLASS } from "@/lib/orderStatus";
import { OrderChatBox } from "@/components/OrderChatBox";
import { CancelOrder } from "./CancelOrder";
import { OrderAgain } from "./OrderAgain";
import { RateOrder } from "./RateOrder";
import { myRating } from "@/lib/ratings";
import { whyCantRate } from "@/lib/ratingRules";

export const metadata = { title: "Order" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCustomer();
  const { id } = await params;
  const found = await customerOrder(user.id, id);
  if (!found) notFound();
  const { order: o, vendorName, vendorArea, pickupSpot, items } = found;
  const s = SHOPPER_STATUS[o.status];
  const rating = o.status === "completed" ? ((await myRating(user.id, o.id)) ?? null) : null;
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

      {o.status === "completed" && (
        <section className="mb-4 rounded-xl border-2 border-sun bg-cream p-5" aria-label="Rate this shop">
          <RateOrder orderId={o.id} shopName={vendorName} current={rating} open={!whyCantRate(o, new Date())} />
        </section>
      )}

      {open && <AutoRefresh seconds={20} />}
      {o.status === "cancelled" ? (
        <p role="status" className="mb-4 rounded-xl border border-line bg-white p-4">
          <b>This order was cancelled.</b> {o.cancelledBy === "vendor" ? `The shop said: ${o.cancelReason}.` : o.cancelledBy === "staff" ? `Afta 10 cancelled it: ${o.cancelReason}.` : o.cancelReason} No money was taken.
        </p>
      ) : (
        <section className="mb-4 rounded-xl border border-line bg-white p-5" aria-label="Order progress">
          <ol className="grid grid-cols-4 gap-2 text-center text-sm">
            {(
              [
                ["Placed", o.placedAt],
                ["Accepted", o.acceptedAt],
                [o.fulfilment === "delivery" ? "On the way" : "Ready", o.readyAt],
                ["Completed", o.completedAt],
              ] as const
            ).map(([label, at], i) => (
              <li key={label} aria-current={i === [o.placedAt, o.acceptedAt, o.readyAt, o.completedAt].filter(Boolean).length - 1 ? "step" : undefined}>
                <span className={`mx-auto mb-1 block h-2 rounded-full ${at ? "bg-ok" : "bg-line"}`} />
                <b className={at ? "" : "text-mute"}>{label}</b>
                {at && <span className="block text-xs text-mute">{at.toLocaleTimeString("en-US", { timeZone: "America/St_Vincent", hour: "numeric", minute: "2-digit" })}</span>}
              </li>
            ))}
          </ol>
          {o.status === "placed" && (
            <>
              <p className="mt-3 text-sm">Waiting for the shop to accept. If they don&apos;t within {ACCEPT_WINDOW_MINUTES} minutes, the order is cancelled automatically. This page updates by itself.</p>
              <CancelOrder orderId={o.id} />
            </>
          )}
          {o.status === "accepted" && <p className="mt-3 text-sm">The shop is preparing your order.</p>}
          {o.status === "ready" && <p className="mt-3 text-sm">{o.fulfilment === "delivery" ? "Your order is on the way." : "Your order is ready to collect."} Have your hand-off code ready.</p>}
        </section>
      )}

      <section className="mb-4 rounded-xl border border-line bg-white p-5" aria-labelledby="chat-heading">
        <h2 id="chat-heading" className="mb-2 text-lg font-bold">Chat with {vendorName}</h2>
        <OrderChatBox orderId={o.id} />
      </section>

      <section className="mb-4 rounded-xl border border-line bg-white p-5">
        <h2 className="mb-2 text-lg font-bold">Items</h2>
        {items.map((it) => (
          <div key={it.id} className="flex justify-between border-t border-line py-2">
            <span>
              {it.qty} × {it.name}
              {it.optionsLabel && <span className="block text-sm text-mute">{it.optionsLabel}</span>}
            </span>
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

      {!open && (
        <section className="mb-4 rounded-xl border border-line bg-white p-5" aria-label="Order again">
          <h2 className="mb-1 text-lg font-bold">Want the same again?</h2>
          <p className="mb-3 text-sm text-mute">Puts these items back in your cart at today&apos;s prices. You check everything before ordering.</p>
          <OrderAgain orderId={o.id} />
        </section>
      )}

      <section className="rounded-xl border border-line bg-white p-5">
        <h2 className="mb-2 text-lg font-bold">{o.fulfilment === "delivery" ? "Delivery to" : "Pickup"}</h2>
        {o.fulfilment === "delivery" ? (
          <p>
            {o.deliveryAddress}
            {o.deliveryNotes && <span className="block text-sm text-mute">{o.deliveryNotes}</span>}
          </p>
        ) : (
          <>
            <p>From {vendorName} in {vendorArea}.</p>
            {pickupSpot ? (
              <div className="mt-3 rounded-lg border-2 border-sun bg-cream p-3">
                <p className="font-bold">Pickup spot</p>
                <p className="whitespace-pre-line">{pickupSpot}</p>
                <p className="mt-1 text-sm text-mute">Meet in a well-lit place, and give your hand-off code only when you have your order.</p>
              </div>
            ) : o.status === "placed" ? (
              <p className="text-sm text-mute">The exact pickup spot is shared once the shop accepts.</p>
            ) : o.status === "accepted" || o.status === "ready" ? (
              <p className="text-sm text-mute">The shop will share the pickup spot in the order chat.</p>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
