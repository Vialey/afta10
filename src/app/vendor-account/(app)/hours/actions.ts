"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/forms";
import { db, vendorProfiles } from "@/db";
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

  await db.update(vendorProfiles).set({ hours: JSON.stringify(hours), hoursSetAt: new Date(), offersDelivery, offersPickup, pickupSpot: "value" in spot ? spot.value : null }).where(eq(vendorProfiles.userId, vendor.id));
  refresh();
  return { notice: "Saved. Shoppers now see your hours." };
}

export async function setPaused(f: FormData) {
  const vendor = await requireVerifiedVendor();
  await db.update(vendorProfiles).set({ paused: f.get("paused") === "true" }).where(eq(vendorProfiles.userId, vendor.id));
  refresh();
}
