import type { Order } from "@/db/schema";

/** What each order status means to the shopper. */
export const SHOPPER_STATUS: Record<Order["status"], { label: string; tone: "warn" | "ok" | "plain" }> = {
  placed: { label: "Waiting for the shop", tone: "warn" },
  accepted: { label: "Being prepared", tone: "ok" },
  ready: { label: "Ready", tone: "ok" },
  completed: { label: "Completed", tone: "plain" },
  cancelled: { label: "Cancelled", tone: "plain" },
  refunded: { label: "Refunded", tone: "plain" },
};

export const TONE_CLASS = { warn: "bg-cream text-night", ok: "bg-ok-bg text-ok", plain: "bg-paper text-mute" } as const;

export const shortOrderNo = (id: string) => id.slice(0, 6).toUpperCase();
