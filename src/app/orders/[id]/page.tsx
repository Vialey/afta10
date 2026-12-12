"use client";

import Link from "next/link";
import { use } from "react";
import { OrderChat } from "@/components/OrderChat";
import { getItem, getVendor } from "@/lib/data";
import { formatEC } from "@/lib/money";
import { useStore } from "@/store/AppStore";

const FLOW = ["placed", "accepted", "preparing", "ready", "completed"] as const;

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { state, ready } = useStore();
  const order = state.orders.find((o) => o.id === id);

  if (!ready) return null;
  if (!order)
    return (
      <p className="mx-auto max-w-lg rounded-xl border border-line bg-white p-8 text-center">
        Order not found. <Link href="/orders" className="font-semibold underline">See your orders</Link>
      </p>
    );

  const vendor = getVendor(order.vendorId)!;
  const labels = ["Placed", "Accepted by vendor", "Preparing", order.fulfilment === "delivery" ? "Out for delivery" : "Ready for pickup", "Done"];
  const current = FLOW.indexOf(order.status as (typeof FLOW)[number]);

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-line bg-white p-6">
        <h1 className="text-2xl font-extrabold">Order #{order.id}</h1>
        <p className="mt-1 text-mute">
          {vendor.name} · {order.fulfilment === "delivery" ? "Delivery" : "Pickup"} · {formatEC(order.totalCents)}
        </p>
        <p className="mt-4 rounded-xl bg-cream p-4">
          Hand-off code <b className="ml-1 text-2xl tracking-[0.2em]">{order.handoffCode}</b>
          <span className="block text-sm text-mute">Give this to the {order.fulfilment === "delivery" ? "rider" : "vendor"} when you collect.</span>
        </p>
        <ol className="mt-5 flex flex-col">
          {labels.map((l, i) => (
            <li key={l} className={`flex items-center gap-3 py-2 ${i <= current ? "font-semibold" : "text-mute"}`}>
              <span className={`h-5 w-5 rounded-full border-2 ${i <= current ? "border-sun bg-sun" : "border-line"}`} aria-hidden="true" />
              {l}
            </li>
          ))}
        </ol>
        <ul className="mt-4 border-t border-line pt-3 text-sm">
          {order.lines.map((l) => (
            <li key={l.itemId} className="flex justify-between py-1">
              <span>
                {l.qty} × {getItem(l.itemId)?.name}
              </span>
              <span>{formatEC(l.priceCents * l.qty)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-mute">
          In this build, move the order along from the <Link href="/vendor-dashboard" className="font-semibold underline">vendor dashboard</Link>.
        </p>
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">Chat with {vendor.name}</h2>
        <OrderChat order={order} as="customer" />
        <p className="mt-2 text-sm text-mute">Try typing a phone number or “WhatsApp me” to see the filter.</p>
      </section>
    </div>
  );
}
