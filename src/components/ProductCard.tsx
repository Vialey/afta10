"use client";

import Link from "next/link";
import { useState } from "react";
import { getCategory, getVendor } from "@/lib/data";
import { isOpenAt, statusLabel } from "@/lib/hours";
import { formatEC } from "@/lib/money";
import type { Item } from "@/lib/types";
import { useNow, useStore } from "@/store/AppStore";
import { CategoryArt } from "./CategoryArt";

export function OpenPill({ open, label }: { open: boolean; label: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${open ? "bg-ok-bg text-ok" : "bg-line/60 text-mute"}`}>
      {label}
    </span>
  );
}

export function ProductCard({ item, className = "" }: { item: Item; className?: string }) {
  const now = useNow();
  const { addToCart } = useStore();
  const [added, setAdded] = useState(false);
  const vendor = getVendor(item.vendorId)!;
  const category = getCategory(item.category)!;
  const open = now ? isOpenAt(vendor, now) : true;

  return (
    <article className={`flex flex-col overflow-hidden rounded-xl border border-line bg-white transition-transform hover:-translate-y-0.5 ${open ? "" : "opacity-60"} ${className}`}>
      <div className="h-32" style={{ background: category.tint }}>
        <CategoryArt category={item.category} label={`${category.name} picture`} />
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3.5">
        {now && <OpenPill open={open} label={statusLabel(vendor, now)} />}
        <h3 className="mt-1 font-sans text-base leading-snug font-semibold">{item.name}</h3>
        <Link href={`/vendor/${vendor.id}`} className="text-sm text-mute hover:text-ink hover:underline">
          {vendor.name} · {vendor.area} · {vendor.distanceMi} mi
        </Link>
        <p className="text-sm text-mute">
          ★ {vendor.rating} · {item.prepMinutes ? `ready in ${item.prepMinutes} min` : "instant"}
        </p>
        <p className="mt-1 text-xl font-bold whitespace-nowrap">{formatEC(item.priceCents)}</p>
        <button
          disabled={!open}
          onClick={() => {
            addToCart(item.id);
            setAdded(true);
            setTimeout(() => setAdded(false), 900);
          }}
          className="mt-auto min-h-11 rounded-lg bg-sun font-semibold text-night hover:bg-sun-dark disabled:cursor-not-allowed disabled:bg-line disabled:text-mute"
        >
          {!open ? "Closed now" : added ? "Added ✓" : "Add to cart"}
        </button>
      </div>
    </article>
  );
}
