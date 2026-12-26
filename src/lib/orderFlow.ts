// The order steps, as pure rules (tested). placed → accepted → ready → completed, or cancelled.
// The timing is a PLACEHOLDER until the founder confirms it (see docs/DECISIONS.md).

export type FlowStatus = "placed" | "accepted" | "ready" | "completed" | "cancelled" | "refunded";
export type VendorAction = "accept" | "decline" | "ready" | "complete" | "cancel";

/** A new order is cancelled automatically if the shop hasn't accepted it within this time. */
export const ACCEPT_WINDOW_MINUTES = 15;
/** Wrong hand-off codes allowed before completing is locked (the shopper or Afta 10 support must help). */
export const MAX_HANDOFF_ATTEMPTS = 5;

const VENDOR_MOVES: Record<VendorAction, { from: FlowStatus[]; to: FlowStatus }> = {
  accept: { from: ["placed"], to: "accepted" },
  decline: { from: ["placed"], to: "cancelled" },
  ready: { from: ["accepted"], to: "ready" },
  complete: { from: ["accepted", "ready"], to: "completed" },
  cancel: { from: ["accepted", "ready"], to: "cancelled" },
};

/** The status after a shop's action, or null if that action isn't allowed now. */
export function vendorMove(status: FlowStatus, action: VendorAction): FlowStatus | null {
  const move = VENDOR_MOVES[action];
  return move.from.includes(status) ? move.to : null;
}

/** Shoppers can cancel only before the shop accepts. */
export const shopperCanCancel = (status: FlowStatus) => status === "placed";

export const acceptDeadline = (placedAt: Date) => new Date(placedAt.getTime() + ACCEPT_WINDOW_MINUTES * 60_000);
export const isExpired = (status: FlowStatus, placedAt: Date, now: Date) => status === "placed" && now >= acceptDeadline(placedAt);

/** Reasons a shop can give when declining or cancelling (shown to the shopper). */
export const VENDOR_REASONS = ["Item sold out", "Too busy right now", "Closing soon", "Can't deliver to this address", "Other"] as const;

/** Order statuses that are still in progress. */
export const OPEN_STATUSES: FlowStatus[] = ["placed", "accepted", "ready"];

/** Order chat stays open while the order is in progress and for this long after it finishes. */
export const CHAT_OPEN_HOURS_AFTER = 24;
export const MAX_MESSAGE_LENGTH = 500;
export const MAX_MESSAGES_PER_MINUTE = 10;

/** True once the order finished (completed or cancelled) more than 24 hours ago. */
export function chatLocked(o: { status: FlowStatus; completedAt: Date | null; cancelledAt: Date | null }, now: Date) {
  const finished = o.status === "completed" ? o.completedAt : o.status === "cancelled" || o.status === "refunded" ? o.cancelledAt : null;
  if (!finished) return false;
  return now.getTime() >= finished.getTime() + CHAT_OPEN_HOURS_AFTER * 3_600_000;
}
