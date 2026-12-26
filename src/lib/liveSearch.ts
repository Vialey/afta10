import "server-only";
// Search over real shops' products (approved, active shops; listed and in stock). The catalogue is small, so it is read
// and scored in memory with the same rules as the sample search (scoreText). When it grows, swap this module for a
// SearchService backed by Meilisearch; the pages only use searchLive / suggestLive.
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db, products, searchMisses, users, vendorProfiles } from "@/db";
import { getCategory } from "@/lib/data";
import { scoreText } from "@/lib/search";
import { availability, shopSettings } from "@/lib/shopHours";

const MAX_LISTINGS = 3000;

async function liveListings() {
  return db
    .select({ product: products, profile: vendorProfiles })
    .from(products)
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, products.vendorId))
    .innerJoin(users, eq(users.id, products.vendorId))
    .where(and(eq(products.archived, false), eq(products.inStock, true), eq(vendorProfiles.approval, "approved"), eq(users.status, "active")))
    .orderBy(desc(products.createdAt))
    .limit(MAX_LISTINGS)
    .all();
}

export type LiveResult = Awaited<ReturnType<typeof liveListings>>[number] & { shop: ReturnType<typeof availability>; score: number };

/** Real products matching a search and/or category: shops open now first, then best match, then newest. */
export async function searchLive({ q = "", category = null, now = new Date() }: { q?: string; category?: string | null; now?: Date }): Promise<LiveResult[]> {
  const query = q.trim();
  const rows = await liveListings();
  return rows
    .filter((r) => !category || r.product.category === category)
    .map((r) => ({
      ...r,
      score: query ? scoreText([r.product.name, r.product.description, r.profile.businessName, getCategory(r.product.category)?.name], query) : 1,
      shop: availability(shopSettings(r.profile), now),
    }))
    .filter((r) => r.score > 0)
    .sort((a, b) => Number(b.shop.open) - Number(a.shop.open) || b.score - a.score);
}

/** Suggestions while typing: real product names and shop names. */
export async function suggestLive(q: string, now = new Date()) {
  const query = q.trim().toLowerCase();
  if (query.length < 2 || query.length > 60) return { products: [], shops: [] };
  const rows = await liveListings();
  const productNames = [...new Set(rows.filter((r) => scoreText([r.product.name], query) > 0).map((r) => r.product.name))].slice(0, 5);
  const shops = new Map<string, { id: string; name: string; open: boolean }>();
  for (const r of rows) {
    if (shops.size >= 3) break;
    if (!shops.has(r.profile.userId) && r.profile.businessName.toLowerCase().includes(query)) {
      shops.set(r.profile.userId, { id: r.profile.userId, name: r.profile.businessName, open: availability(shopSettings(r.profile), now).open });
    }
  }
  return { products: productNames, shops: [...shops.values()] };
}

/** Lowercase, single spaces, letters/digits only; null if too short or long to be worth keeping. */
export function normaliseQuery(q: string): string | null {
  const s = q.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
  return s.length >= 2 && s.length <= 60 ? s : null;
}

/** Notes a search that found nothing in real shops (words and time only). Never fails the page. */
export async function recordMiss(q: string, now = new Date()) {
  const query = normaliseQuery(q);
  if (!query) return;
  await db
    .insert(searchMisses)
    .values({ query, count: 1, firstAt: now, lastAt: now })
    .onConflictDoUpdate({ target: searchMisses.query, set: { count: sql`${searchMisses.count} + 1`, lastAt: now } })
    .catch(() => {});
}

/** Most frequent no-result searches in the last `days` days. */
export async function topMisses(days = 90, now = new Date(), limit = 200) {
  return db
    .select()
    .from(searchMisses)
    .where(gte(searchMisses.lastAt, new Date(now.getTime() - days * 86_400_000)))
    .orderBy(desc(searchMisses.count), desc(searchMisses.lastAt))
    .limit(limit)
    .all();
}
