import "server-only";
// Shop ratings in the database. Rules in src/lib/ratingRules.ts. Public pages get only summaries (stars), never notes.
import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import { auditLog, db, orders, ratings, users, vendorProfiles, type User } from "@/db";
import { canManageOrders, type Actor } from "@/lib/auth/permissions";
import { filterMessage } from "@/lib/chatFilter";
import { shortOrderNo } from "@/lib/orderStatus";
import { checkRating, summarise, whyCantRate, type RatingSummary } from "@/lib/ratingRules";

/** The shopper rates (or re-rates, within the window) a completed order of theirs. */
export async function rateOrder(customer: Pick<User, "id">, orderId: string, starsIn: unknown, noteIn: string, now = new Date()): Promise<{ ok: true; notice: string } | { error: string }> {
  const order = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.customerId, customer.id))).get();
  if (!order) return { error: "That order wasn't found." };
  const why = whyCantRate(order, now);
  if (why) return { error: why };
  const checked = checkRating(starsIn, noteIn);
  if ("error" in checked) return checked;
  const filtered = checked.note ? filterMessage(checked.note) : null;
  const values = {
    stars: checked.stars,
    note: filtered?.clean ?? null,
    noteOriginal: filtered?.flagged ? checked.note : null,
    flagged: !!filtered?.flagged,
    updatedAt: now,
  };
  await db
    .insert(ratings)
    .values({ id: randomUUID(), orderId, vendorId: order.vendorId, customerId: customer.id, createdAt: now, ...values })
    .onConflictDoUpdate({ target: ratings.orderId, set: values });
  return { ok: true, notice: filtered?.flagged ? "Thanks for rating! Contact details in your note were hidden." : "Thanks for rating!" };
}

/** The shopper's own rating of an order, for their order page. */
export async function myRating(customerId: string, orderId: string) {
  return db
    .select({ stars: ratings.stars, note: ratings.note })
    .from(ratings)
    .where(and(eq(ratings.orderId, orderId), eq(ratings.customerId, customerId)))
    .get();
}

/** Star summaries for shops (hidden ratings left out). Shops with no ratings get a zero summary. */
export async function shopSummaries(vendorIds: string[]): Promise<Map<string, RatingSummary>> {
  const ids = [...new Set(vendorIds)];
  const result = new Map<string, RatingSummary>();
  if (!ids.length) return result;
  const rows = await db
    .select({ vendorId: ratings.vendorId, stars: ratings.stars })
    .from(ratings)
    .where(and(inArray(ratings.vendorId, ids), eq(ratings.hidden, false)))
    .all()
    .catch(() => []);
  const byShop = new Map<string, number[]>();
  for (const r of rows) byShop.set(r.vendorId, [...(byShop.get(r.vendorId) ?? []), r.stars]);
  for (const id of ids) result.set(id, summarise(byShop.get(id) ?? []));
  return result;
}

/** A shop's own ratings page: its summary and each rating with the private note (hidden ratings left out). */
export async function vendorRatings(vendorId: string) {
  const rows = await db
    .select({ rating: ratings, shopperName: users.legalName })
    .from(ratings)
    .leftJoin(users, eq(users.id, ratings.customerId))
    .where(and(eq(ratings.vendorId, vendorId), eq(ratings.hidden, false)))
    .orderBy(desc(ratings.createdAt))
    .limit(500)
    .all();
  return {
    summary: summarise(rows.map((r) => r.rating.stars)),
    list: rows.map((r) => ({
      id: r.rating.id,
      stars: r.rating.stars,
      note: r.rating.note,
      orderNo: shortOrderNo(r.rating.orderId),
      shopperFirstName: (r.shopperName ?? "A shopper").split(" ")[0],
      at: r.rating.updatedAt,
    })),
  };
}

/** Staff: latest ratings, with shop and shopper names and what was typed before filtering. */
export async function staffRatings(limit = 300) {
  const rows = await db
    .select({ rating: ratings, shopName: vendorProfiles.businessName, shopperName: users.legalName })
    .from(ratings)
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, ratings.vendorId))
    .leftJoin(users, eq(users.id, ratings.customerId))
    .orderBy(desc(ratings.createdAt))
    .limit(limit)
    .all();
  return rows.map((r) => ({ ...r.rating, shopName: r.shopName, shopperName: r.shopperName ?? "Deleted account", orderNo: shortOrderNo(r.rating.orderId) }));
}

/** Staff hide (or show again) a rating. Needs "Manage operations"; recorded in the activity log. */
export async function setRatingHidden(actor: Actor, ratingId: string, hide: boolean, reasonIn: string): Promise<{ ok: true; notice: string } | { error: string }> {
  if (!canManageOrders(actor)) return { error: "You don't have permission to hide ratings." };
  const reason = reasonIn.trim().replace(/\s+/g, " ");
  if (hide && (reason.length < 3 || reason.length > 200)) return { error: "Give a reason (3 to 200 characters)." };
  const r = await db.select().from(ratings).where(eq(ratings.id, ratingId)).get();
  if (!r) return { error: "That rating wasn't found." };
  await db.update(ratings).set({ hidden: hide }).where(eq(ratings.id, ratingId));
  await db.insert(auditLog).values({
    id: randomUUID(),
    actorId: actor.id,
    action: hide ? "rating_hidden" : "rating_shown",
    targetId: r.vendorId,
    details: `Order #${shortOrderNo(r.orderId)}, ${r.stars} star${r.stars === 1 ? "" : "s"}${hide ? `: ${reason}` : ""}`,
  });
  return { ok: true, notice: hide ? "Rating hidden. It no longer counts in the shop's stars." : "Rating shown again." };
}
