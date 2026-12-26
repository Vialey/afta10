// Real shops' products for the search and category pages, rendered on the server and handed to SearchResults,
// which applies the shopper's "open now" and price filters.
import Link from "next/link";
import type { LiveResult } from "@/lib/liveSearch";
import { AddToCart } from "./AddToCart";
import { ProductTile } from "./ProductTile";

export type LiveCard = { key: string; open: boolean; priceCents: number; node: React.ReactNode };

export function liveCards(results: LiveResult[]): LiveCard[] {
  return results.map(({ product, profile, shop }) => ({
    key: product.id,
    open: shop.open,
    priceCents: product.priceCents,
    node: (
      <ProductTile product={product} storeColor={profile.storeColor}>
        <span className={`mt-1 self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${shop.open ? "bg-ok-bg text-ok" : "bg-line/60 text-mute"}`}>{shop.label}</span>
        <AddToCart productId={product.id} name={product.name} disabled={!product.inStock} closed={!shop.open} />
        <Link href={`/store/${profile.userId}`} className="mt-2 inline-flex min-h-11 items-center justify-center rounded-lg border border-line text-sm font-semibold hover:bg-paper">
          {profile.businessName}
        </Link>
      </ProductTile>
    ),
  }));
}
