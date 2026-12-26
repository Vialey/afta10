// Staff only: order-chat messages where contact details were hidden, with what was actually typed.
import { requireUser } from "@/lib/auth/session";
import { flaggedMessages } from "@/lib/chat";

export const metadata = { title: "Flagged messages" };
export const dynamic = "force-dynamic";

const when = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/St_Vincent", dateStyle: "medium", timeStyle: "short" });

export default async function FlaggedMessagesPage() {
  await requireUser(["master", "admin"], "/admin/login");
  const rows = await flaggedMessages();
  return (
    <div>
      <h2 className="mb-1 text-2xl font-extrabold">Flagged messages</h2>
      <p className="mb-5 text-mute">
        Order-chat messages where contact details or outside-contact invitations were hidden. The other person only saw the hidden version. Watch for
        anyone repeatedly trying to take orders off Afta 10.
      </p>
      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-mute">Nothing flagged yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper">
              <tr>
                <th className="p-3">When</th>
                <th className="p-3">Order</th>
                <th className="p-3">From</th>
                <th className="p-3">What they typed</th>
                <th className="p-3">Hidden</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ message: m, shopName, senderName }) => (
                <tr key={m.id} className="border-t border-line align-top">
                  <td className="p-3 whitespace-nowrap">{when(m.createdAt)}</td>
                  <td className="p-3 whitespace-nowrap">#{m.orderId.slice(0, 6).toUpperCase()} · {shopName}</td>
                  <td className="p-3">{m.senderRole === "vendor" ? `Shop (${shopName})` : `Shopper (${senderName ?? "unknown"})`}</td>
                  <td className="p-3 whitespace-pre-wrap">{m.original}</td>
                  <td className="p-3">{m.reasons}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
