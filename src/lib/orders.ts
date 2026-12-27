import "server-only";
import { pushToUser } from "@/lib/push";
// Real orders: quoting a basket and placing orders, always with prices read from the database here,
// never from the browser. Payment is "pretend" until a payment provider is chosen: no money moves.
import { randomInt, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { addresses, db, orderItems, orders, products, users, vendorProfiles, type Order, type User } from "@/db";
import { newOrderEmail, orderUpdateEmail } from "@/lib/emails";
import { siteUrl } from "@/lib/env";
import { ACCEPT_WINDOW_MINUTES, MAX_HANDOFF_ATTEMPTS, OPEN_STATUSES, VENDOR_REASONS, shopperCanCancel, vendorMove, type VendorAction, pickupSpotFor } from "@/lib/orderFlow";
import { unreadCounts } from "@/lib/chat";
import { parseDeliveryPlan } from "@/lib/delivery";
import { parseOptions, resolveChoices } from "@/lib/productOptions";
import { cleanBasket, priceBasket, type BasketLine, type PricedProduct, type Quote } from "@/lib/pricing";
import { availability, shopSettings } from "@/lib/shopHours";
import { emailProvider, EmailSendError } from "@/lib/providers/email";
import type { Fulfilment } from "@/lib/types";

/** Sends an order email without ever stopping the order step if email fails. Logs the reason only. */
export async function notifyUser(userId: string, message: { subject: string; text: string; html: string }) {
  try {
    const to = await db.select({ email: users.email }).from(users).where(eq(users.id, userId)).get();
    if (to) await emailProvider().send({ to: to.email, ...message });
  } catch (e) {
    console.error(`[email] Could not send an order email: ${e instanceof EmailSendError ? e.message : "unexpected error"}`);
  }
}

/** Current details of the products in a basket. Products from stores that aren't approved and active count as unavailable. */
async function loadProducts(ids: string[], at: Date): Promise<Map<string, PricedProduct>> {
  if (!ids.length) return new Map();
  const rows = await db
    .select({ product: products, profile: vendorProfiles, status: users.status })
    .from(products)
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, products.vendorId))
    .innerJoin(users, eq(users.id, products.vendorId))
    .where(inArray(products.id, ids))
    .all();
  return new Map(
    rows.map(({ product: p, profile, status }) => {
      const shop = availability(shopSettings(profile), at);
      return [
        p.id,
        {
          id: p.id,
          name: p.name,
          priceCents: p.priceCents,
          vendorId: p.vendorId,
          vendorName: profile.businessName,
          available: !p.archived && p.inStock && profile.approval === "approved" && status === "active",
          shopOpen: shop.open,
          shopLabel: shop.label,
          offers: shop.offers,
          delivery: parseDeliveryPlan(profile.deliveryPlan),
          options: parseOptions(p.options),
        },
      ];
    }),
  );
}

/** area: the delivery address's town or district; leave it out while no address is chosen (fees show as "from"). */
export async function quoteBasket(rawLines: unknown, fulfilment: Fulfilment, at = new Date(), area?: string | null): Promise<Quote> {
  const lines = cleanBasket(rawLines);
  return priceBasket(lines, await loadProducts(lines.map((l) => l.productId), at), fulfilment, at, area);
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
  // The delivery fee depends on where it goes, so the address is read (from the shopper's own saved addresses) first.
  let address: typeof addresses.$inferSelect | undefined;
  if (input.fulfilment === "delivery" && input.addressId)
    address = await db.select().from(addresses).where(and(eq(addresses.id, input.addressId), eq(addresses.userId, customer.id))).get();
  const quote = await quoteBasket(input.lines, input.fulfilment, at, address?.area);
  if (!quote.orders.length) return { error: "Your cart is empty.", quote };
  if (quote.unavailable.length) return { error: "Some items are no longer available. Review your cart and try again.", quote };
  if (quote.problem) return { error: quote.problem, quote };
  if (input.fulfilment === "delivery" && !address) return { error: "Choose a delivery address, or switch to pickup." };
  if (quote.totalCents !== input.expectedTotalCents) return { error: "Prices have changed since you opened this page. Check the new total and place the order again.", quote };

  let deliveryAddress: string | null = null;
  let deliveryNotes: string | null = null;
  if (address) {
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
      await tx.insert(orderItems).values(o.lines.map((l) => ({ id: randomUUID(), orderId, productId: l.productId, name: l.name, qty: l.qty, priceCents: l.priceCents, optionsLabel: l.label, choiceIds: l.choices.length ? JSON.stringify(l.choices) : null })));
    }
  });
  for (const [i, o] of quote.orders.entries()) {
    await notifyUser(o.vendorId, newOrderEmail(orderIds[i], ACCEPT_WINDOW_MINUTES, siteUrl()));
    await pushToUser(o.vendorId, { kind: "shop-new-order", orderId: orderIds[i] });
  }
  return { ok: true, checkoutId, orderIds };
}

