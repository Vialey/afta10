import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, products } from "@/db";
import { loadVendor } from "@/lib/vendor";
import { ProductForm } from "../ProductForm";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, profile } = await loadVendor();
  const { id } = await params;
  // Only this vendor's own products can be opened.
  const p = await db
    .select()
    .from(products)
    .where(and(eq(products.id, id), eq(products.vendorId, user.id), eq(products.archived, false)))
    .get();
  if (!p) notFound();
  return (
    <div>
      <h2 className="mb-4 text-2xl font-bold">Edit {p.name}</h2>
      <ProductForm storeColor={profile.storeColor} product={p} />
    </div>
  );
}
