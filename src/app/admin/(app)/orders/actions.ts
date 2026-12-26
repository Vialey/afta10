"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import type { FormState } from "@/components/forms";
import { staffCancelOrder } from "@/lib/staffOrders";

export async function cancelOrderAsStaff(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireUser(["master", "admin"], "/admin/login");
  if (me.mustChangePassword) redirect("/admin/password");
  const orderId = String(f.get("orderId") ?? "");
  const res = await staffCancelOrder(me, orderId, String(f.get("reason") ?? ""), String(f.get("other") ?? ""));
  if ("error" in res) return { error: res.error, values: { reason: String(f.get("reason") ?? ""), other: String(f.get("other") ?? "") } };
  revalidatePath("/admin/orders");
  redirect(`/admin/orders/${orderId}?done=cancelled`);
}
