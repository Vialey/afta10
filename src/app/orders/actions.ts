"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/forms";
import { requireCustomer } from "@/lib/customer";
import { reorderLines, shopperCancel } from "@/lib/orders";
import { rateOrder } from "@/lib/ratings";

export type OrderAgainResult = { lines: { productId: string; qty: number; choices?: string[] }[]; missing: string[] } | { error: string };

/** The items of one of my orders that can still be bought, for "Order again". The cart is priced fresh as usual. */
export async function orderAgain(orderId: string): Promise<OrderAgainResult> {
  const user = await requireCustomer();
  const result = await reorderLines(user.id, String(orderId));
  return result ?? { error: "That order wasn't found." };
}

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
