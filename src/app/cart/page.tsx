"use client";

import Link from "next/link";
import { getItem, getVendor } from "@/lib/data";
import { splitAndPrice } from "@/lib/fees";
import { formatEC } from "@/lib/money";
import { useNow, useStore } from "@/store/AppStore";

export default function CartPage() {
  const now = useNow();
  const { state, patch, addToCart } = useStore();
  const orders = splitAndPrice(state.cart, state.fulfilment, state.plus, now ?? new Date());
  const total = orders.reduce((s, o) => s + o.totalCents, 0);

  if (!state.cart.length)
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-line bg-white p-8 text-center">
        <h1 className="mb-2 text-2xl font-bold">Your cart is empty</h1>
        <Link href="/" className="font-semibold text-night underline">
          Find something open now
        </Link>
      </div>
    );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section>
        <h1 className="mb-4 text-3xl font-extrabold">Your cart</h1>
        {orders.map((o) => (
          <div key={o.vendorId} className="mb-4 rounded-xl border border-line bg-white p-5">
            <h2 className="mb-2 text-lg font-bold">{getVendor(o.vendorId)!.name}</h2>
            {o.lines.map((l) => {
              const item = getItem(l.itemId)!;
              return (
                <div key={l.itemId} className="flex items-center gap-3 border-t border-line py-3">
                  <span className="flex-1">{item.name}</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => addToCart(l.itemId, -1)} aria-label={`One less ${item.name}`} className="h-9 w-9 rounded-md border border-line">
                      −
                    </button>
                    <span className="w-7 text-center">{l.qty}</span>
                    <button onClick={() => addToCart(l.itemId, 1)} aria-label={`One more ${item.name}`} className="h-9 w-9 rounded-md border border-line">
                      +
                    </button>
                  </div>
                  <span className="w-24 text-right font-semibold whitespace-nowrap">{formatEC(l.priceCents * l.qty)}</span>
                </div>
              );
            })}
          </div>
        ))}
        {orders.length > 1 && <p className="text-sm text-mute">Items from {orders.length} vendors become {orders.length} separate orders.</p>}
      </section>

      <aside className="rounded-xl border border-line bg-white p-5 lg:sticky lg:top-40">
        <div role="group" aria-label="Delivery or pickup" className="mb-4 flex overflow-hidden rounded-lg border border-line">
          {(["delivery", "pickup"] as const).map((f) => (
            <button
              key={f}
              onClick={() => patch({ fulfilment: f })}
              aria-pressed={state.fulfilment === f}
              className={`min-h-11 flex-1 font-semibold ${state.fulfilment === f ? "bg-night text-cream" : "bg-white"}`}
            >
              {f === "delivery" ? "Delivery" : "Pickup"}
            </button>
          ))}
        </div>
        {[
          ["Items", orders.reduce((s, o) => s + o.subtotalCents, 0)],
          [state.plus && state.fulfilment === "delivery" ? "Delivery (Plus: free)" : "Delivery", orders.reduce((s, o) => s + o.deliveryFeeCents, 0)],
          ["Service fee (5%)", orders.reduce((s, o) => s + o.serviceFeeCents, 0)],
        ].map(([label, cents]) => (
          <div key={label as string} className="flex justify-between py-1">
            <span>{label}</span>
            <span>{formatEC(cents as number)}</span>
          </div>
        ))}
        <div className="mt-2 flex justify-between border-t border-line pt-3 text-lg font-bold">
          <span>Total</span>
          <span>{formatEC(total)}</span>
        </div>
        <Link href="/checkout" className="mt-4 flex min-h-12 items-center justify-center rounded-lg bg-sun font-semibold text-night hover:bg-sun-dark">
          Checkout
        </Link>
        <p className="mt-3 text-xs text-mute">Fees are placeholders until pricing is confirmed.</p>
      </aside>
    </div>
  );
}
