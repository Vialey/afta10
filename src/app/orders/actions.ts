"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/forms";
import { requireCustomer } from "@/lib/customer";
import { shopperCancel } from "@/lib/orders";
import { rateOrder } from "@/lib/ratings";

export async function cancelMyOrder(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireCustomer();
  const id = String(f.get("orderId") ?? "");
  const result = await shopperCancel(user, id);
  revalidatePath(`/orders/${id}`);
  return "error" in result ? { error: result.error } : { notice: result.notice };
}

export async function rateMyOrder(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireCustomer();
  const id = String(f.get("orderId") ?? "");
  const stars = String(f.get("stars") ?? "");
  const note = String(f.get("note") ?? "");
  const result = await rateOrder(user, id, stars, note);
  if ("error" in result) return { error: result.error, values: { stars, note } };
  revalidatePath(`/orders/${id}`);
  return { notice: result.notice };
}
