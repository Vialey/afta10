// Where a shop delivers and what it charges. Pure rules, tested in __tests__/delivery.test.ts.
// Stored as JSON in vendor_profiles.delivery_plan; null means the shop hasn't chosen yet and keeps the old
// placeholder: delivers to every area for BASE_DELIVERY_CENTS, plus AFTER_MIDNIGHT_CENTS between midnight and 6 a.m.
// The delivery fee belongs to the shop; Afta 10's service fee is separate (see fees.ts).
import { AREAS, canonicalArea } from "./areas";
import { AFTER_MIDNIGHT_CENTS, BASE_DELIVERY_CENTS } from "./fees";
import { localParts } from "./hours";
import { formatEC } from "./money";

export const MAX_DELIVERY_FEE_CENTS = 20_000; // EC$ 200
export const MAX_MIN_ORDER_CENTS = 50_000; // EC$ 500
export const MAX_LATE_EXTRA_CENTS = 5_000; // EC$ 50
/** "After midnight" means from midnight until this hour, St. Vincent time. */
export const LATE_UNTIL_HOUR = 6;

export interface DeliveryPlan {
  /** One fee for every area (including places not on the list), or null when the shop chose areas one by one. */
  everywhereCents: number | null;
  /** Fee for each chosen area, by its listed name. Used only when everywhereCents is null. */
  fees: Record<string, number>;
  /** Smallest items total (before fees) the shop delivers. 0 = no minimum. */
  minOrderCents: number;
  /** Added to the delivery fee from midnight until LATE_UNTIL_HOUR. */
  lateExtraCents: number;
}

/** What a shop that never chose gets: today's placeholder fees, everywhere. */
export const DEFAULT_PLAN: DeliveryPlan = { everywhereCents: BASE_DELIVERY_CENTS, fees: {}, minOrderCents: 0, lateExtraCents: AFTER_MIDNIGHT_CENTS };

const cents = (n: unknown, max: number) => (typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= max ? n : null);

/** Reads the stored JSON. Anything unreadable falls back to the default plan, so a bad row never blocks orders. */
export function parseDeliveryPlan(json: string | null | undefined): DeliveryPlan {
  if (!json) return DEFAULT_PLAN;
  try {
    const raw = JSON.parse(json) as Record<string, unknown>;
    const everywhere = raw.everywhereCents === null ? null : cents(raw.everywhereCents, MAX_DELIVERY_FEE_CENTS);
    const fees: Record<string, number> = {};
    if (raw.fees && typeof raw.fees === "object") {
      for (const [area, fee] of Object.entries(raw.fees as Record<string, unknown>)) {
        const name = canonicalArea(area);
        const c = cents(fee, MAX_DELIVERY_FEE_CENTS);
        if (name && c !== null) fees[name] = c;
      }
    }
    if (everywhere === null && raw.everywhereCents !== null) return DEFAULT_PLAN;
    if (everywhere === null && !Object.keys(fees).length) return DEFAULT_PLAN;
    return {
      everywhereCents: everywhere,
      fees: everywhere === null ? fees : {},
      minOrderCents: cents(raw.minOrderCents, MAX_MIN_ORDER_CENTS) ?? 0,
      lateExtraCents: cents(raw.lateExtraCents, MAX_LATE_EXTRA_CENTS) ?? 0,
    };
  } catch {
    return DEFAULT_PLAN;
  }
}

export const isLate = (at: Date) => localParts(at).minutes < LATE_UNTIL_HOUR * 60;

export type FeeAnswer = { ok: true; feeCents: number } | { ok: false; reason: string };

/**
 * The delivery fee to `area` for an items total of `subtotalCents` at time `at`, or why the shop won't deliver.
 * area undefined = the shopper hasn't picked an address yet: the answer is the lowest fee ("from"), never a refusal for the area.
 */
export function deliveryFee(plan: DeliveryPlan, area: string | null | undefined, subtotalCents: number, at: Date): FeeAnswer {
  if (plan.minOrderCents && subtotalCents < plan.minOrderCents) return { ok: false, reason: `Delivery needs at least ${formatEC(plan.minOrderCents)} of items from this shop.` };
  const late = isLate(at) ? plan.lateExtraCents : 0;
  if (plan.everywhereCents !== null) return { ok: true, feeCents: plan.everywhereCents + late };
  if (area === undefined) return { ok: true, feeCents: Math.min(...Object.values(plan.fees)) + late };
  const name = canonicalArea(area);
  if (!name) return { ok: false, reason: `This shop only delivers to some areas, and “${(area ?? "").trim() || "no area"}” isn't on the list. Edit your address and choose your town or district.` };
  const fee = plan.fees[name];
  if (fee === undefined) return { ok: false, reason: `This shop doesn't deliver to ${name}. Choose pickup, or remove its items.` };
  return { ok: true, feeCents: fee + late };
}

