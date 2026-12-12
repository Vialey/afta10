"use client";

import Link from "next/link";
import { useRef } from "react";
import type { Item } from "@/lib/types";
import { ProductCard } from "./ProductCard";

/** A sideways-scrolling shelf of products, like the category rows on big marketplaces. */
export function ShelfRow({ title, href, items }: { title: string; href: string; items: Item[] }) {
  const row = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="mt-8">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-2xl font-bold">{title}</h2>
        <div className="flex items-center gap-1.5">
          <Link href={href} className="px-2 py-2.5 font-semibold text-night underline-offset-2 hover:underline">
            See all
          </Link>
          <button onClick={() => scroll(-1)} aria-label={`Scroll ${title} left`} className="h-11 w-11 rounded-full border border-line bg-white text-lg">
            ‹
          </button>
          <button onClick={() => scroll(1)} aria-label={`Scroll ${title} right`} className="h-11 w-11 rounded-full border border-line bg-white text-lg">
            ›
          </button>
        </div>
      </div>
      <div ref={row} className="flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2">
        {items.map((item) => (
          <ProductCard key={item.id} item={item} className="w-[220px] shrink-0 snap-start" />
        ))}
      </div>
    </section>
  );
}
