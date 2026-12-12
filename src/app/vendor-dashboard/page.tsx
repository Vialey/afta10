"use client";

// SKELETON vendor dashboard. In M5 this becomes a signed-in vendor area showing only that
// vendor's orders, with a sound alert, accept timer, and menu/stock/hours editing.
import { useState } from "react";
import { OrderChat } from "@/components/OrderChat";
import { getItem, getVendor } from "@/lib/data";
import { formatEC } from "@/lib/money";
import type { OrderStatus } from "@/lib/types";
import { useStore } from "@/store/AppStore";

const NEXT: Partial<Record<OrderStatus, [OrderStatus, string]>> = {
  placed: ["accepted", "Accept order"],
  accepted: ["preparing", "Start preparing"],
  preparing: ["ready", "Mark ready"],
  ready: ["completed", "Hand-off code checked"],
};

export default function VendorDashboard() {
  const { state, setOrderStatus } = useStore();
  const [chatFor, setChatFor] = useState<string | null>(null);
  const active = state.orders.filter((o) => o.status !== "completed" && o.status !== "cancelled");

  return (
    <div>
      <h1 className="text-3xl font-extrabold">Vendor dashboard</h1>
      <p className="mt-1 mb-6 text-mute">Skeleton view: shows every vendor&apos;s orders so you can move them along. Customers see first name and order number only.</p>
      {active.length === 0 && <p className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-mute">No open orders. Place one from the shop.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {active.map((o) => {
          const next = NEXT[o.status];
          return (
            <article key={o.id} className="rounded-xl border border-line bg-white p-5">
              <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-bold">#{o.id} · {getVendor(o.vendorId)?.name}</h2>
                <span className="rounded-full bg-paper px-3 py-1 text-sm font-semibold capitalize">{o.status}</span>
              </div>
              <p className="text-sm text-mute">
                Customer: {state.user?.name.split(" ")[0] ?? "Customer"} · {o.fulfilment} · {formatEC(o.totalCents)}
              </p>
              <ul className="my-3 text-sm">
                {o.lines.map((l) => (
                  <li key={l.itemId}>{l.qty} × {getItem(l.itemId)?.name}</li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                {next && (
                  <button onClick={() => setOrderStatus(o.id, next[0])} className="min-h-11 rounded-lg bg-sun px-4 font-semibold text-night">
                    {next[1]}
                  </button>
                )}
                {o.status === "placed" && (
                  <button onClick={() => setOrderStatus(o.id, "cancelled")} className="min-h-11 rounded-lg border border-line px-4 font-semibold">
                    Reject (refund)
                  </button>
                )}
                <button onClick={() => setChatFor(chatFor === o.id ? null : o.id)} className="min-h-11 rounded-lg border border-line px-4 font-semibold">
                  {chatFor === o.id ? "Hide chat" : "Chat"}
                </button>
              </div>
              {chatFor === o.id && (
                <div className="mt-3">
                  <OrderChat order={o} as="vendor" />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
