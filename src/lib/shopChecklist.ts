// A new shop's "getting started" checklist. Pure and tested: the shop's own list and the staff "Ready?" column both use it,
// and every tick comes from what is really saved (nothing can be ticked by hand).

export const MIN_PRODUCTS = 3;

export interface ShopFacts {
  emailConfirmed: boolean;
  approval: "pending" | "approved" | "rejected";
  hasLogo: boolean;
  /** Listed (not removed) products that have a photo. */
  productsWithPhoto: number;
  hoursSet: boolean;
  offersDelivery: boolean;
  offersPickup: boolean;
  /** Delivery areas and fees chosen (vendor_profiles.delivery_plan saved). */
  deliveryChosen: boolean;
  hasPickupSpot: boolean;
  /** At least one device with phone notifications on (sound alerts are per device and only the shop's phone knows). */
  phoneAlerts: boolean;
}

export type StepKey =
  | "email"
  | "approval"
  | "logo"
  | "products"
  | "hours"
  | "handover"
  | "alerts";

export interface Step {
  key: StepKey;
  label: string;
  done: boolean;
  /** Where to fix it, or null for steps the shop can't do itself (approval). */
  href: string | null;
  /** A short "what's missing" for staff and for the shop. */
  missing: string;
  /** Counted for "ready". The alerts step is recommended, not required (staff can't see sound alerts). */
  required: boolean;
}

export function shopChecklist(f: ShopFacts): {
  steps: Step[];
  done: number;
  total: number;
  ready: boolean;
  missing: string[];
} {
  const handoverMissing = [
    ...(f.offersDelivery && !f.deliveryChosen
      ? ["delivery areas and fees"]
      : []),
    ...(f.offersPickup && !f.hasPickupSpot ? ["pickup spot"] : []),
  ];
  const steps: Step[] = [
    {
      key: "email",
      label: "Confirm your email",
      done: f.emailConfirmed,
      href: null,
      missing: "email not confirmed",
      required: true,
    },
    {
      key: "approval",
      label:
        f.approval === "rejected"
          ? "Approval: not approved (contact Afta 10 support)"
          : "Get approved by the Afta 10 team",
      done: f.approval === "approved",
      href: null,
      missing: f.approval === "rejected" ? "rejected" : "waiting for approval",
      required: true,
    },
    {
      key: "logo",
      label: "Add your logo and store colour",
      done: f.hasLogo,
      href: "/vendor-account/store",
      missing: "no logo",
      required: true,
    },
    {
      key: "products",
      label: `Add at least ${MIN_PRODUCTS} products with your own photos (${Math.min(f.productsWithPhoto, MIN_PRODUCTS)} of ${MIN_PRODUCTS})`,
      done: f.productsWithPhoto >= MIN_PRODUCTS,
      href: "/vendor-account/products",
      missing: `${f.productsWithPhoto} of ${MIN_PRODUCTS} products with photos`,
      required: true,
    },
    {
      key: "hours",
      label: "Set your opening hours",
      done: f.hoursSet,
      href: "/vendor-account/hours",
      missing: "hours not set",
      required: true,
    },
    {
      key: "handover",
      label:
        f.offersDelivery && f.offersPickup
          ? "Choose delivery areas and fees, and write your pickup spot"
          : f.offersDelivery
            ? "Choose delivery areas and fees"
            : "Write your pickup spot",
      // Until hours are saved the shop is on the default "delivery and pickup", so this waits for the hours step too.
      done: f.hoursSet && handoverMissing.length === 0,
      href: "/vendor-account/hours",
      missing: handoverMissing.length
        ? `no ${handoverMissing.join(" or ")}`
        : "hours and options not saved",
      required: true,
    },
    {
      key: "alerts",
      label: "Turn on order alerts on your phone",
      done: f.phoneAlerts,
      href: null,
      missing: "no phone alerts",
      required: false,
    },
  ];
  const required = steps.filter((s) => s.required);
  const done = required.filter((s) => s.done).length;
  return {
    steps,
    done,
    total: required.length,
    ready: done === required.length,
    missing: required.filter((s) => !s.done).map((s) => s.missing),
  };
}