/** "Delivers everywhere" / "Delivers to Kingstown, Arnos Vale and 3 more" for store pages. */
export function deliversToLabel(plan: DeliveryPlan, show = 3): string {
  if (plan.everywhereCents !== null) return "Delivers everywhere";
  const areas = AREAS.filter((a) => a in plan.fees);
  if (areas.length <= show + 1) return `Delivers to ${listJoin(areas)}`;
  return `Delivers to ${areas.slice(0, show).join(", ")} and ${areas.length - show} more`;
}

const listJoin = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Every area the shop delivers to with its fee, for the full list on a store page. */
export function feeList(plan: DeliveryPlan): { area: string; feeCents: number }[] {
  if (plan.everywhereCents !== null) return [];
  return AREAS.filter((a) => a in plan.fees).map((area) => ({ area, feeCents: plan.fees[area] }));
}

/** "EC$ 5.00" or "EC$ 5.00–EC$ 15.00" for the delivery fee range (without the late extra). */
export function feeRangeLabel(plan: DeliveryPlan): string {
  const all = plan.everywhereCents !== null ? [plan.everywhereCents] : Object.values(plan.fees);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  return lo === hi ? formatEC(lo) : `${formatEC(lo)}–${formatEC(hi)}`;
}

/** Reads a money box: "5", "5.50", "EC$ 5" → cents; "" → 0 when allowed; null when it isn't a sensible amount. */
export function moneyToCents(text: string, max: number, allowEmpty = true): number | null {
  const t = text.trim().replace(/^ec\$?\s*/i, "").replace(/,/g, "");
  if (!t) return allowEmpty ? 0 : null;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const c = Math.round(Number(t) * 100);
  return c <= max ? c : null;
}

export type PlanForm = {
  mode: string;
  everywhere: string;
  /** Area name → the fee typed for it, only for ticked areas. */
  areas: Record<string, string>;
  minOrder: string;
  lateExtra: string;
};

/** Checks what the shop typed on its "Hours & delivery" page. */
export function checkDeliveryForm(f: PlanForm): { plan: DeliveryPlan } | { errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const max = formatEC(MAX_DELIVERY_FEE_CENTS);
  let everywhereCents: number | null = null;
  const fees: Record<string, number> = {};
  if (f.mode === "areas") {
    for (const [area, text] of Object.entries(f.areas)) {
      const name = canonicalArea(area);
      if (!name) continue;
      const c = moneyToCents(text, MAX_DELIVERY_FEE_CENTS, false);
      if (c === null) errors[`fee-${name}`] = `${name}: enter a fee from EC$ 0 to ${max} (0 = free delivery).`;
      else fees[name] = c;
    }
    if (!Object.keys(fees).length && !Object.keys(errors).length) errors.areas = "Tick at least one area you deliver to.";
  } else {
    everywhereCents = moneyToCents(f.everywhere, MAX_DELIVERY_FEE_CENTS, false);
    if (everywhereCents === null) errors.everywhere = `Enter your delivery fee, from EC$ 0 to ${max} (0 = free delivery).`;
  }
  const minOrderCents = moneyToCents(f.minOrder, MAX_MIN_ORDER_CENTS);
  if (minOrderCents === null) errors.minOrder = `Enter a minimum from EC$ 0 to ${formatEC(MAX_MIN_ORDER_CENTS)}, or leave it empty.`;
  const lateExtraCents = moneyToCents(f.lateExtra, MAX_LATE_EXTRA_CENTS);
  if (lateExtraCents === null) errors.lateExtra = `Enter an extra from EC$ 0 to ${formatEC(MAX_LATE_EXTRA_CENTS)}, or leave it empty.`;
  if (Object.keys(errors).length) return { errors };
  return { plan: { everywhereCents, fees: everywhereCents === null ? fees : {}, minOrderCents: minOrderCents!, lateExtraCents: lateExtraCents! } };
}

/** Money as the text a shop sees in its form ("5.00"); empty for 0 when `blankZero`. */
export const centsToBox = (c: number, blankZero = false) => (blankZero && c === 0 ? "" : (c / 100).toFixed(2));
