// In-memory search used by the skeleton. Later this sits behind a SearchService
// interface backed by Meilisearch, but the ranking rules stay the same.
import { CATEGORIES, ITEMS, VENDORS, getVendor } from "./data";
import { isOpenAt } from "./hours";
import type { CategorySlug, Item } from "./types";

/** Local words people type → words that appear in listings. Extend as you learn. */
export const SYNONYMS: Record<string, string> = {
  wrap: "roti",
  credit: "phone credit",
  airtime: "phone credit",
  flow: "phone credit",
  digicel: "phone credit",
  topup: "phone credit",
  panadol: "pain",
  paracetamol: "pain",
  headache: "pain",
  soda: "soft drink",
  "sweet drink": "soft drink",
  nappies: "diapers",
  pampers: "diapers",
  taxi: "ride",
};

export type SortKey = "relevance" | "nearest" | "price" | "rating" | "fastest";

export interface SearchOptions {
  q?: string;
  category?: CategorySlug | null;
  openOnly?: boolean;
  maxPriceCents?: number;
  sort?: SortKey;
  at: Date;
}

const words = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);

/** Edit distance, stopping early once it is clearly above 1. */
export function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return d[b.length];
}

export function expandQuery(q: string): string[] {
  const lower = q.toLowerCase();
  let expanded = lower;
  for (const [from, to] of Object.entries(SYNONYMS)) {
    if (from.includes(" ") && lower.includes(from)) expanded = expanded.replace(from, to);
  }
  return words(expanded).flatMap((w) => (SYNONYMS[w] ? words(SYNONYMS[w]) : [w]));
}

/** 0 = no match. Every query word must match something. */
export function scoreItem(item: Item, q: string): number {
  const vendor = getVendor(item.vendorId);
  const category = CATEGORIES.find((c) => c.slug === item.category);
  return scoreText([item.name, vendor?.name, category?.name, item.tags.join(" ")], q);
}

/**
 * Scores any listing's text against a search: exact word 3, word starting with it 2, one typo 1 (words over 3 letters).
 * Local words are swapped first (SYNONYMS). 0 = no match: every search word must match something.
 */
export function scoreText(fields: (string | null | undefined)[], q: string): number {
  const haystack = words(fields.filter(Boolean).join(" "));
  let total = 0;
  for (const term of expandQuery(q)) {
    let best = 0;
    for (const w of haystack) {
      if (w === term) best = Math.max(best, 3);
      else if (w.startsWith(term)) best = Math.max(best, 2);
      else if (term.length > 3 && editDistance(term, w) <= 1) best = Math.max(best, 1);
    }
    if (!best) return 0;
    total += best;
  }
  return total;
}

export function searchItems(o: SearchOptions): Item[] {
  const q = o.q?.trim() ?? "";
  const scored = ITEMS.map((item) => ({ item, score: q ? scoreItem(item, q) : 1, vendor: getVendor(item.vendorId)! }))
    .filter((x) => x.score > 0)
    .filter((x) => !o.category || x.item.category === o.category)
    .filter((x) => o.maxPriceCents == null || x.item.priceCents <= o.maxPriceCents)
    .map((x) => ({ ...x, open: isOpenAt(x.vendor, o.at) }))
    .filter((x) => !o.openOnly || x.open);

  const tiebreak: Record<SortKey, (a: (typeof scored)[number], b: (typeof scored)[number]) => number> = {
    relevance: (a, b) => b.score - a.score || a.vendor.distanceMi - b.vendor.distanceMi,
    nearest: (a, b) => a.vendor.distanceMi - b.vendor.distanceMi,
    price: (a, b) => a.item.priceCents - b.item.priceCents,
    rating: (a, b) => b.vendor.rating - a.vendor.rating,
    fastest: (a, b) => a.item.prepMinutes - b.item.prepMinutes,
  };
  const sort = tiebreak[o.sort ?? "relevance"];
  // Open vendors always come first, whatever the sort.
  return scored.sort((a, b) => Number(b.open) - Number(a.open) || sort(a, b)).map((x) => x.item);
}

export function suggest(q: string) {
  const query = q.trim().toLowerCase();
  if (query.length < 2) return { products: [], vendors: [], categories: [] };
  return {
    products: [...new Set(ITEMS.filter((i) => scoreItem(i, query) > 0).map((i) => i.name))].slice(0, 5),
    vendors: VENDORS.filter((v) => v.name.toLowerCase().includes(query)).slice(0, 3),
    categories: CATEGORIES.filter((c) => c.name.toLowerCase().includes(query)),
  };
}
