"use server";

import { redirect } from "next/navigation";
import { requireCustomer } from "@/lib/customer";
import { placeOrders } from "@/lib/orders";
import { hit } from "@/lib/rateLimit";

export type CheckoutState = { error: string; at: number } | undefined;

export async function placeOrder(_: CheckoutState, f: FormData): Promise<CheckoutState> {
  const user = await requireCustomer();
  const limit = await hit("order", user.id);
  if (!limit.ok) return { error: limit.message, at: Date.now() };
  let lines: unknown = [];
  try {
    lines = JSON.parse(String(f.get("lines") ?? "[]"));
  } catch {
    /* treated as an empty cart */
  }
  const result = await placeOrders(user, {
    lines,
    fulfilment: f.get("fulfilment") === "pickup" ? "pickup" : "delivery",
    addressId: String(f.get("addressId") ?? "") || null,
    expectedTotalCents: Number(f.get("expectedTotal")),
  });
  if ("error" in result) return { error: result.error, at: Date.now() };
  redirect(`/orders?placed=${result.checkoutId}`);
}
