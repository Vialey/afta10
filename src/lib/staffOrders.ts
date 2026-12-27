import "server-only";
// Staff order desk: every order across all shops, what needs attention, and cancelling with a reason.
// Hand-off codes are never returned here, so staff can't pose as the shopper.
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, inArray, like, sql } from "drizzle-orm";
import { auditLog, db, orderItems, orderMessages, orders, users, vendorProfiles, type Order, type User } from "@/db";
import { canManageOrders } from "@/lib/auth/permissions";
import { orderUpdateEmail, shopOrderCancelledEmail } from "@/lib/emails";
import { siteUrl } from "@/lib/env";
import { attentionReasons, OPEN_STATUSES, STAFF_CANCEL_REASONS } from "@/lib/orderFlow";
import { expireStaleOrders, notifyUser } from "@/lib/orders";
import { pushToUser } from "@/lib/push";

export type DeskFilter = "attention" | "open" | "finished" | "all";

/** Midnight in St. Vincent (UTC-4 all year, no daylight saving) at the start of `now`'s day. */
export function startOfSvgDay(now: Date) {
  const local = new Date(now.getTime() - 4 * 3_600_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) + 4 * 3_600_000);
}

/** Everything the order list needs, with the attention reasons worked out. Newest first, latest 500. */
export async function deskOrders(filter: DeskFilter, search = "", now = new Date()) {
  await expireStaleOrders(now);
  const q = search.trim().replace(/^#/, "").toLowerCase();
  const rows = await db
    .select({ order: orders, shopName: vendorProfiles.businessName, shopperName: users.legalName })
    .from(orders)
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, orders.vendorId))
    .leftJoin(users, eq(users.id, orders.customerId))
    .where(/^[0-9a-f-]{1,36}$/.test(q) ? like(orders.id, `${q}%`) : q ? sql`0` : undefined)
    .orderBy(desc(orders.placedAt))
    .limit(500)
    .all();
  const flagged = new Set(
    rows.length
      ? (
          await db
            .selectDistinct({ orderId: orderMessages.orderId })
            .from(orderMessages)
            .where(and(eq(orderMessages.flagged, true), inArray(orderMessages.orderId, rows.map((r) => r.order.id))))
            .all()
        ).map((r) => r.orderId)
      : [],
  );
  const list = rows.map((r) => ({
    id: r.order.id,
    status: r.order.status,
    placedAt: r.order.placedAt,
    fulfilment: r.order.fulfilment,
    totalCents: r.order.totalCents,
    shopName: r.shopName,
    shopperName: r.shopperName ?? "Deleted account",
    cancelledBy: r.order.cancelledBy,
    attention: attentionReasons(r.order, now, flagged.has(r.order.id)),
  }));
  const keep = {
    attention: (o: (typeof list)[number]) => o.attention.length > 0,
    open: (o: (typeof list)[number]) => OPEN_STATUSES.includes(o.status),
    finished: (o: (typeof list)[number]) => !OPEN_STATUSES.includes(o.status),
    all: () => true,
  }[filter];
  return { orders: list.filter(keep), attentionCount: list.filter((o) => o.attention.length > 0).length };
}

/** Today's numbers (St. Vincent day). Sales count completed orders' totals. */
export async function deskToday(now = new Date()) {
  await expireStaleOrders(now);
  const rows = await db
    .select({ status: orders.status, cancelledBy: orders.cancelledBy, totalCents: orders.totalCents, subtotalCents: orders.subtotalCents })
    .from(orders)
    .where(gte(orders.placedAt, startOfSvgDay(now)))
    .all();
  const by = (s: Order["status"]) => rows.filter((r) => r.status === s).length;
  return {
    placed: rows.length,
    waiting: by("placed"),
    preparing: by("accepted") + by("ready"),
    completed: by("completed"),
    cancelled: by("cancelled"),
    autoCancelled: rows.filter((r) => r.status === "cancelled" && r.cancelledBy === "system").length,
    salesCents: rows.filter((r) => r.status === "completed").reduce((t, r) => t + (r.totalCents || r.subtotalCents), 0), // demo history orders have no total
  };
}

