import "server-only";
// Per-order chat. Only the order's shopper and shop can read or write; every message passes through filterMessage().
// The unfiltered original is kept for staff review only and never returned here.
import { randomUUID } from "node:crypto";
import { and, asc, count, eq, gt, gte, inArray, isNull, or, sql } from "drizzle-orm";
import { db, orderMessages, orders, users, vendorProfiles, type User } from "@/db";
import { filterMessage } from "@/lib/chatFilter";
import { pushToUser } from "@/lib/push";
import { chatLocked, MAX_MESSAGE_LENGTH, MAX_MESSAGES_PER_MINUTE } from "@/lib/orderFlow";

export const HIDDEN_NOTE = "Contact details were hidden. Keep all contact on Afta 10: deals made outside Afta 10 lose buyer protection.";

type Side = "customer" | "vendor";

/** The order and which side this person is on, or null if it isn't their order. */
async function access(user: Pick<User, "id" | "role">, orderId: string) {
  const o = await db.select().from(orders).where(eq(orders.id, orderId)).get();
  if (!o) return null;
  if (user.role === "customer" && o.customerId === user.id) return { order: o, side: "customer" as Side };
  if (user.role === "vendor" && o.vendorId === user.id) return { order: o, side: "vendor" as Side };
  return null;
}

export interface ChatView {
  messages: { id: string; from: "me" | "them" | "afta10"; body: string; at: string }[];
  locked: boolean;
  /** Who "them" is: the shop's name for shoppers, the shopper's first name for shops. */
  otherName: string;
}

/** Messages for one order (marks them read for this side). */
export async function readChat(user: Pick<User, "id" | "role">, orderId: string, now = new Date()): Promise<ChatView | null> {
  const a = await access(user, orderId);
  if (!a) return null;
  const rows = await db.select().from(orderMessages).where(eq(orderMessages.orderId, orderId)).orderBy(asc(orderMessages.createdAt)).all();
  await db
    .update(orders)
    .set(a.side === "customer" ? { customerReadAt: now } : { vendorReadAt: now })
    .where(eq(orders.id, orderId));
  let otherName = "";
  if (a.side === "customer") {
    otherName = (await db.select({ n: vendorProfiles.businessName }).from(vendorProfiles).where(eq(vendorProfiles.userId, a.order.vendorId)).get())?.n ?? "The shop";
  } else if (a.order.customerId) {
    otherName = ((await db.select({ n: users.legalName }).from(users).where(eq(users.id, a.order.customerId)).get())?.n ?? "Shopper").split(" ")[0];
  }
  return {
    messages: rows.map((m) => ({
      id: m.id,
      from: m.senderRole === "system" ? "afta10" : m.senderRole === a.side ? "me" : "them",
      body: m.body,
      at: m.createdAt.toISOString(),
    })),
    locked: chatLocked(a.order, now),
    otherName,
  };
}

export type SendResult = { ok: true; hidden: boolean } | { error: string };

export async function sendChat(user: Pick<User, "id" | "role">, orderId: string, text: string, now = new Date()): Promise<SendResult> {
  const a = await access(user, orderId);
  if (!a) return { error: "That order wasn't found." };
  if (chatLocked(a.order, now)) return { error: "This chat closed 24 hours after the order finished." };
  const body = text.trim().replace(/\s+\n/g, "\n");
  if (!body) return { error: "Type a message first." };
  if (body.length > MAX_MESSAGE_LENGTH) return { error: `Keep messages under ${MAX_MESSAGE_LENGTH} characters.` };
  const [{ n }] = await db
    .select({ n: count() })
    .from(orderMessages)
    .where(and(eq(orderMessages.senderId, user.id), gte(orderMessages.createdAt, new Date(now.getTime() - 60_000))));
  if (n >= MAX_MESSAGES_PER_MINUTE) return { error: "You're sending messages very fast. Wait a minute and try again." };

  const f = filterMessage(body);
  await db.insert(orderMessages).values({
    id: randomUUID(),
    orderId,
    senderId: user.id,
    senderRole: a.side,
    body: f.clean,
    original: f.flagged ? body : null,
    flagged: f.flagged,
    reasons: f.flagged ? f.reasons.join(", ") : null,
    createdAt: now,
  });
  if (f.flagged) {
    await db.insert(orderMessages).values({ id: randomUUID(), orderId, senderId: null, senderRole: "system", body: HIDDEN_NOTE, createdAt: new Date(now.getTime() + 1) });
  }
  // Sending counts as reading: the sender has seen everything up to now.
  await db.update(orders).set(a.side === "customer" ? { customerReadAt: new Date(now.getTime() + 2) } : { vendorReadAt: new Date(now.getTime() + 2) }).where(eq(orders.id, orderId));
  // Tell the other side's phone (at most one per order every 2 minutes; never the message text).
  if (a.side === "customer") await pushToUser(a.order.vendorId, { kind: "shop-message", orderId });
  else if (a.order.customerId) await pushToUser(a.order.customerId, { kind: "shopper-message", orderId });
  return { ok: true, hidden: f.flagged };
}

/** Number of unread messages from the other side, per order, for the given orders. */
export async function unreadCounts(side: Side, orderIds: string[]): Promise<Map<string, number>> {
  if (!orderIds.length) return new Map();
  const readAt = side === "customer" ? orders.customerReadAt : orders.vendorReadAt;
  const rows = await db
    .select({ orderId: orderMessages.orderId, n: count() })
    .from(orderMessages)
    .innerJoin(orders, eq(orders.id, orderMessages.orderId))
    .where(
      and(
        inArray(orderMessages.orderId, orderIds),
        eq(orderMessages.senderRole, side === "customer" ? "vendor" : "customer"),
        or(isNull(readAt), gt(orderMessages.createdAt, readAt)),
      ),
    )
    .groupBy(orderMessages.orderId)
    .all();
  return new Map(rows.map((r) => [r.orderId, r.n]));
}

/** A shop's orders with unread shopper messages (for the alert bar). Only orders from the last 3 days. */
export async function vendorUnreadOrderIds(vendorId: string, now = new Date()) {
  const recent = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.vendorId, vendorId), gte(orders.placedAt, new Date(now.getTime() - 3 * 86_400_000))))
    .all();
  const counts = await unreadCounts("vendor", recent.map((r) => r.id));
  return [...counts.keys()];
}

/** Flagged messages for staff review, newest first, with the original text. */
export async function flaggedMessages(limit = 200) {
  return db
    .select({ message: orderMessages, shopName: vendorProfiles.businessName, senderName: users.legalName })
    .from(orderMessages)
    .innerJoin(orders, eq(orders.id, orderMessages.orderId))
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, orders.vendorId))
    .leftJoin(users, eq(users.id, orderMessages.senderId))
    .where(eq(orderMessages.flagged, true))
    .orderBy(sql`${orderMessages.createdAt} desc`)
    .limit(limit)
    .all();
}
