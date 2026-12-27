// Rating rules (pure, tested). Shoppers rate a shop 1–5 stars after a completed order; the public sees the average
// only once a shop has enough ratings, and never the notes.

/** Days after completion during which the shopper can rate, or change their rating. */
export const RATE_WINDOW_DAYS = 14;
/** Ratings a shop needs before its average is shown publicly ("New shop" until then). */
export const MIN_RATINGS_TO_SHOW = 3;
export const RATING_NOTE_MAX = 300;

/** Why this order can't be rated now, or null if it can. */
export function whyCantRate(order: { status: string; completedAt: Date | null }, now: Date): string | null {
  if (order.status !== "completed" || !order.completedAt) return "You can rate an order once it's completed.";
  if (now.getTime() - order.completedAt.getTime() > RATE_WINDOW_DAYS * 86_400_000) return `Ratings close ${RATE_WINDOW_DAYS} days after the order is completed.`;
  return null;
}

/** Checks stars (whole number 1–5) and tidies the note. */
export function checkRating(starsIn: unknown, noteIn: string): { stars: number; note: string | null } | { error: string } {
  const stars = Number(starsIn);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return { error: "Choose from 1 to 5 stars." };
  const note = noteIn.trim().replace(/[ \t]+/g, " ");
  if (note.length > RATING_NOTE_MAX) return { error: `Keep the note to ${RATING_NOTE_MAX} characters or fewer.` };
  return { stars, note: note || null };
}

export interface RatingSummary {
  count: number;
  /** One decimal place, e.g. 4.6. 0 when there are no ratings. */
  average: number;
  /** Whether the public may see the average. */
  show: boolean;
  /** How many ratings have 1, 2, 3, 4 and 5 stars (index 0 = 1 star). */
  byStars: [number, number, number, number, number];
}

export function summarise(stars: number[]): RatingSummary {
  const byStars: RatingSummary["byStars"] = [0, 0, 0, 0, 0];
  for (const s of stars) if (s >= 1 && s <= 5) byStars[s - 1]++;
  const count = byStars.reduce((a, b) => a + b, 0);
  const total = byStars.reduce((a, n, i) => a + n * (i + 1), 0);
  return { count, average: count ? Math.round((total / count) * 10) / 10 : 0, show: count >= MIN_RATINGS_TO_SHOW, byStars };
}

/** What the public sees: "★ 4.6 (23 ratings)" or "New shop". */
export const ratingLabel = (s: RatingSummary | undefined) =>
  s?.show ? `★ ${s.average.toFixed(1)} (${s.count} rating${s.count === 1 ? "" : "s"})` : "New shop";
