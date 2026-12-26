"use client";

// Staff cancel an open order with a reason both sides will see. Submitted by hand so a refused save keeps what was typed.
import { startTransition, useActionState, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/forms";
import { STAFF_CANCEL_REASONS } from "@/lib/orderFlow";
import { cancelOrderAsStaff } from "../actions";

export function StaffCancel({ orderId }: { orderId: string }) {
  const [state, run, pending] = useActionState(cancelOrderAsStaff, undefined);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [other, setOther] = useState("");

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="min-h-11 rounded-lg border border-red-300 bg-white px-4 font-semibold text-red-800 hover:bg-red-50">
        Cancel this order…
      </button>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => run(fd));
      }}
      className="rounded-xl border border-red-200 bg-red-50/40 p-4"
    >
      <FormMessage state={state} />
      <input type="hidden" name="orderId" value={orderId} />
      <label htmlFor="staff-reason" className="mb-1 block text-sm font-semibold">Reason (the shopper and the shop both see this)</label>
      <select
        id="staff-reason"
        name="reason"
        required
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="mb-3 block min-h-11 w-full rounded-lg border border-line bg-white px-3"
      >
        <option value="" disabled>Choose a reason…</option>
        {STAFF_CANCEL_REASONS.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>
      {reason === "Other" && (
        <>
          <label htmlFor="staff-other" className="mb-1 block text-sm font-semibold">Type the reason</label>
          <input
            id="staff-other"
            name="other"
            maxLength={200}
            value={other}
            onChange={(e) => setOther(e.target.value)}
            className="mb-3 block h-11 w-full rounded-lg border border-line bg-white px-3"
          />
        </>
      )}
      <p className="mb-3 text-sm">The order is cancelled straight away, both sides are emailed, and it&apos;s recorded in the Activity log under your name.</p>
      <div className="flex flex-wrap gap-2">
        <SubmitButton className="bg-red-700! text-white! hover:bg-red-800!">{pending ? "Cancelling…" : "Cancel the order"}</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="min-h-12 rounded-lg border border-line bg-white px-5 font-semibold hover:bg-paper">
          Keep the order
        </button>
      </div>
    </form>
  );
}
