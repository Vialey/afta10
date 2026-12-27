// Prices a basket of real vendor products. Pure: the server loads products from the database and
// passes them in, so the same rules are used for the cart preview and when the order is placed.
// Fee amounts are PLACEHOLDERS until the founder confirms pricing (see docs/DECISIONS.md).
import { DEFAULT_PLAN, deliveryFee, type DeliveryPlan } from "./delivery";
import { SERVICE_FEE_RATE } from "./fees";
import type { Fulfilment } from "./types";

export const MAX_QTY = 20;
export const MAX_LINES = 30;
export const MAX_VENDORS = 5;

export interface BasketLine {
  productId: string;
  qty: number;
}

/** What the server knows about a product right now. `available` is false if it is archived, out of stock or the store isn't live. */
export interface PricedProduct {
  id: string;
  name: string;
  priceCents: number;
  vendorId: string;
  vendorName: string;
  available: boolean;
  /** Whether the shop can take an order now (open hours, not paused), its status text, and what it offers. */
  shopOpen: boolean;
  shopLabel: string;
  offers: Fulfilment[];
  /** Where the shop delivers and its fees (DEFAULT_PLAN if it never chose). */
  delivery?: DeliveryPlan;
}

export interface VendorQuote {
  vendorId: string;
  vendorName: string;
  lines: { productId: string; name: string; qty: number; priceCents: number }[];
  subtotalCents: number;
  deliveryFeeCents: number;
  /** True when no address is chosen yet and the shop charges by area: the fee shown is its lowest ("from"). */
  deliveryFeeFrom: boolean;
  /** True when this shop won't deliver this order (area not served, under its minimum): the fee is 0 and the order is blocked. */
  deliveryRefused: boolean;
  serviceFeeCents: number;
  totalCents: number;
  /** Why this shop's order can't be placed right now (closed, paused, no delivery…), or null. */
  problem: string | null;
}

export interface Quote {
  orders: VendorQuote[];
  /** Basket lines that can't be ordered right now (removed from the totals). */
  unavailable: { productId: string; name: string | null }[];
  totalCents: number;
  /** A problem that stops checkout, e.g. too many shops in one order. */
  problem: string | null;
}

/** Joins repeated products, drops nonsense, caps quantities. */
export function cleanBasket(lines: unknown): BasketLine[] {
  if (!Array.isArray(lines)) return [];
  const merged = new Map<string, number>();
  for (const l of lines) {
    if (!l || typeof l !== "object") continue;
    const { productId, qty } = l as Record<string, unknown>;
    if (typeof productId !== "string" || !/^[\w-]{1,64}$/.test(productId)) continue;
    const n = typeof qty === "number" && Number.isInteger(qty) ? qty : 0;
    if (n < 1) continue;
    merged.set(productId, Math.min(MAX_QTY, (merged.get(productId) ?? 0) + n));
  }
  return [...merged.entries()].slice(0, MAX_LINES).map(([productId, qty]) => ({ productId, qty }));
}

/**
 * One order per vendor: items, the shop's own delivery fee for `area` (delivery only, see delivery.ts), 5% service fee.
 * area: the delivery address's town or district; undefined while no address is chosen (fees then show as "from").
 */
export function priceBasket(lines: BasketLine[], products: Map<string, PricedProduct>, fulfilment: Fulfilment, at: Date, area?: string | null): Quote {
  const plans = new Map<string, DeliveryPlan>();
  const byVendor = new Map<string, VendorQuote>();
  const unavailable: Quote["unavailable"] = [];
  for (const line of lines) {
    const p = products.get(line.productId);
    if (!p || !p.available) {
      unavailable.push({ productId: line.productId, name: p?.name ?? null });
      continue;
    }
    const shopProblem = !p.shopOpen
      ? p.shopLabel
      : !p.offers.includes(fulfilment)
        ? fulfilment === "delivery"
          ? "This shop doesn't deliver: choose pickup, or remove its items."
          : "This shop doesn't do pickup: choose delivery, or remove its items."
        : null;
    const q = byVendor.get(p.vendorId) ?? { vendorId: p.vendorId, vendorName: p.vendorName, lines: [], subtotalCents: 0, deliveryFeeCents: 0, deliveryFeeFrom: false, deliveryRefused: false, serviceFeeCents: 0, totalCents: 0, problem: shopProblem };
    plans.set(p.vendorId, p.delivery ?? DEFAULT_PLAN);
    q.lines.push({ productId: p.id, name: p.name, qty: line.qty, priceCents: p.priceCents });
    q.subtotalCents += p.priceCents * line.qty;
    byVendor.set(p.vendorId, q);
  }
  const orders = [...byVendor.values()].map((q) => {
    let deliveryFeeCents = 0;
    let deliveryFeeFrom = false;
    let deliveryRefused = false;
    let problem = q.problem;
    if (fulfilment === "delivery") {
      const plan = plans.get(q.vendorId) ?? DEFAULT_PLAN;
      const fee = deliveryFee(plan, area, q.subtotalCents, at);
      if (fee.ok) {
        deliveryFeeCents = fee.feeCents;
        deliveryFeeFrom = area === undefined && plan.everywhereCents === null;
      } else {
        deliveryRefused = true;
        problem ??= fee.reason;
      }
    }
    const serviceFeeCents = Math.round(q.subtotalCents * SERVICE_FEE_RATE);
    return { ...q, problem, deliveryFeeCents, deliveryFeeFrom, deliveryRefused, serviceFeeCents, totalCents: q.subtotalCents + deliveryFeeCents + serviceFeeCents };
  });
  const shopIssue = orders.find((o) => o.problem);
  const problem =
    orders.length > MAX_VENDORS
      ? `You can order from up to ${MAX_VENDORS} shops at once. Remove items from some shops first.`
      : shopIssue
        ? `${shopIssue.vendorName}: ${shopIssue.problem}`
        : null;
  return { orders, unavailable, totalCents: orders.reduce((s, o) => s + o.totalCents, 0), problem };
}
