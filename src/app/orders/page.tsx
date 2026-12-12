"use client";

import Link from "next/link";
import { getVendor } from "@/lib/data";
import { formatEC } from "@/lib/money";
import { useStore } from "@/store/AppStore";

const STATUS_LABEL = {
  placed: "Placed",
  accepted: "Accepted",
  preparing: "Preparing",
  ready: "Ready",
  completed: "Completed",
  cancelled: "Cancelled",
} as const;

export default function OrdersPage() {
  const { state } = useStore();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-3xl font-extrabold">Your orders</h1>
      {state.orders.length === 0 && (
        <p className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-mute">No orders yet.</p>
      )}
      <ul className="flex flex-col gap-3">
        {state.orders.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`} className="flex items-center gap-4 rounded-xl border border-line bg-white p-4 hover:border-night">
              <span className="flex-1">
                <b>Order #{o.id}</b> · {getVendor(o.vendorId)?.name}
                <span className="block text-sm text-mute">{new Date(o.createdAt).toLocaleString("en-US", { timeZone: "America/St_Vincent" })}</span>
              </span>
              <span className="rounded-full bg-paper px-3 py-1 text-sm font-semibold">{STATUS_LABEL[o.status]}</span>
              <b className="whitespace-nowrap">{formatEC(o.totalCents)}</b>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
