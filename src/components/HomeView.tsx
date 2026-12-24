"use client";

import type React from "react";

import Link from "next/link";
import { OpenPill } from "@/components/ProductCard";
import { ShelfRow } from "@/components/ShelfRow";
import { Slideshow } from "@/components/Slideshow";
import { CATEGORIES, VENDORS } from "@/lib/data";
import { formatMinutes, isOpenAt, localParts } from "@/lib/hours";
import { searchItems } from "@/lib/search";
import { useNow, useStore } from "@/store/AppStore";

export function HomeView({ vendorShelf }: { vendorShelf?: React.ReactNode }) {
  const now = useNow();
  const { state } = useStore();
  const at = now ?? new Date();
  const openVendors = VENDORS.filter((v) => isOpenAt(v, at)).sort((a, b) => a.distanceMi - b.distanceMi);
  const rows = CATEGORIES.map((c) => ({ c, items: searchItems({ category: c.slug, openOnly: state.openOnly, at }) })).filter((r) => r.items.length);

  return (
    <>
      <Slideshow />

      <div className="mt-5 flex flex-wrap items-center gap-2.5 rounded-xl border border-line bg-white px-4 py-3">
        <b>
          {now ? `It's ${formatMinutes(localParts(now).minutes)}` : "Tonight"} · {openVendors.length} vendors open near Kingstown
        </b>
        {openVendors.slice(0, 5).map((v) => (
          <Link key={v.id} href={`/vendor/${v.id}`}>
            <OpenPill open label={v.name} />
          </Link>
        ))}
        <Link href="/search" className="ml-auto inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-semibold hover:bg-paper">
          See everything open
        </Link>
      </div>

      {/* Rows wait for the clock so their order doesn't jump after the page loads. */}
      {!now && <div className="mt-8 h-96 animate-pulse rounded-xl bg-line/40" aria-hidden="true" />}
      {now && rows.map(({ c, items }) => (
        <ShelfRow key={c.slug} title={`${c.name}${state.openOnly ? ", open now" : ""}`} href={`/category/${c.slug}`} items={items} />
      ))}
      {now && rows.length === 0 && (
        <p className="mt-8 rounded-xl border border-dashed border-line bg-white p-8 text-center">
          Nothing is open right now. Turn off “Open now” or pick another time in the cream bar.
        </p>
      )}

      {vendorShelf}

      <section className="mt-10 grid gap-4 md:grid-cols-3">
        {[
          ["ID-verified accounts", "Everyone who pays or gets paid has a checked ID."],
          ["Every order protected", "Pay on Afta 10 and get a refund if your order never arrives."],
          ["Private order chat", "Message about your order in the app. Phone numbers stay hidden."],
        ].map(([t, d]) => (
          <div key={t} className="rounded-xl border border-line bg-white p-5">
            <h3 className="mb-1 text-lg font-bold">{t}</h3>
            <p className="text-mute">{d}</p>
          </div>
        ))}
      </section>
    </>
  );
}
