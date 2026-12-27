import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { ProductTile } from "@/components/ProductTile";
import { db, products } from "@/db";
import { loadVendor } from "@/lib/vendor";
import { archiveProduct, setInStock } from "../../actions";

export const metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { user, profile } = await loadVendor();
  const { saved } = await searchParams;
  const list = await db
    .select()
    .from(products)
    .where(and(eq(products.vendorId, user.id), eq(products.archived, false)))
    .orderBy(desc(products.createdAt))
    .all();

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">Your products ({list.length})</h2>
        <Link href="/vendor-account/products/new" className="inline-flex min-h-11 items-center rounded-lg bg-sun px-5 font-semibold text-night hover:bg-sun-dark">
          Add a product
        </Link>
      </div>
      {saved && <p role="status" className="mb-4 rounded-lg bg-ok-bg p-3 text-sm text-ok">Product saved.</p>}
      {list.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-mute">No products yet. Add your first one.</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
          {list.map((p) => (
            <ProductTile key={p.id} product={p} storeColor={profile.storeColor}>
              <form action={setInStock} className="mt-2">
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="inStock" value={p.inStock ? "false" : "true"} />
                <button
                  className={`min-h-11 w-full rounded-lg px-3 font-semibold ${p.inStock ? "border border-line hover:bg-paper" : "bg-sun text-night hover:bg-sun-dark"}`}
                  aria-label={p.inStock ? `Mark ${p.name} sold out` : `Put ${p.name} back in stock`}
                >
                  {p.inStock ? "Mark sold out" : "Back in stock"}
                </button>
              </form>
              <div className="mt-2 flex gap-2">
                <Link href={`/vendor-account/products/${p.id}`} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-line font-semibold hover:bg-paper">
                  Edit
                </Link>
                <form action={archiveProduct}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="min-h-11 rounded-lg border border-line px-3 text-sm font-semibold text-mute hover:bg-paper" aria-label={`Remove ${p.name}`}>
                    Remove
                  </button>
                </form>
              </div>
            </ProductTile>
          ))}
        </div>
      )}
    </div>
  );
}
