// A vendor product as customers see it: their photo (or the category picture) on their chosen colour.
import { getCategory } from "@/lib/data";
import { formatEC } from "@/lib/money";
import { swatch } from "@/lib/palette";
import type { CategorySlug } from "@/lib/types";
import { CategoryArt } from "./CategoryArt";

export interface TileProduct {
  name: string;
  description?: string;
  category: string;
  priceCents: number;
  color: string | null;
  photoPath: string | null;
  inStock?: boolean;
}

export function ProductTile({ product, storeColor, children }: { product: TileProduct; storeColor: string; children?: React.ReactNode }) {
  const s = swatch(product.color ?? storeColor);
  const cat = getCategory(product.category);
  return (
    <article className={`flex flex-col overflow-hidden rounded-xl border border-line bg-white ${product.inStock === false ? "opacity-60" : ""}`}>
      <div className="h-36 p-2" style={{ background: s.tint }}>
        <div className="h-full overflow-hidden rounded-lg">
          <CategoryArt category={(cat?.slug ?? "hot-food") as CategorySlug} label={product.name} photo={product.photoPath ?? undefined} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3.5">
        <p className="text-xs font-semibold" style={{ color: s.accent }}>
          {cat?.name}
          {product.inStock === false ? " · Out of stock" : ""}
        </p>
        <h3 className="font-sans text-base leading-snug font-semibold">{product.name}</h3>
        {product.description && <p className="line-clamp-2 text-sm text-mute">{product.description}</p>}
        <p className="mt-auto pt-1 text-xl font-bold whitespace-nowrap">{formatEC(product.priceCents)}</p>
        {children}
      </div>
    </article>
  );
}
