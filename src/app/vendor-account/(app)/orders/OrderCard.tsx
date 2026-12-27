"use client";

import { useActionState, useEffect, useState } from "react";
import { FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { formatEC } from "@/lib/money";
import { acceptDeadline, VENDOR_REASONS } from "@/lib/orderFlow";
import { OrderChatBox } from "@/components/OrderChatBox";
import { orderStep } from "./actions";

type Card = {
  id: string;
  status: "placed" | "accepted" | "ready" | "completed" | "cancelled" | "refunded";
  placedAt: string;
  fulfilment: "delivery" | "pickup";
  subtotalCents: number;
  shopperFirstName: string;
  deliveryAddress: string | null;
  deliveryNotes: string | null;
  cancelReason: string | null;
  cancelledBy: "vendor" | "customer" | "system" | "staff" | null;
  handoffLocked: boolean;
  unread: number;
  items: { name: string; qty: number; priceCents: number; optionsLabel: string | null }[];
};

const LABEL = { placed: "New", accepted: "Preparing", ready: "Ready", completed: "Completed", cancelled: "Cancelled", refunded: "Refunded" } as const;
const short = (id: string) => id.slice(0, 6).toUpperCase();
const time = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/St_Vincent", hour: "numeric", minute: "2-digit", month: "short", day: "numeric" });

function MinutesLeft({ placedAt }: { placedAt: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  if (now == null) return null;
  const mins = Math.max(0, Math.ceil((acceptDeadline(new Date(placedAt)).getTime() - now) / 60_000));
  return <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-bold text-night">{mins > 0 ? `${mins} min left to accept` : "Time is up"}</span>;
}

function Step({ id, action, label, primary, children }: { id: string; action: string; label: string; primary?: boolean; children?: React.ReactNode }) {
  const [state, run] = useActionState<FormState, FormData>(orderStep, undefined);
  return (
    <form action={run} className="mt-3">
      <FormMessage state={state} />
      <input type="hidden" name="orderId" value={id} />
      <input type="hidden" name="action" value={action} />
      {children}
      <SubmitButton className={primary ? "w-full" : "w-full border border-line bg-white! text-night! hover:bg-paper!"}>{label}</SubmitButton>
    </form>
  );
}

function ReasonPicker({ id }: { id: string }) {
  return (
    <label className="mb-2 block text-sm font-semibold">
      Reason (the shopper sees this)
      <select name="reason" required defaultValue="" className="mt-1 block min-h-11 w-full rounded-lg border border-line bg-white px-3" id={`reason-${id}`}>
        <option value="" disabled>Choose a reason…</option>
        {VENDOR_REASONS.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
    </label>
  );
}

function OrderChat({ id, shopper, unread }: { id: string; shopper: string; unread: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 border-t border-line pt-3">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between rounded-lg px-2 font-semibold hover:bg-paper"
      >
        <span>
          Chat with {shopper}
          {unread > 0 && !open && <span className="ml-2 rounded-full bg-sun px-2 text-xs font-bold text-night">{unread} new</span>}
        </span>
        <span aria-hidden>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="mt-2">
          <OrderChatBox orderId={id} />
        </div>
      )}
    </div>
  );
}

export function OrderCard({ order: o }: { order: Card }) {
  const open = o.status === "placed" || o.status === "accepted" || o.status === "ready";
  return (
    <article className={`rounded-xl border bg-white p-5 ${o.status === "placed" ? "border-sun ring-2 ring-sun/40" : "border-line"}`} aria-label={`Order ${short(o.id)}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-lg font-bold">#{short(o.id)} · {o.shopperFirstName}</h4>
        <span className="flex items-center gap-2">
          {o.status === "placed" && <MinutesLeft placedAt={o.placedAt} />}
          <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-bold">{LABEL[o.status]}</span>
        </span>
      </div>
      <p className="text-sm text-mute">{time(o.placedAt)} · {o.fulfilment === "delivery" ? "Delivery (you deliver)" : "Pickup"}</p>
      <ul className="my-3 border-y border-line py-2">
        {o.items.map((it, i) => (
          <li key={i} className="flex justify-between">
            <span>
              {it.qty} × {it.name}
              {it.optionsLabel && <span className="block font-semibold">→ {it.optionsLabel}</span>}
            </span>
            <span className="whitespace-nowrap">{formatEC(it.qty * it.priceCents)}</span>
          </li>
        ))}
        <li className="mt-1 flex justify-between font-bold">
          <span>Your items total</span>
          <span>{formatEC(o.subtotalCents)}</span>
        </li>
      </ul>
      {o.deliveryAddress && (
        <p className="mb-2 rounded-lg bg-paper p-3 text-sm">
          <b>Deliver to:</b> {o.deliveryAddress}
          {o.deliveryNotes && <span className="block text-mute">{o.deliveryNotes}</span>}
        </p>
      )}
      {o.status === "placed" && o.fulfilment === "delivery" && <p className="text-sm text-mute">The delivery address shows once you accept.</p>}
      {o.status === "cancelled" && o.cancelReason && (
        <p className="text-sm text-mute">
          {o.cancelledBy === "customer" ? "Cancelled by the shopper." : o.cancelledBy === "system" ? "Cancelled automatically: not accepted in time." : o.cancelledBy === "staff" ? `Cancelled by Afta 10: ${o.cancelReason}` : `You cancelled: ${o.cancelReason}`}
        </p>
      )}

      {o.status === "placed" && (
        <div className="grid gap-x-3 sm:grid-cols-2">
          <Step key="accept" id={o.id} action="accept" label="Accept order" primary />
          <details className="mt-3">
            <summary className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-line font-semibold">Decline…</summary>
            <Step key="decline" id={o.id} action="decline" label="Decline order">
              <ReasonPicker id={o.id} />
            </Step>
          </details>
        </div>
      )}
      {o.status === "accepted" && <Step key="ready" id={o.id} action="ready" label={o.fulfilment === "delivery" ? "Ready: out for delivery" : "Ready for pickup"} primary />}
      {(o.status === "accepted" || o.status === "ready") &&
        (o.handoffLocked ? (
          <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">Too many wrong codes. Contact Afta 10 support to complete this order.</p>
        ) : (
          <Step key="complete" id={o.id} action="complete" label="Complete order" primary={o.status === "ready"}>
            <label className="mb-2 block text-sm font-semibold" htmlFor={`code-${o.id}`}>
              Hand-off code from the shopper
            </label>
            <input id={`code-${o.id}`} name="code" inputMode="numeric" maxLength={4} required pattern="\d{4}" autoComplete="off" className="mb-2 block min-h-11 w-full rounded-lg border border-line px-3 text-lg tracking-widest" />
          </Step>
        ))}
      {open && o.status !== "placed" && (
        <details className="mt-3">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-red-700 underline">Can&apos;t finish this order?</summary>
          <Step key="cancel" id={o.id} action="cancel" label="Cancel order">
            <ReasonPicker id={`${o.id}-c`} />
          </Step>
        </details>
      )}
      <OrderChat id={o.id} shopper={o.shopperFirstName} unread={o.unread} />
    </article>
  );
}
