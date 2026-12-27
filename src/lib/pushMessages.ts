// Phone notification wording (pure, tested). Lock screens can be read by anyone nearby, so these carry only the order
// number and what happened: never names, items, addresses, codes or message text.
import { shortOrderNo } from "@/lib/orderStatus";
import { ACCEPT_WINDOW_MINUTES } from "@/lib/orderFlow";

export interface PushMessage {
  title: string;
  body: string;
  /** Page to open when tapped (always on this site). */
  url: string;
  /** Notifications with the same tag replace each other, so one order doesn't fill the screen. */
  tag: string;
}

export type PushEvent =
  | { kind: "shop-new-order"; orderId: string }
  | { kind: "shop-cancelled"; orderId: string }
  | { kind: "shop-message"; orderId: string }
  | { kind: "shopper-update"; orderId: string; status: "accepted" | "ready" | "cancelled" }
  | { kind: "shopper-message"; orderId: string };

export function pushMessage(e: PushEvent): PushMessage {
  const no = shortOrderNo(e.orderId);
  const shop = { url: "/vendor-account/orders", tag: `order-${no}` };
  const mine = { url: `/orders/${e.orderId}`, tag: `order-${no}` };
  switch (e.kind) {
    case "shop-new-order":
      return { title: `New order #${no}`, body: `Tap to accept it within ${ACCEPT_WINDOW_MINUTES} minutes.`, ...shop };
    case "shop-cancelled":
      return { title: `Order #${no} was cancelled`, body: "Tap to see the details.", ...shop };
    case "shop-message":
      return { title: `New message on order #${no}`, body: "Tap to read it.", ...shop, tag: `chat-${no}` };
    case "shopper-message":
      return { title: `New message from the shop`, body: `About order #${no}. Tap to read it.`, ...mine, tag: `chat-${no}` };
    case "shopper-update":
      return e.status === "accepted"
        ? { title: `Order #${no} accepted`, body: "The shop is preparing it.", ...mine }
        : e.status === "ready"
          ? { title: `Order #${no} is ready`, body: "Tap to see the details.", ...mine }
          : { title: `Order #${no} was cancelled`, body: "Tap to see why. No money was taken.", ...mine };
  }
}

/** A short, non-identifying label for a device, from its browser description. */
export function deviceLabel(userAgent: string): string {
  const ua = userAgent || "";
  const kind = /ipad|tablet/i.test(ua) ? "tablet" : /iphone|android.*mobile|mobile/i.test(ua) ? "phone" : "computer";
  const os = /iphone|ipad|ipod/i.test(ua) ? "iPhone" : /android/i.test(ua) ? "Android" : /windows/i.test(ua) ? "Windows" : /mac os/i.test(ua) ? "Mac" : /linux/i.test(ua) ? "Linux" : "";
  if (os === "iPhone") return kind === "tablet" ? "iPad" : "iPhone";
  return os ? `${os} ${kind}` : `Other ${kind}`;
}
