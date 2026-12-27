// The public star rating: "★ 4.6 (23 ratings)", or "New shop" until a shop has enough ratings. Never notes.
import { ratingLabel, type RatingSummary } from "@/lib/ratingRules";

export function RatingChip({ summary, className = "" }: { summary: RatingSummary | undefined; className?: string }) {
  const label = ratingLabel(summary);
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${summary?.show ? "bg-cream text-night" : "bg-paper text-mute"} ${className}`}
      aria-label={summary?.show ? `Rated ${summary.average.toFixed(1)} out of 5 from ${summary.count} ratings` : "New shop, not enough ratings yet"}
    >
      {label}
    </span>
  );
}
