// Staff view of one order: everything needed to help a shopper or shop, except the hand-off code.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { canManageOrders } from "@/lib/auth/permissions";
import { formatEC } from "@/lib/money";
import { OPEN_STATUSES } from "@/lib/orderFlow";
import { shortOrderNo } from "@/lib/orderStatus";
import { deskOrder } from "@/lib/staffOrders";
import { STAFF_STATUS } from "../status";
import { StaffCancel } from "./StaffCancel";

export const metadata = { title: "Order" };
export const dynamic = "force-dynamic";

const when = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/St_Vincent", dateStyle: "medium", timeStyle: "short" });
const FROM = { customer: "Shopper", vendor: "Shop", system: "Afta 10" } as const;
const BY = { vendor: "the shop", customer: "the shopper", system: "Afta 10 automatically (not accepted in time)", staff: "Afta 10 staff" } as const;

export default async function StaffOrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const me = await requireUser(["master", "admin"], "/admin/login");
  const found = await deskOrder((await params).id);
  if (!found) notFound();
  const done = (await searchParams).done === "cancelled";
  const { order: o, shopName, shopArea, shopPickupSpot, shopperName, items, messages, attention } = found;
  const steps: [string, Date | null][] = [
    ["Placed", o.placedAt],
    ["Accepted", o.acceptedAt],
    [o.fulfilment === "delivery" ? "Out for delivery" : "Ready for pickup", o.readyAt],
    ["Completed", o.completedAt],
    ["Cancelled", o.cancelledAt],
  ];

  return (
    <div className="max-w-3xl">
      <Link href="/admin/orders" className="mb-3 inline-flex min-h-11 items-center text-sm font-semibold underline">← Orders desk</Link>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-3xl font-extrabold">Order #{shortOrderNo(o.id)}</h2>
          <p className="text-mute">{shopName} ({shopArea}) · shopper {shopperName}</p>
        </div>
        <span className="rounded-full bg-paper px-3 py-1 font-semibold">{STAFF_STATUS(o.status, o.cancelledBy)}</span>
      </div>
      {done && o.status === "cancelled" && (
        <p role="status" className="mb-3 rounded-xl bg-ok-bg p-4 font-semibold text-ok">Order cancelled. The shopper and the shop have been emailed, and it&apos;s in the Activity log.</p>
      )}
      {attention.map((a) => (
        <p key={a} role="status" className="mb-2 rounded-xl bg-cream p-3 font-semibold text-night">⚠ {a}</p>
      ))}

      <section className="mb-4 rounded-xl border border-line bg-white p-5">
        <h3 className="mb-2 text-lg font-bold">Steps</h3>
        <ul className="text-sm">
          {steps.filter(([, at]) => at).map(([label, at]) => (
            <li key={label} className="flex justify-between border-t border-line py-2">
              <span>{label}</span>
              <span>{when(at!)}</span>
            </li>
          ))}
        </ul>
        {o.status === "cancelled" && (
          <p className="mt-2 text-sm">
            Cancelled by {o.cancelledBy ? BY[o.cancelledBy] : "unknown"}{o.cancelReason ? `: ${o.cancelReason}` : ""}.
          </p>
        )}
        {o.handoffAttempts > 0 && <p className="mt-2 text-sm text-mute">Wrong hand-off codes entered: {o.handoffAttempts}.</p>}
        <p className="mt-2 text-sm text-mute">The hand-off code is only shown to the shopper.</p>
      </section>

      {OPEN_STATUSES.includes(o.status) && (
        <section className="mb-4 rounded-xl border border-line bg-white p-5">
          <h3 className="mb-2 text-lg font-bold">Step in</h3>
          {canManageOrders(me) ? (
            <StaffCancel orderId={o.id} />
          ) : (
            <p className="text-sm text-mute">You can look at orders. Cancelling needs the &quot;Manage operations&quot; permission from the master account.</p>
          )}
        </section>
      )}

      <section className="mb-4 rounded-xl border border-line bg-white p-5">
        <h3 className="mb-2 text-lg font-bold">Items</h3>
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
            ["Total", o.totalCents],
          ] as const
        ).map(([label, cents]) => (
          <div key={label} className={`flex justify-between border-t border-line py-2 ${label === "Total" ? "font-bold" : "text-mute"}`}>
            <span>{label}</span>
            <span>{formatEC(cents)}</span>
          </div>
        ))}
        <p className="mt-2 text-sm text-mute">Payment: {o.payment === "pretend" ? "pretend (no money taken)" : o.payment}</p>
      </section>

      <section className="mb-4 rounded-xl border border-line bg-white p-5">
        <h3 className="mb-2 text-lg font-bold">{o.fulfilment === "delivery" ? "Delivery" : "Pickup"}</h3>
        {o.fulfilment === "delivery" ? (
          <p>
            {o.deliveryAddress}
            {o.deliveryNotes && <span className="block text-sm text-mute">{o.deliveryNotes}</span>}
          </p>
        ) : (
          <p>
            Collected from {shopName} in {shopArea}.
            <span className="block text-sm text-mute">Shop&apos;s pickup spot: {shopPickupSpot ?? "not set yet"}</span>
          </p>
        )}
      </section>

      <section className="rounded-xl border border-line bg-white p-5">
        <h3 className="mb-1 text-lg font-bold">Order chat (read-only)</h3>
        <p className="mb-3 text-sm text-mute">What the shopper and shop saw. Hidden contact details are on the Flagged messages page.</p>
        {messages.length === 0 ? (
          <p className="text-sm text-mute">No messages.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {messages.map((m) => (
              <li key={m.id} className={`rounded-lg p-3 ${m.from === "system" ? "bg-cream text-sm" : "bg-paper"}`}>
                <span className="block text-xs text-mute">
                  {FROM[m.from]} · {when(m.at)}
                  {m.flagged && <b className="ml-2 text-red-800">contact details hidden</b>}
                </span>
                <span className="whitespace-pre-wrap">{m.body}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
