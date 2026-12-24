"use client";

// SKELETON admin console. M6 adds vendor approvals, ID review queue, refunds and bans,
// behind an admin-only sign-in.
import { getVendor } from "@/lib/data";
import { useStore } from "@/store/AppStore";

export default function AdminPage() {
  const { state } = useStore();
  const flagged = state.orders.flatMap((o) => o.chat.filter((m) => m.flagged).map((m) => ({ order: o, m })));
  const failed = state.searchLog.filter((s) => s.results === 0);

  return (
    <div>
      <h2 className="mb-1 text-2xl font-bold">Demo insights</h2>
      <p className="mb-6 text-sm text-mute">From the browser-only demo shop on this device: flagged chat messages and searches that found nothing.</p>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-white p-5">
          <h2 className="mb-1 text-lg font-bold">Flagged chat messages</h2>
          <p className="mb-3 text-sm text-mute">Messages where contact details were hidden. The original text is visible only here.</p>
          {flagged.length === 0 && <p className="text-mute">None yet.</p>}
          <ul className="flex flex-col gap-2 text-sm">
            {flagged.map(({ order, m }, i) => (
              <li key={i} className="rounded-lg bg-paper p-3">
                <b>#{order.id}</b> · {getVendor(order.vendorId)?.name} · from {m.from}
                <span className="block">Typed: “{m.original}”</span>
                <span className="block text-mute">Shown: “{m.text}”</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border border-line bg-white p-5">
          <h2 className="mb-1 text-lg font-bold">Searches with no results</h2>
          <p className="mb-3 text-sm text-mute">What people want that no vendor sells yet. Use it to recruit vendors.</p>
          {failed.length === 0 && <p className="text-mute">None yet.</p>}
          <ul className="flex flex-wrap gap-2">
            {failed.map((s, i) => (
              <li key={i} className="rounded-full bg-paper px-3 py-1 text-sm">
                {s.q}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
