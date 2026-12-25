"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { cancelMyOrder } from "../actions";

export function CancelOrder({ orderId }: { orderId: string }) {
  const [state, action] = useActionState<FormState, FormData>(cancelMyOrder, undefined);
  return (
    <details className="mt-3">
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-red-700 underline">Cancel this order</summary>
      <form action={action} className="mt-2">
        <FormMessage state={state} />
        <p className="mb-2 text-sm">You can cancel until the shop accepts. Are you sure?</p>
        <input type="hidden" name="orderId" value={orderId} />
        <SubmitButton>Yes, cancel the order</SubmitButton>
      </form>
    </details>
  );
}
