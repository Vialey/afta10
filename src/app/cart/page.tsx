"use client";

import Link from "next/link";
import { FulfilmentPicker } from "@/components/FulfilmentPicker";
import { QuoteSummary } from "@/components/QuoteSummary";
import { useQuote } from "@/components/useQuote";
import { formatEC } from "@/lib/money";
import { lineKey } from "@/lib/pricing";
import { useStore } from "@/store/AppStore";

export default function CartPage() {
  const { state, ready, addToBasket, removeFromBasket } = useStore();
  const { quote, failed } = useQuote(state.basket, state.fulfilment, ready);
  const qtyOf = (key: string) => state.basket.find((l) => lineKey(l) === key)?.qty ?? 0;

  if (ready && !state.basket.length)
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-line bg-white p-8 text-center">
        <h1 className="mb-2 text-2xl font-bold">Your cart is empty</h1>
        <p className="mb-3 text-mute">Add items from the &ldquo;From Afta 10 vendors&rdquo; shelf or a vendor&apos;s store.</p>
        <Link href="/" className="font-semibold text-night underline">Find something open now</Link>
      </div>
    );
  if (failed) return <p className="mx-auto max-w-xl rounded-xl bg-red-50 p-6 text-red-800" role="alert">We couldn&apos;t load your cart just now. Refresh the page to try again.</p>;
  if (!quote) return <p className="mx-auto max-w-xl p-8 text-center text-mute">Loading your cart…</p>;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section>
        <h1 className="mb-4 text-3xl font-extrabold">Your cart</h1>
        {quote.unavailable.length > 0 && (
          <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-semibold">Some items can&apos;t be ordered right now:</p>
            <ul className="mt-1">
              {quote.unavailable.map((u) => (
                <li key={lineKey(u)} className="flex items-center justify-between gap-3">
                  <span>
                    {u.name ?? "An item that was removed"}
                    {u.reason && <span className="block text-sm">{u.reason}</span>}
                  </span>
                  <button onClick={() => removeFromBasket(lineKey(u))} className="min-h-11 font-semibold underline">Remove</button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {quote.orders.map((o) => (
          <div key={o.vendorId} className="mb-4 rounded-xl border border-line bg-white p-5">
            <h2 className="mb-2 text-lg font-bold">
              <Link href={`/store/${o.vendorId}`} className="hover:underline">{o.vendorName}</Link>
            </h2>
            {o.problem && <p role="alert" className="mb-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">{o.problem}</p>}
            {o.lines.map((l) => (
              <div key={lineKey(l)} className="flex items-center gap-3 border-t border-line py-3">
                <span className="flex-1">
                  {l.name}
                  {l.label && <span className="block text-sm">{l.label}</span>}
                  <span className="block text-sm text-mute">{formatEC(l.priceCents)} each</span>
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => addToBasket(l.productId, -1, l.choices)} aria-label={`One less ${l.name}${l.label ? ` (${l.label})` : ""}`} className="h-11 w-11 rounded-md border border-line">−</button>
                  <span className="w-7 text-center" aria-label={`${l.qty} in cart`}>{l.qty}</span>
                  <button onClick={() => addToBasket(l.productId, 1, l.choices)} disabled={qtyOf(lineKey(l)) >= 20} aria-label={`One more ${l.name}${l.label ? ` (${l.label})` : ""}`} className="h-11 w-11 rounded-md border border-line disabled:opacity-40">+</button>
                </div>
                <span className="w-24 text-right font-semibold whitespace-nowrap">{formatEC(l.priceCents * l.qty)}</span>
              </div>
            ))}
          </div>
        ))}
        {quote.orders.length > 1 && <p className="text-sm text-mute">Items from {quote.orders.length} shops become {quote.orders.length} separate orders.</p>}
      </section>

      <aside className="rounded-xl border border-line bg-white p-5 lg:sticky lg:top-40">
        <FulfilmentPicker />
        <QuoteSummary quote={quote} fulfilment={state.fulfilment} />
        {quote.problem && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{quote.problem}</p>}
        {quote.orders.length > 0 && !quote.problem ? (
          <Link href="/checkout" className="mt-4 flex min-h-12 items-center justify-center rounded-lg bg-sun font-semibold text-night hover:bg-sun-dark">Checkout</Link>
        ) : null}
        <p className="mt-3 text-xs text-mute">Each shop sets its own delivery fee. The service fee is a placeholder until pricing is confirmed. Prices are checked again when you order.</p>
      </aside>
    </div>
  );
}
