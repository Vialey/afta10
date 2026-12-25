// Fee rules are PLACEHOLDERS until the founder confirms pricing (see docs/DECISIONS.md).
import { getItem, getVendor } from "./data";
import { localParts } from "./hours";
import type { Fulfilment } from "./types";

export const SERVICE_FEE_RATE = 0.05;
export const BASE_DELIVERY_CENTS = 500;
const PER_MILE_CENTS = 200;
export const AFTER_MIDNIGHT_CENTS = 300; // between midnight and 6 a.m.

export interface CartLine {
  itemId: string;
  qty: number;
}

export interface VendorOrderTotals {
  vendorId: string;
  lines: { itemId: string; qty: number; priceCents: number }[];
  subtotalCents: number;
  deliveryFeeCents: number;
  serviceFeeCents: number;
  totalCents: number;
}

/** A cart with items from several vendors becomes one order per vendor. */
export function splitAndPrice(cart: CartLine[], fulfilment: Fulfilment, hasPlus: boolean, at: Date): VendorOrderTotals[] {
  const byVendor = new Map<string, VendorOrderTotals["lines"]>();
  for (const line of cart) {
    const item = getItem(line.itemId);
    if (!item || line.qty < 1) continue;
    const lines = byVendor.get(item.vendorId) ?? [];
    lines.push({ itemId: item.id, qty: line.qty, priceCents: item.priceCents });
    byVendor.set(item.vendorId, lines);
  }
  const afterMidnight = localParts(at).minutes < 6 * 60;
  return [...byVendor.entries()].map(([vendorId, lines]) => {
    const vendor = getVendor(vendorId)!;
    const subtotalCents = lines.reduce((sum, l) => sum + l.priceCents * l.qty, 0);
    const deliveryFeeCents =
      fulfilment === "delivery" && !hasPlus
        ? BASE_DELIVERY_CENTS + Math.round(vendor.distanceMi * PER_MILE_CENTS) + (afterMidnight ? AFTER_MIDNIGHT_CENTS : 0)
        : 0;
    const serviceFeeCents = Math.round(subtotalCents * SERVICE_FEE_RATE);
    return { vendorId, lines, subtotalCents, deliveryFeeCents, serviceFeeCents, totalCents: subtotalCents + deliveryFeeCents + serviceFeeCents };
  });
}