/**
 * Cancels new orders the shop didn't accept in time. Runs whenever orders are looked at (there is no
 * background timer on the current hosting plan), so a late order is cancelled the moment anyone checks.
 */
export async function expireStaleOrders(now = new Date()) {
  const cutoff = new Date(now.getTime() - ACCEPT_WINDOW_MINUTES * 60_000);
  const expired = await db
    .update(orders)
    .set({ status: "cancelled", cancelledAt: now, cancelledBy: "system", cancelReason: "The shop didn't accept the order in time." })
    .where(and(eq(orders.status, "placed"), lte(orders.placedAt, cutoff)))
    .returning({ id: orders.id, customerId: orders.customerId });
  for (const o of expired) {
    if (!o.customerId) continue;
    await notifyUser(o.customerId, orderUpdateEmail(o.id, "cancelled", siteUrl()));
    await pushToUser(o.customerId, { kind: "shopper-update", orderId: o.id, status: "cancelled" });
  }
}

/** Moves an order on only if it is still in the status we read, so two clicks can't both succeed. */
async function moveOrder(o: Order, set: Partial<Order>) {
  const res = await db
    .update(orders)
    .set(set)
    .where(and(eq(orders.id, o.id), eq(orders.status, o.status)))
    .returning({ id: orders.id });
  return res.length > 0;
}

export type StepResult = { ok: true; notice: string } | { error: string };

/** A shop's step on one of its own orders: accept, decline, mark ready, complete (with the hand-off code) or cancel. */
export async function vendorOrderStep(
  vendor: Pick<User, "id" | "role">,
  orderId: string,
  action: VendorAction,
  extra: { reason?: string; code?: string } = {},
  now = new Date(),
): Promise<StepResult> {
  if (vendor.role !== "vendor") return { error: "Only the shop can do this." };
  await expireStaleOrders(now);
  const o = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.vendorId, vendor.id))).get();
  if (!o) return { error: "That order wasn't found." };
  const to = vendorMove(o.status, action);
  if (!to) return { error: o.status === "cancelled" ? "This order was already cancelled." : "That step isn't possible for this order any more." };

  let set: Partial<Order> = { status: to };
  if (action === "accept") set.acceptedAt = now;
  if (action === "ready") set.readyAt = now;
  if (action === "decline" || action === "cancel") {
    const reason = VENDOR_REASONS.find((r) => r === extra.reason);
    if (!reason) return { error: "Choose a reason so the shopper knows what happened." };
    set = { ...set, cancelledAt: now, cancelledBy: "vendor", cancelReason: reason };
  }
  if (action === "complete") {
    if (o.handoffAttempts >= MAX_HANDOFF_ATTEMPTS) return { error: "Too many wrong codes. Contact Afta 10 support to complete this order." };
    if ((extra.code ?? "").trim() !== o.handoffCode) {
      await db.update(orders).set({ handoffAttempts: sql`${orders.handoffAttempts} + 1` }).where(eq(orders.id, o.id));
      const left = MAX_HANDOFF_ATTEMPTS - o.handoffAttempts - 1;
      return { error: left > 0 ? `That code is wrong. Ask the shopper for the 4-digit code on their order page (${left} tries left).` : "Too many wrong codes. Contact Afta 10 support to complete this order." };
    }
    set.completedAt = now;
  }
  if (!(await moveOrder(o, set))) return { error: "This order changed just now. The page has been refreshed." };

  if (o.customerId && (to === "accepted" || to === "ready" || to === "cancelled")) {
    await notifyUser(o.customerId, orderUpdateEmail(o.id, to, siteUrl()));
    await pushToUser(o.customerId, { kind: "shopper-update", orderId: o.id, status: to });
  }
  const notices: Record<VendorAction, string> = {
    accept: "Order accepted. The shopper has been told.",
    decline: "Order declined. The shopper has been told.",
    ready: "Marked as ready. The shopper has been told.",
    complete: "Code correct: order completed.",
    cancel: "Order cancelled. The shopper has been told.",
  };
  return { ok: true, notice: notices[action] };
}

/** The shopper cancels their own order, only before the shop accepts it. */
export async function shopperCancel(customer: Pick<User, "id">, orderId: string, now = new Date()): Promise<StepResult> {
  await expireStaleOrders(now);
  const o = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.customerId, customer.id))).get();
  if (!o) return { error: "That order wasn't found." };
  if (!shopperCanCancel(o.status)) return { error: "The shop has already accepted this order, so it can't be cancelled here." };
  if (!(await moveOrder(o, { status: "cancelled", cancelledAt: now, cancelledBy: "customer", cancelReason: "You cancelled the order." }))) return { error: "This order changed just now." };
  await pushToUser(o.vendorId, { kind: "shop-cancelled", orderId: o.id });
  return { ok: true, notice: "Your order was cancelled. No money was taken." };
}

