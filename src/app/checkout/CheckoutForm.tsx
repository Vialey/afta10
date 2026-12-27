"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { FulfilmentPicker } from "@/components/FulfilmentPicker";
import { QuoteSummary } from "@/components/QuoteSummary";
import { useQuote } from "@/components/useQuote";
import { formatEC } from "@/lib/money";
import { lineKey } from "@/lib/pricing";
import { useStore } from "@/store/AppStore";
import { placeOrder, type CheckoutState } from "./actions";

type Address = { id: string; label: string; line: string; area: string; notes: string | null; isDefault: boolean };

function PlaceButton({ total }: { total: number }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="mt-4 min-h-12 w-full rounded-lg bg-sun font-semibold text-night hover:bg-sun-dark disabled:opacity-60">
      {pending ? "Placing your order…" : `Place order · ${formatEC(total)}`}
    </button>
  );
}

export function CheckoutForm({ addresses }: { addresses: Address[] }) {
  const { state, ready } = useStore();
  const [result, action] = useActionState<CheckoutState, FormData>(placeOrder, undefined);
  // The delivery fee depends on the address's area, so the chosen address goes into the price check.
  const [addressId, setAddressId] = useState(() => (addresses.find((a) => a.isDefault) ?? addresses[0])?.id ?? "");
  const area = addresses.find((a) => a.id === addressId)?.area;
  // After a refused order (e.g. a price changed), ask the server for fresh prices.
  const { quote, failed } = useQuote(state.basket, state.fulfilment, ready, result?.at ?? 0, state.fulfilment === "delivery" ? area : undefined);
  const delivery = state.fulfilment === "delivery";

  if (ready && !state.basket.length)
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-line bg-white p-8 text-center">
        <h1 className="mb-2 text-2xl font-bold">Your cart is empty</h1>
        <Link href="/" className="font-semibold underline">Find something open now</Link>
      </div>
    );
  if (failed) return <p className="mx-auto max-w-xl rounded-xl bg-red-50 p-6 text-red-800" role="alert">We couldn&apos;t load your cart just now. Refresh the page to try again.</p>;
  if (!quote) return <p className="mx-auto max-w-xl p-8 text-center text-mute">Loading…</p>;
  const blocked = quote.unavailable.length > 0 || !!quote.problem || !quote.orders.length;

  return (
    <form action={action} className="mx-auto grid max-w-4xl items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <input type="hidden" name="lines" value={JSON.stringify(state.basket)} />
      <input type="hidden" name="fulfilment" value={state.fulfilment} />
      <input type="hidden" name="expectedTotal" value={quote.totalCents} />
      <section>
        <h1 className="mb-4 text-3xl font-extrabold">Checkout</h1>
        {result?.error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-red-800">{result.error}</p>}

        <div className="mb-4 rounded-xl border border-line bg-white p-5">
          <h2 className="mb-3 text-lg font-bold">{delivery ? "Deliver to" : "Pickup"}</h2>
          {!delivery ? (
            <p className="text-mute">You collect from the shop. The shop&apos;s area is shown on each order; the exact pickup spot is shared once the shop accepts.</p>
          ) : addresses.length === 0 ? (
            <p>
              You have no saved address yet. <Link href="/account" className="font-semibold underline">Add one in your account</Link>, then come back. Your cart stays saved.
            </p>
          ) : (
            <fieldset>
              <legend className="sr-only">Delivery address</legend>
              {addresses.map((a) => (
                <label key={a.id} className="mb-2 flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-line p-3 has-[:checked]:border-night">
                  <input type="radio" name="addressId" value={a.id} checked={a.id === addressId} onChange={() => setAddressId(a.id)} required className="mt-1 h-5 w-5 accent-night" />
                  <span>
                    <b>{a.label}</b>
                    <span className="block">{a.line}, {a.area}</span>
                    {a.notes && <span className="block text-sm text-mute">{a.notes}</span>}
                  </span>
                </label>
              ))}
              <Link href="/account" className="inline-flex min-h-11 items-center text-sm font-semibold underline">Add or change addresses</Link>
            </fieldset>
          )}
        </div>

        <div className="mb-4 rounded-xl border border-line bg-white p-5">
          <h2 className="mb-3 text-lg font-bold">Your order{quote.orders.length > 1 ? `s (${quote.orders.length} shops)` : ""}</h2>
          {quote.unavailable.length > 0 && (
            <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-red-800">
              Some items can&apos;t be ordered right now. <Link href="/cart" className="font-semibold underline">Review your cart</Link>.
            </p>
          )}
          {quote.orders.map((o) => (
            <div key={o.vendorId} className="border-t border-line py-3 first:border-t-0 first:pt-0">
              <b>{o.vendorName}</b>
              {o.problem && <p role="alert" className="my-1 rounded-lg bg-red-50 p-2 text-sm text-red-800">{o.problem}</p>}
              {o.lines.map((l) => (
                <div key={lineKey(l)} className="flex justify-between text-sm">
                  <span>
                    {l.qty} × {l.name}
                    {l.label && <span className="block text-xs text-mute">{l.label}</span>}
                  </span>
                  <span>{formatEC(l.qty * l.priceCents)}</span>
                </div>
              ))}
            </div>
          ))}
          <Link href="/cart" className="inline-flex min-h-11 items-center text-sm font-semibold underline">Change items</Link>
        </div>

        <div className="rounded-xl border-2 border-dashed border-sun bg-cream p-5">
          <h2 className="mb-1 text-lg font-bold">Payment: pretend (test)</h2>
          <p>Afta 10 is still being tested, so <b>no money is taken and no card is needed</b>. Your order is sent to the shop as a test order.</p>
        </div>
      </section>

      <aside className="rounded-xl border border-line bg-white p-5 lg:sticky lg:top-40">
        <FulfilmentPicker />
        <QuoteSummary quote={quote} fulfilment={state.fulfilment} />
        {quote.problem && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{quote.problem}</p>}
        {!blocked && !(delivery && addresses.length === 0) && <PlaceButton total={quote.totalCents} />}
        <p className="mt-3 text-xs text-mute">Each shop sets its own delivery fee. The service fee is a placeholder until pricing is confirmed.</p>
      </aside>
    </form>
  );
}
