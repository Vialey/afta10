"use client";

// Vendor pages show name, area, hours and rating only.
// No phone, email, address or social links: all contact happens inside Afta 10.
import { ITEMS, getVendor } from "@/lib/data";
import { formatMinutes, isOpenAt, statusLabel } from "@/lib/hours";
import { useNow } from "@/store/AppStore";
import { OpenPill, ProductCard } from "./ProductCard";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function VendorStorefront({ vendorId }: { vendorId: string }) {
  const now = useNow();
  const vendor = getVendor(vendorId)!;
  const items = ITEMS.filter((i) => i.vendorId === vendorId);

  return (
    <>
      <section className="rounded-2xl bg-night p-6 text-cream sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold sm:text-4xl">{vendor.name}</h1>
            <p className="mt-2 text-cream/80">
              {vendor.area} · {vendor.distanceMi} mi away · ★ {vendor.rating} ({vendor.reviewCount} ratings) ·{" "}
              {vendor.fulfilment.map((f) => (f === "delivery" ? "Delivery" : "Pickup")).join(" and ")}
            </p>
          </div>
          {now && <OpenPill open={isOpenAt(vendor, now)} label={statusLabel(vendor, now)} />}
        </div>
        <details className="mt-4 text-sm text-cream/80">
          <summary className="cursor-pointer font-semibold text-cream">Opening hours</summary>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {DAYS.map((d, i) => {
              const h = vendor.hours === "always" ? "Open 24 hours" : vendor.hours[i];
              return (
                <li key={d}>
                  {d}: {typeof h === "string" ? h : h ? `${formatMinutes(h.open)} to ${formatMinutes(h.close)}` : "Closed"}
                </li>
              );
            })}
          </ul>
        </details>
      </section>

      <h2 className="mt-8 mb-4 text-2xl font-bold">Menu</h2>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-4">
        {items.map((item) => (
          <ProductCard key={item.id} item={item} />
        ))}
      </div>
    </>
  );
}
