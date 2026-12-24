import { loadVendor } from "@/lib/vendor";
import { ProductForm } from "../ProductForm";

export const metadata = { title: "Add a product" };

export default async function NewProductPage() {
  const { profile } = await loadVendor();
  return (
    <div>
      <h2 className="mb-4 text-2xl font-bold">Add a product</h2>
      <ProductForm
        storeColor={profile.storeColor}
        product={{ name: "", description: "", category: "hot-food", priceCents: 0, color: null, photoPath: null, inStock: true }}
      />
    </div>
  );
}
