// The shop's own ratings: its average, how many of each star, and each shopper's private note.
import { MIN_RATINGS_TO_SHOW, RATE_WINDOW_DAYS, ratingLabel } from "@/lib/ratingRules";
import { vendorRatings } from "@/lib/ratings";
import { loadVendor } from "@/lib/vendor";

export const metadata = { title: "Ratings" };
export const dynamic = "force-dynamic";

const when = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/St_Vincent", dateStyle: "medium", timeStyle: "short" });

export default async function VendorRatingsPage() {
  const { user } = await loadVendor();
  const { summary, list } = await vendorRatings(user.id);
  const max = Math.max(1, ...summary.byStars);
  return (
    <div className="mx-auto max-w-3xl">
      <h2 className="mb-1 text-2xl font-extrabold">Ratings</h2>
      <p className="mb-4 text-mute">
        Shoppers can rate your shop for {RATE_WINDOW_DAYS} days after an order is completed. Shoppers see only your stars, and only once you have {MIN_RATINGS_TO_SHOW} ratings;
        the notes are for you (and Afta 10) only.
      </p>
      <section className="mb-6 grid gap-4 rounded-xl border border-line bg-white p-5 sm:grid-cols-[180px_minmax(0,1fr)]">
        <div>
          <p className="text-4xl font-extrabold">{summary.count ? summary.average.toFixed(1) : "–"}</p>
          <p className="text-sm text-mute">{summary.count} rating{summary.count === 1 ? "" : "s"}</p>
          <p className="mt-2 text-sm">Shoppers see: <b>{ratingLabel(summary)}</b></p>
        </div>
        <div className="flex flex-col gap-1.5" aria-label="Ratings by number of stars">
          {[5, 4, 3, 2, 1].map((n) => (
            <div key={n} className="flex items-center gap-2 text-sm">
              <span className="w-14 shrink-0">{n} star{n === 1 ? "" : "s"}</span>
              <span className="h-3 flex-1 overflow-hidden rounded-full bg-paper">
                <span className="block h-full rounded-full bg-sun-dark" style={{ width: `${(summary.byStars[n - 1] / max) * 100}%` }} />
              </span>
              <span className="w-8 text-right tabular-nums">{summary.byStars[n - 1]}</span>
            </div>
          ))}
        </div>
      </section>
      {list.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-mute">No ratings yet. They appear here after shoppers rate completed orders.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((r) => (
            <li key={r.id} className="rounded-xl border border-line bg-white p-4">
              <p className="flex flex-wrap items-center justify-between gap-2">
                <b aria-label={`${r.stars} out of 5 stars`} className="text-lg text-[#A87400]">{"★".repeat(r.stars)}<span className="text-[#C9C2B2]">{"★".repeat(5 - r.stars)}</span></b>
                <span className="text-sm text-mute">{r.shopperFirstName} · Order #{r.orderNo} · {when(r.at)}</span>
              </p>
              {r.note ? <p className="mt-1 whitespace-pre-line">{r.note}</p> : <p className="mt-1 text-sm text-mute">No note.</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
