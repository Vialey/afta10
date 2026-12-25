"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/forms";
import { vendorOrderStep } from "@/lib/orders";
import type { VendorAction } from "@/lib/orderFlow";
import { requireVerifiedVendor } from "@/lib/vendor";

const ACTIONS: VendorAction[] = ["accept", "decline", "ready", "complete", "cancel"];

export async function orderStep(_: FormState, f: FormData): Promise<FormState> {
  const vendor = await requireVerifiedVendor();
  const action = ACTIONS.find((a) => a === f.get("action"));
  if (!action) return { error: "Unknown step." };
  const result = await vendorOrderStep(vendor, String(f.get("orderId") ?? ""), action, {
    reason: String(f.get("reason") ?? ""),
    code: String(f.get("code") ?? ""),
  });
  revalidatePath("/vendor-account/orders");
  return "error" in result ? { error: result.error } : { notice: result.notice };
}
