import { formatEC } from "@/lib/money";
import type { Quote } from "@/lib/pricing";
import type { Fulfilment } from "@/lib/types";

/** Items, delivery, service fee and total for a priced cart. */
export function QuoteSummary({ quote, fulfilment }: { quote: Quote; fulfilment: Fulfilment }) {
  const sum = (k: "subtotalCents" | "deliveryFeeCents" | "serviceFeeCents") => quote.orders.reduce((s, o) => s + o[k], 0);
  const from = fulfilment === "delivery" && quote.orders.some((o) => o.deliveryFeeFrom);
  const refused = fulfilment === "delivery" && quote.orders.some((o) => o.deliveryRefused);
  const rows: [string, number][] = [
    ["Items", sum("subtotalCents")],
    [fulfilment === "delivery" ? `Delivery${quote.orders.length > 1 ? ` (${quote.orders.length} shops)` : ""}${from ? ", from" : ""}` : "Pickup", sum("deliveryFeeCents")],
    ["Service fee (5%)", sum("serviceFeeCents")],
  ];
  return (
    <div>
      {rows.map(([label, cents]) => (
        <div key={label} className="flex justify-between py-1">
          <span>{label}</span>
          <span>{refused && label.startsWith("Delivery") ? "Not available" : formatEC(cents)}</span>
        </div>
      ))}
      <div className="mt-2 flex justify-between border-t border-line pt-3 text-lg font-bold">
        <span>Total{from ? ", from" : ""}</span>
        <span>{refused ? "–" : formatEC(quote.totalCents)}</span>
      </div>
      {from && <p className="mt-1 text-xs text-mute">The delivery fee depends on your area. You&apos;ll see the exact total at checkout.</p>}
    </div>
  );
}
