import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/AddToCart";
import { ProductTile } from "@/components/ProductTile";
import { db, products, users, vendorProfiles } from "@/db";
import { currentUser } from "@/lib/auth/session";
import { swatch } from "@/lib/palette";
import { availability, offersLabel, shopSettings } from "@/lib/shopHours";
import { RatingChip } from "@/components/RatingChip";
import { shopSummaries } from "@/lib/ratings";

// A vendor's public store. Shows business name, area and products only — no street address,
// email, phone or legal name (all contact stays inside Afta 10).
export default async function StorePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await db
    .select({ profile: vendorProfiles, status: users.status })
    .from(vendorProfiles)
    .innerJoin(users, eq(users.id, vendorProfiles.userId))
    .where(eq(vendorProfiles.userId, id))
    .get();
  if (!row) notFound();

  const viewer = await currentUser();
  const isOwner = viewer?.id === id;
  const isStaff = viewer?.role === "master" || viewer?.role === "admin";
  const live = row.status === "active" && row.profile.approval === "approved";
  if (!live && !isOwner && !isStaff) notFound();

  const list = await db
    .select()
    .from(products)
    .where(and(eq(products.vendorId, id), eq(products.archived, false)))
    .all();
  const s = swatch(row.profile.storeColor);
  const shop = availability(shopSettings(row.profile), new Date());
  const rating = (await shopSummaries([id])).get(id);

  return (
    <div>
      {!live && (
        <p role="status" className="mb-4 rounded-xl border border-sun bg-cream p-3 text-sm">
          Preview: customers can&apos;t see this store yet ({row.status !== "active" ? `account ${row.status}` : `approval ${row.profile.approval}`}).
        </p>
      )}
      <section className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl p-6 text-white sm:p-8" style={{ background: s.accent }}>
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-white/20">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {row.profile.logoPath && <img src={row.profile.logoPath} alt="" className="h-full w-full object-cover" />}
        </div>
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{row.profile.businessName}</h1>
          <p className="text-white/80">{row.profile.area} · on Afta 10</p>
          <p className="mt-2 flex flex-wrap gap-2 text-sm font-semibold">
            <span className={`rounded-full px-3 py-1 ${shop.open ? "bg-ok-bg text-ok" : "bg-white text-night"}`}>{shop.label}</span>
            <span className="rounded-full bg-white/15 px-3 py-1">{offersLabel(shop.offers)}</span>
            <RatingChip summary={rating} className="px-3! py-1! text-sm!" />
          </p>
        </div>
      </section>
      {list.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-mute">No products yet.</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
          {list.map((p) => (
            <ProductTile key={p.id} product={p} storeColor={row.profile.storeColor}>
              {live && <AddToCart productId={p.id} name={p.name} disabled={!p.inStock} closed={!shop.open} />}
            </ProductTile>
          ))}
        </div>
      )}
    </div>
  );
}
