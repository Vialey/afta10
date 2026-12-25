import "server-only";
// Real orders: quoting a basket and placing orders, always with prices read from the database here,
// never from the browser. Payment is "pretend" until a payment provider is chosen: no money moves.
import { randomInt, randomUUID } from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import { addresses, db, orderItems, orders, products, users, vendorProfiles, type User } from "@/db";
import { cleanBasket, priceBasket, type PricedProduct, type Quote } from "@/lib/pricing";
import type { Fulfilment } from "@/lib/types";

/** Current details of the products in a basket. Products from stores that aren't approved and active count as unavailable. */
async function loadProducts(ids: string[]): Promise<Map<string, PricedProduct>> {
  if (!ids.length) return new Map();
  const rows = await db
    .select({ product: products, vendorName: vendorProfiles.businessName, approval: vendorProfiles.approval, status: users.status })
    .from(products)
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, products.vendorId))
    .innerJoin(users, eq(users.id, products.vendorId))
    .where(inArray(products.id, ids))
    .all();
  return new Map(
    rows.map(({ product: p, vendorName, approval, status }) => [
      p.id,
      { id: p.id, name: p.name, priceCents: p.priceCents, vendorId: p.vendorId, vendorName, available: !p.archived && p.inStock && approval === "approved" && status === "active" },
    ]),
  );
}

export async function quoteBasket(rawLines: unknown, fulfilment: Fulfilment, at = new Date()): Promise<Quote> {
  const lines = cleanBasket(rawLines);
  return priceBasket(lines, await loadProducts(lines.map((l) => l.productId)), fulfilment, at);
}

export type PlaceResult = { ok: true; checkoutId: string; orderIds: string[] } | { error: string; quote?: Quote };

/**
 * Places one order per shop. Refuses if anything in the basket is no longer available, or if the total
 * the shopper saw (expectedTotalCents) is not today's total, so nobody pays a price they didn't see.
 */
export async function placeOrders(
  customer: Pick<User, "id" | "role">,
  input: { lines: unknown; fulfilment: Fulfilment; addressId?: string | null; expectedTotalCents: number },
  at = new Date(),
): Promise<PlaceResult> {
  if (customer.role !== "customer") return { error: "Only shopper accounts can place orders." };
  const quote = await quoteBasket(input.lines, input.fulfilment, at);
  if (!quote.orders.length) return { error: "Your cart is empty.", quote };
  if (quote.unavailable.length) return { error: "Some items are no longer available. Review your cart and try again.", quote };
  if (quote.problem) return { error: quote.problem, quote };
  if (quote.totalCents !== input.expectedTotalCents) return { error: "Prices have changed since you opened this page. Check the new total and place the order again.", quote };

  let deliveryAddress: string | null = null;
  let deliveryNotes: string | null = null;
  if (input.fulfilment === "delivery") {
    const address = input.addressId
      ? await db.select().from(addresses).where(and(eq(addresses.id, input.addressId), eq(addresses.userId, customer.id))).get()
      : undefined;
    if (!address) return { error: "Choose a delivery address, or switch to pickup." };
    deliveryAddress = `${address.line}, ${address.area}`;
    deliveryNotes = address.notes;
  }

  const checkoutId = randomUUID();
  const orderIds: string[] = [];
  await db.transaction(async (tx) => {
    for (const o of quote.orders) {
      const orderId = randomUUID();
      orderIds.push(orderId);
      await tx.insert(orders).values({
        id: orderId,
        vendorId: o.vendorId,
        customerId: customer.id,
        checkoutId,
        placedAt: at,
        status: "placed",
        fulfilment: input.fulfilment,
        subtotalCents: o.subtotalCents,
        deliveryFeeCents: o.deliveryFeeCents,
        serviceFeeCents: o.serviceFeeCents,
        totalCents: o.totalCents,
        deliveryAddress,
        deliveryNotes,
        handoffCode: String(randomInt(1000, 10000)),
        payment: "pretend",
      });
      await tx.insert(orderItems).values(o.lines.map((l) => ({ id: randomUUID(), orderId, productId: l.productId, name: l.name, qty: l.qty, priceCents: l.priceCents })));
    }
  });
  return { ok: true, checkoutId, orderIds };
}

/** A shopper's own orders, newest first, with the shop name. */
export async function customerOrders(customerId: string) {
  return db
    .select({ order: orders, vendorName: vendorProfiles.businessName })
    .from(orders)
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, orders.vendorId))
    .where(eq(orders.customerId, customerId))
    .orderBy(desc(orders.placedAt))
    .all();
}

/** One order, only if it belongs to this shopper. */
export async function customerOrder(customerId: string, orderId: string) {
  const row = await db
    .select({ order: orders, vendorName: vendorProfiles.businessName, vendorArea: vendorProfiles.area })
    .from(orders)
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, orders.vendorId))
    .where(and(eq(orders.id, orderId), eq(orders.customerId, customerId)))
    .get();
  if (!row) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).all();
  return { ...row, items };
}