/**
 * A shop's orders: everything still open, plus the latest finished ones. The shopper is shown by first name only;
 * the delivery address only while the shop has accepted the order and is preparing or delivering it.
 */
export async function vendorOrders(vendorId: string, now = new Date()) {
  await expireStaleOrders(now);
  const rows = await db
    .select({ order: orders, shopperName: users.legalName })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.customerId))
    .where(eq(orders.vendorId, vendorId))
    .orderBy(desc(orders.placedAt))
    .limit(200)
    .all();
  const open = rows.filter((r) => OPEN_STATUSES.includes(r.order.status));
  const finished = rows.filter((r) => !OPEN_STATUSES.includes(r.order.status)).slice(0, 20);
  const shown = [...open, ...finished];
  const unread = await unreadCounts("vendor", shown.map((r) => r.order.id));
  const items = shown.length ? await db.select().from(orderItems).where(inArray(orderItems.orderId, shown.map((r) => r.order.id))).all() : [];
  const view = ({ order: o, shopperName }: (typeof rows)[number]) => {
    const showAddress = o.fulfilment === "delivery" && (o.status === "accepted" || o.status === "ready");
    return {
      id: o.id,
      status: o.status,
      placedAt: o.placedAt,
      fulfilment: o.fulfilment,
      subtotalCents: o.subtotalCents,
      shopperFirstName: shopperName.split(" ")[0],
      deliveryAddress: showAddress ? o.deliveryAddress : null,
      deliveryNotes: showAddress ? o.deliveryNotes : null,
      cancelReason: o.cancelReason,
      cancelledBy: o.cancelledBy,
      handoffLocked: o.handoffAttempts >= MAX_HANDOFF_ATTEMPTS,
      unread: unread.get(o.id) ?? 0,
      items: items.filter((i) => i.orderId === o.id).map(({ name, qty, priceCents, optionsLabel }) => ({ name, qty, priceCents, optionsLabel })),
    };
  };
  return { open: open.map(view), finished: finished.map(view) };
}

/** A shopper's own orders, newest first, with the shop name. */
export async function customerOrders(customerId: string) {
  await expireStaleOrders();
  return db
    .select({ order: orders, vendorName: vendorProfiles.businessName })
    .from(orders)
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, orders.vendorId))
    .where(eq(orders.customerId, customerId))
    .orderBy(desc(orders.placedAt))
    .all();
}

/**
 * "Order again": the items of one of this shopper's orders that can still be bought (product listed and in stock, shop
 * approved and active), as cart lines, plus the names of those that can't. Prices are not copied: the cart is priced fresh.
 */
export async function reorderLines(customerId: string, orderId: string): Promise<{ lines: BasketLine[]; missing: string[] } | null> {
  const own = await db.select({ id: orders.id }).from(orders).where(and(eq(orders.id, orderId), eq(orders.customerId, customerId))).get();
  if (!own) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).all();
  const now = await loadProducts(items.flatMap((i) => (i.productId ? [i.productId] : [])), new Date());
  const lines: BasketLine[] = [];
  const missing: string[] = [];
  for (const it of items) {
    const p = it.productId ? now.get(it.productId) : undefined;
    const choices = readChoiceIds(it.choiceIds);
    const shown = it.optionsLabel ? `${it.name} (${it.optionsLabel})` : it.name;
    if (!p?.available) missing.push(shown);
    else if (!resolveChoices(p.options ?? [], choices).ok) missing.push(`${shown}: its choices changed`);
    else lines.push(choices.length ? { productId: p.id, qty: it.qty, choices } : { productId: p.id, qty: it.qty });
  }
  return { lines: cleanBasket(lines), missing };
}

function readChoiceIds(json: string | null): string[] {
  try {
    const v = json ? (JSON.parse(json) as unknown) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** One order, only if it belongs to this shopper. */
export async function customerOrder(customerId: string, orderId: string) {
  await expireStaleOrders();
  const row = await db
    .select({ order: orders, vendorName: vendorProfiles.businessName, vendorArea: vendorProfiles.area, spot: vendorProfiles.pickupSpot })
    .from(orders)
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, orders.vendorId))
    .where(and(eq(orders.id, orderId), eq(orders.customerId, customerId)))
    .get();
  if (!row) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).all();
  const { spot, ...rest } = row;
  // The shop's pickup directions leave the server only while the shop has accepted and not yet finished this pickup order.
  return { ...rest, pickupSpot: pickupSpotFor(row.order, spot), items };
}

/** New orders waiting for this shop to accept, newest first (ids only): what the order alert checks every few seconds. */
export async function waitingOrderIds(vendorId: string, now = new Date()) {
  await expireStaleOrders(now);
  const rows = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.vendorId, vendorId), eq(orders.status, "placed")))
    .orderBy(desc(orders.placedAt))
    .limit(50)
    .all();
  return rows.map((r) => r.id);
}