/** One order with everything staff need to help, except the hand-off code. */
export async function deskOrder(orderId: string, now = new Date()) {
  await expireStaleOrders(now);
  const row = await db
    .select({ order: orders, shopName: vendorProfiles.businessName, shopArea: vendorProfiles.area, shopPickupSpot: vendorProfiles.pickupSpot, shopperName: users.legalName })
    .from(orders)
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, orders.vendorId))
    .leftJoin(users, eq(users.id, orders.customerId))
    .where(eq(orders.id, orderId))
    .get();
  if (!row) return null;
  const [items, messages] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).all(),
    db.select().from(orderMessages).where(eq(orderMessages.orderId, orderId)).orderBy(asc(orderMessages.createdAt)).all(),
  ]);
  const order: Omit<Order, "handoffCode"> & { handoffCode?: never } = { ...row.order, handoffCode: undefined as never };
  delete order.handoffCode;
  return {
    order,
    shopName: row.shopName,
    shopArea: row.shopArea,
    shopPickupSpot: row.shopPickupSpot,
    shopperName: row.shopperName ?? "Deleted account",
    items,
    messages: messages.map((m) => ({ id: m.id, from: m.senderRole, body: m.body, flagged: m.flagged, at: m.createdAt })),
    attention: attentionReasons(row.order, now, messages.some((m) => m.flagged)),
  };
}

export type DeskResult = { ok: true; notice: string } | { error: string };

/** Staff cancel an open order with a reason. Recorded in the activity log; the shopper and the shop are emailed. */
export async function staffCancelOrder(
  actor: Pick<User, "id" | "role" | "status" | "permissions">,
  orderId: string,
  reason: string,
  other = "",
  now = new Date(),
): Promise<DeskResult> {
  if (!canManageOrders(actor)) return { error: "The master account hasn't given you permission to cancel orders." };
  const picked = STAFF_CANCEL_REASONS.find((r) => r === reason);
  if (!picked) return { error: "Choose a reason. The shopper and the shop will see it." };
  const typed = other.trim().replace(/\s+/g, " ");
  if (picked === "Other" && typed.length < 3) return { error: "Type the reason (a few words is enough)." };
  if (typed.length > 200) return { error: "Keep the reason under 200 characters." };
  const finalReason = picked === "Other" ? typed : picked;

  await expireStaleOrders(now);
  const o = await db.select().from(orders).where(eq(orders.id, orderId)).get();
  if (!o) return { error: "That order wasn't found." };
  if (!OPEN_STATUSES.includes(o.status)) return { error: "This order is already finished, so it can't be cancelled." };
  const moved = await db
    .update(orders)
    .set({ status: "cancelled", cancelledAt: now, cancelledBy: "staff", cancelReason: finalReason })
    .where(and(eq(orders.id, o.id), eq(orders.status, o.status)))
    .returning({ id: orders.id });
  if (!moved.length) return { error: "This order changed just now. Check it again." };

  await db.insert(auditLog).values({ id: randomUUID(), actorId: actor.id, action: "order_cancelled", targetId: o.vendorId, details: `Order #${o.id.slice(0, 6).toUpperCase()}: ${finalReason}` });
  if (o.customerId) await notifyUser(o.customerId, orderUpdateEmail(o.id, "cancelled", siteUrl()));
  await notifyUser(o.vendorId, shopOrderCancelledEmail(o.id, siteUrl()));
  if (o.customerId) await pushToUser(o.customerId, { kind: "shopper-update", orderId: o.id, status: "cancelled" });
  await pushToUser(o.vendorId, { kind: "shop-cancelled", orderId: o.id });
  return { ok: true, notice: "Order cancelled. The shopper and the shop have been emailed." };
}
