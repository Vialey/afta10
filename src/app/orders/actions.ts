"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/forms";
import { requireCustomer } from "@/lib/customer";
import { shopperCancel } from "@/lib/orders";

export async function cancelMyOrder(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireCustomer();
  const id = String(f.get("orderId") ?? "");
  const result = await shopperCancel(user, id);
  revalidatePath(`/orders/${id}`);
  return "error" in result ? { error: result.error } : { notice: result.notice };
}
