import { ACCEPT_WINDOW_MINUTES } from "@/lib/orderFlow";
import { vendorOrders } from "@/lib/orders";
import { loadVendor } from "@/lib/vendor";
import { AutoRefresh } from "@/components/AutoRefresh";
import { PauseSwitch } from "../hours/PauseSwitch";
import { OrderCard } from "./OrderCard";

export const metadata = { title: "Orders" };

export default async function VendorOrdersPage() {
  const { user, profile } = await loadVendor();
  const { open, finished } = await vendorOrders(user.id);
  const groups = [
    ["New: accept or decline", open.filter((o) => o.status === "placed")],
    ["Preparing", open.filter((o) => o.status === "accepted")],
    ["Ready for hand-off", open.filter((o) => o.status === "ready")],
  ] as const;

  return (
    <div>
      <AutoRefresh seconds={30} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-2xl font-extrabold">Orders</h2>
        <p className="text-sm text-mute">Updates by itself every 30 seconds. New orders are cancelled if not accepted within {ACCEPT_WINDOW_MINUTES} minutes.</p>
      </div>
      <div className="mb-4">
        <PauseSwitch paused={profile.paused} />
      </div>
      <p className="mb-5 rounded-xl border-2 border-dashed border-sun bg-cream p-4 text-sm">
        Test orders: payments are pretend, so no money is taken from shoppers or paid to you yet.
      </p>
      {open.length === 0 && <p className="mb-6 rounded-xl border border-dashed border-line bg-white p-8 text-center text-mute">No open orders right now. New orders appear here, and you also get an email.</p>}
      {groups.map(([title, list]) =>
        list.length ? (
          <section key={title} className="mb-6">
            <h3 className="mb-3 text-lg font-bold">{title} ({list.length})</h3>
            <div className="grid gap-4 lg:grid-cols-2">
              {list.map((o) => (
                <OrderCard key={o.id} order={{ ...o, placedAt: o.placedAt.toISOString() }} />
              ))}
            </div>
          </section>
        ) : null,
      )}
      {finished.length > 0 && (
        <section>
          <h3 className="mb-3 text-lg font-bold">Recently finished</h3>
          <div className="grid gap-4 lg:grid-cols-2">
            {finished.map((o) => (
              <OrderCard key={o.id} order={{ ...o, placedAt: o.placedAt.toISOString() }} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
