// Staff: latest shop ratings, low ones highlighted. Hiding needs "Manage operations" and a reason (activity log).
import { canManageOrders } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { staffRatings } from "@/lib/ratings";
import { rateVisibility } from "./actions";

export const metadata = { title: "Ratings" };
export const dynamic = "force-dynamic";

const when = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/St_Vincent", dateStyle: "medium", timeStyle: "short" });

export default async function StaffRatingsPage({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  const me = await requireUser(["master", "admin"], "/admin/login");
  const { done, error } = await searchParams;
  const rows = await staffRatings();
  const canHide = canManageOrders(me);
  return (
    <div>
      <h2 className="mb-1 text-2xl font-extrabold">Ratings</h2>
      <p className="mb-5 text-mute">
        The latest ratings of shops, newest first. 1–2 stars are highlighted: several from different shoppers can point to a problem shop. Shoppers only ever see
        the stars; notes are private to the shop and staff.{canHide ? " Hide a rating that is abusive or clearly unfair: it then counts nowhere." : ""}
      </p>
      {done && <p role="status" className="mb-4 rounded-xl border border-ok bg-ok-bg p-3 text-ok">{done}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-300 bg-red-50 p-3 text-red-800">{error}</p>}
      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-mute">No ratings yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.id} className={`rounded-xl border p-4 ${r.hidden ? "border-line bg-paper opacity-75" : r.stars <= 2 ? "border-red-300 bg-red-50/50" : "border-line bg-white"}`}>
              <p className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <b aria-label={`${r.stars} out of 5 stars`} className="text-[#A87400]">{"★".repeat(r.stars)}<span className="text-[#C9C2B2]">{"★".repeat(5 - r.stars)}</span></b>{" "}
                  <b>{r.shopName}</b>
                  {r.hidden && <span className="ml-2 rounded-full bg-line px-2 py-0.5 text-xs font-semibold">Hidden</span>}
                </span>
                <span className="text-sm text-mute">{r.shopperName} · Order #{r.orderNo} · {when(r.createdAt)}</span>
              </p>
              {r.note && <p className="mt-1 whitespace-pre-line">{r.note}</p>}
              {r.flagged && r.noteOriginal && <p className="mt-1 text-sm text-mute">Typed before contact details were hidden: <span className="text-ink">{r.noteOriginal}</span></p>}
              {canHide && (
                <form action={rateVisibility} className="mt-2 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="ratingId" value={r.id} />
                  <input type="hidden" name="hide" value={r.hidden ? "false" : "true"} />
                  {!r.hidden && (
                    <>
                      <label htmlFor={`reason-${r.id}`} className="sr-only">Reason for hiding</label>
                      <input id={`reason-${r.id}`} name="reason" required minLength={3} maxLength={200} placeholder="Reason for hiding" className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 text-sm" />
                    </>
                  )}
                  <button className="min-h-11 rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:bg-paper">{r.hidden ? "Show again" : "Hide rating"}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
