"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ColorPicker } from "@/components/ColorPicker";
import { Field, FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { ProductTile } from "@/components/ProductTile";
import { CATEGORIES } from "@/lib/data";
import { parseOptions, toRawGroups } from "@/lib/productOptions";
import { saveProduct } from "../../actions";
import { OptionsEditor } from "./OptionsEditor";

export interface EditableProduct {
  id?: string;
  name: string;
  description: string;
  category: string;
  priceCents: number;
  color: string | null;
  photoPath: string | null;
  inStock: boolean;
  /** Stored choices JSON (products.options). */
  options?: string | null;
}

export function ProductForm({ product, storeColor }: { product: EditableProduct; storeColor: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveProduct, undefined);
  const [preview, setPreview] = useState({ ...product });
  const e = state?.fieldErrors ?? {};
  // After an error the form resets to these defaults, so feed back what was typed.
  const v = state?.values;
  const d = {
    name: v?.name ?? product.name,
    description: v?.description ?? product.description,
    category: v?.category ?? product.category,
    price: v?.price ?? (product.priceCents ? (product.priceCents / 100).toFixed(2) : ""),
    color: v?.color ?? product.color ?? "store",
    inStock: v ? v.inStock === "on" : product.inStock,
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <form action={action} className="rounded-xl border border-line bg-white p-5">
        <FormMessage state={state} />
        {product.id && <input type="hidden" name="id" value={product.id} />}
        <Field label="Product name" name="name" defaultValue={d.name} required maxLength={80} error={e.name} onChange={(ev) => setPreview((p) => ({ ...p, name: ev.target.value }))} />
        <div className="mb-4 flex flex-col gap-1">
          <label htmlFor="f-description" className="text-sm font-semibold">Description (optional)</label>
          <textarea
            id="f-description"
            name="description"
            defaultValue={d.description}
            maxLength={400}
            rows={3}
            onChange={(ev) => setPreview((p) => ({ ...p, description: ev.target.value }))}
            className="rounded-lg border border-line p-3 text-base"
          />
          {e.description && <p className="text-sm text-red-700">{e.description}</p>}
        </div>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <div className="mb-4 flex flex-col gap-1">
            <label htmlFor="f-category" className="text-sm font-semibold">Category</label>
            <select
              id="f-category"
              name="category"
              defaultValue={d.category}
              onChange={(ev) => setPreview((p) => ({ ...p, category: ev.target.value }))}
              className="h-12 rounded-lg border border-line bg-white px-3 text-base"
            >
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
            {e.category && <p className="text-sm text-red-700">{e.category}</p>}
          </div>
          <Field
            label="Price (EC$)"
            name="price"
            inputMode="decimal"
            defaultValue={d.price}
            required
            error={e.price}
            onChange={(ev) => {
              const cents = Math.round(Number(ev.target.value) * 100);
              if (Number.isFinite(cents)) setPreview((p) => ({ ...p, priceCents: cents }));
            }}
          />
        </div>
        <div className="mb-4 flex flex-col gap-1">
          <label htmlFor="f-photo" className="text-sm font-semibold">Photo</label>
          <input
            id="f-photo"
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(ev) => {
              const file = ev.target.files?.[0];
              if (file) setPreview((p) => ({ ...p, photoPath: URL.createObjectURL(file) }));
            }}
            className="text-sm"
          />
          <p className="text-xs text-mute">JPEG, PNG or WebP, up to 5 MB. A clear, bright photo of the real product sells best.{product.photoPath ? " Leave empty to keep the current photo." : ""}</p>
          {e.photo && <p className="text-sm text-red-700">{e.photo}</p>}
        </div>
        <ColorPicker
          key={d.color}
          name="color"
          defaultValue={d.color}
          allowStore
          storeColor={storeColor}
          onChange={(key) => setPreview((p) => ({ ...p, color: key === "store" ? null : key }))}
        />
        <OptionsEditor initial={toRawGroups(parseOptions(product.options))} error={e.options} />
        <label className="mb-5 flex items-center gap-3 text-sm font-semibold">
          <input type="checkbox" name="inStock" defaultChecked={d.inStock} className="h-5 w-5 accent-night" onChange={(ev) => setPreview((p) => ({ ...p, inStock: ev.target.checked }))} />
          In stock
        </label>
        <div className="flex flex-wrap gap-3">
          <SubmitButton>{product.id ? "Save changes" : "Add product"}</SubmitButton>
          <Link href="/vendor-account/products" className="inline-flex min-h-12 items-center rounded-lg border border-line px-5 font-semibold">
            Cancel
          </Link>
        </div>
      </form>
      <aside className="lg:sticky lg:top-40">
        <p className="mb-2 text-sm font-semibold text-mute">How customers will see it</p>
        <ProductTile product={{ ...preview, name: preview.name || "Product name" }} storeColor={storeColor} />
      </aside>
    </div>
  );
}
