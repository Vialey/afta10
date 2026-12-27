"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/forms";
import { db, vendorProfiles } from "@/db";
import { checkDeliveryForm, type DeliveryPlan } from "@/lib/delivery";
import { checkPickupSpot } from "@/lib/orderFlow";
import { DAY_NAMES, dayFromForm } from "@/lib/shopHours";
import type { DayHours } from "@/lib/types";
import { requireVerifiedVendor } from "@/lib/vendor";

const refresh = () => {
  for (const p of ["/vendor-account/hours", "/vendor-account/orders", "/vendor-account"]) revalidatePath(p);
};

export async function saveHours(_: FormState, f: FormData): Promise<FormState> {
  const vendor = await requireVerifiedVendor();
  const offersDelivery = f.get("delivery") === "on";
  const offersPickup = f.get("pickup") === "on";
  const fieldErrors: Record<string, string> = {};
  if (!offersDelivery && !offersPickup) fieldErrors.offers = "Choose delivery, pickup, or both.";
  const spot = checkPickupSpot(String(f.get("pickupSpot") ?? ""), offersPickup);
  if ("error" in spot) fieldErrors.pickupSpot = spot.error;

  // Delivery areas and fees: only read when the shop delivers; otherwise its saved choice is kept for next time.
  let deliveryPlan: DeliveryPlan | null = null;
  if (offersDelivery) {
    const areas: Record<string, string> = {};
    for (const a of f.getAll("area")) areas[String(a)] = String(f.get(`fee-${String(a)}`) ?? "");
    const checked = checkDeliveryForm({
      mode: String(f.get("deliveryMode") ?? "everywhere"),
      everywhere: String(f.get("everywhere") ?? ""),
      areas,
      minOrder: String(f.get("minOrder") ?? ""),
      lateExtra: String(f.get("lateExtra") ?? ""),
    });
    if ("errors" in checked) Object.assign(fieldErrors, checked.errors);
    else deliveryPlan = checked.plan;
  }

  let hours: "always" | (DayHours | null)[] = "always";
  if (f.get("always") !== "on") {
    hours = DAY_NAMES.map((name, d) => {
      if (f.get(`closed-${d}`) === "on") return null;
      const day = dayFromForm(String(f.get(`open-${d}`) ?? ""), String(f.get(`close-${d}`) ?? ""));
      if ("error" in day) {
        fieldErrors[`day-${d}`] = `${name}: ${day.error.toLowerCase()}`;
        return null;
      }
      return day;
    });
    if (!Object.keys(fieldErrors).some((k) => k.startsWith("day-")) && hours.every((d) => d === null)) fieldErrors.always = "Your shop is closed every day. Open at least one day, or use “Pause orders” instead.";
  }
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: "Please fix the highlighted parts." };

  await db.update(vendorProfiles).set({ hours: JSON.stringify(hours), hoursSetAt: new Date(), offersDelivery, offersPickup, pickupSpot: "value" in spot ? spot.value : null, ...(deliveryPlan ? { deliveryPlan: JSON.stringify(deliveryPlan) } : {}) }).where(eq(vendorProfiles.userId, vendor.id));
  refresh();
  return { notice: "Saved. Shoppers now see your hours." };
}

export async function setPaused(f: FormData) {
  const vendor = await requireVerifiedVendor();
  await db.update(vendorProfiles).set({ paused: f.get("paused") === "true" }).where(eq(vendorProfiles.userId, vendor.id));
  refresh();
}
