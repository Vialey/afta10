import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { HomeView } from "@/components/HomeView";
import { AddToCart } from "@/components/AddToCart";
import { ProductTile } from "@/components/ProductTile";
import { db, products, users, vendorProfiles } from "@/db";
import { availability, shopSettings } from "@/lib/shopHours";
import { RatingChip } from "@/components/RatingChip";
import { shopSummaries } from "@/lib/ratings";

// The home page reads products from approved, active vendor accounts in the database,
// and shows them on their own shelf above the sample-data shelves.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  // If the database isn't reachable, the shop still opens; the vendor shelf is just left out.
  const rows = await db
    .select({ product: products, profile: vendorProfiles })
    .from(products)
    .innerJoin(vendorProfiles, eq(vendorProfiles.userId, products.vendorId))
    .innerJoin(users, eq(users.id, products.vendorId))
    .where(
      and(
        eq(products.archived, false),
        eq(vendorProfiles.approval, "approved"),
        eq(users.status, "active"),
      ),
    )
    .orderBy(desc(products.createdAt))
    .limit(12)
    .all()
    .catch((e) => {
      console.error(
        "Vendor shelf skipped:",
        e instanceof Error ? e.message : e,
      );
      return [];
    });

  const now = new Date();
  const ratings = await shopSummaries(rows.map((r) => r.profile.userId));
  const shelf = rows.length ? (
    <section className="mt-8">
      <h2 className="mb-3 text-2xl font-bold">From Afta 10 vendors</h2>
      <div className="flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2">
        {rows.map(({ product, profile }) => {
          const shop = availability(shopSettings(profile), now);
          return (
            <div key={product.id} className="w-[220px] shrink-0 snap-start">
              <ProductTile product={product} storeColor={profile.storeColor}>
                <span
                  className={`mt-1 self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${shop.open ? "bg-ok-bg text-ok" : "bg-line/60 text-mute"}`}
                >
                  {shop.label}
                </span>
                <RatingChip summary={ratings.get(profile.userId)} className="mt-1 self-start" />
                <AddToCart
                  productId={product.id}
                  name={product.name}
                  disabled={!product.inStock}
                  closed={!shop.open}
                  options={product.options}
                  priceCents={product.priceCents}
                />
                <Link
                  href={`/store/${profile.userId}`}
                  className="mt-2 inline-flex min-h-11 items-center justify-center rounded-lg border border-line text-sm font-semibold hover:bg-paper"
                >
                  {profile.businessName}
                </Link>
              </ProductTile>
            </div>
          );
        })}
      </div>
    </section>
  ) : null;

  return <HomeView vendorShelf={shelf} />;
}
