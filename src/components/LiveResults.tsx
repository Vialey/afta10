// Real shops' products for the search and category pages, rendered on the server and handed to SearchResults,
// which applies the shopper's "open now" and price filters.
import Link from "next/link";
import type { LiveResult } from "@/lib/liveSearch";
import type { RatingSummary } from "@/lib/ratingRules";
import { RatingChip } from "./RatingChip";
import { AddToCart } from "./AddToCart";
import { ProductTile } from "./ProductTile";

/** `rating` is the public average (0 while a shop is too new to show one), used by the "Highest rated" sort. */
export type LiveCard = { key: string; open: boolean; priceCents: number; rating: number; node: React.ReactNode };

export function liveCards(results: LiveResult[], ratings: Map<string, RatingSummary> = new Map()): LiveCard[] {
  return results.map(({ product, profile, shop }) => ({
    key: product.id,
    open: shop.open,
    priceCents: product.priceCents,
    rating: ratings.get(profile.userId)?.show ? ratings.get(profile.userId)!.average : 0,
    node: (
      <ProductTile product={product} storeColor={profile.storeColor}>
        <span className={`mt-1 self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${shop.open ? "bg-ok-bg text-ok" : "bg-line/60 text-mute"}`}>{shop.label}</span>
        <RatingChip summary={ratings.get(profile.userId)} className="mt-1 self-start" />
        <AddToCart productId={product.id} name={product.name} disabled={!product.inStock} closed={!shop.open} options={product.options} priceCents={product.priceCents} />
        <Link href={`/store/${profile.userId}`} className="mt-2 inline-flex min-h-11 items-center justify-center rounded-lg border border-line text-sm font-semibold hover:bg-paper">
          {profile.businessName}
        </Link>
      </ProductTile>
    ),
  }));
}
