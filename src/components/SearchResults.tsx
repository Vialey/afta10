"use client";

import { useEffect, useState } from "react";
import { getCategory } from "@/lib/data";
import { formatEC } from "@/lib/money";
import { searchItems, type SortKey } from "@/lib/search";
import type { CategorySlug } from "@/lib/types";
import { useNow, useStore } from "@/store/AppStore";
import { ProductCard } from "./ProductCard";

const SORTS: [SortKey, string][] = [
  ["relevance", "Relevance"],
  ["nearest", "Nearest"],
  ["price", "Lowest price"],
  ["rating", "Highest rated"],
  ["fastest", "Fastest"],
];

export function SearchResults({ q = "", category = null }: { q?: string; category?: CategorySlug | null }) {
  const now = useNow();
  const { state, patch, logSearch } = useStore();
  const [sort, setSort] = useState<SortKey>("relevance");
  const [maxPrice, setMaxPrice] = useState(60);
  const at = now ?? new Date();
  const results = searchItems({ q, category, openOnly: state.openOnly, maxPriceCents: maxPrice * 100, sort, at });
  const cat = category ? getCategory(category) : null;

  // Every search is logged; zero-result searches tell us which vendors to bring on next.
  useEffect(() => {
    if (q && now) logSearch(q, results.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, now === null]);

  const title = q ? `Results for “${q}”` : cat ? cat.name : "Everything";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside aria-label="Filters" className="flex flex-wrap gap-6 rounded-xl border border-line bg-white p-5 text-sm lg:flex-col">
        <label className="flex items-center justify-between gap-3 font-semibold">
          Open now only
          <input type="checkbox" checked={state.openOnly} onChange={(e) => patch({ openOnly: e.target.checked })} className="h-5 w-5 accent-night" />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-semibold">Max price: {formatEC(maxPrice * 100)}</span>
          <input type="range" min={5} max={60} step={5} value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} className="accent-night" />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-semibold">Sort by</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="h-10 rounded-lg border border-line bg-white px-2">
            {SORTS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </aside>

      <section>
        <div className="mb-4">
          <h1 className="text-3xl font-extrabold">{title}</h1>
          <p className="mt-1 text-sm text-mute">
            {results.length} result{results.length === 1 ? "" : "s"}
            {state.openOnly ? " · open now only" : ""} · open vendors first, then {sort === "relevance" ? "best match" : SORTS.find((s) => s[0] === sort)![1].toLowerCase()}
          </p>
        </div>
        {results.length ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-4">
            {results.map((item) => (
              <ProductCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-line bg-white p-8 text-center">
            <h2 className="mb-2 text-xl font-bold">No matches{state.openOnly ? " open right now" : ""}</h2>
            <p className="text-mute">
              {q ? `We've noted “${q}” so we know which vendors to bring on next. ` : ""}
              {state.openOnly ? "Turn off “Open now only” to see vendors that open later." : ""}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
