export type CategorySlug =
  | "hot-food"
  | "groceries"
  | "drinks"
  | "pharmacy"
  | "phone-topup"
  | "household"
  | "services";

export interface Category {
  slug: CategorySlug;
  name: string;
  blurb: string;
  /** light background behind product pictures */
  tint: string;
  slide: { eyebrow: string; headline: string; text: string; bg: string };
}

/** Opening time in minutes after midnight. `close` may be above 1440 when a vendor closes after midnight. */
export interface DayHours {
  open: number;
  close: number;
}

/** Index 0 = Sunday … 6 = Saturday. `null` = closed that day. */
export type WeeklyHours = (DayHours | null)[] | "always";

export type Fulfilment = "delivery" | "pickup";

export interface Vendor {
  id: string;
  name: string;
  area: string;
  distanceMi: number;
  rating: number;
  reviewCount: number;
  hours: WeeklyHours;
  fulfilment: Fulfilment[];
}

export interface Item {
  id: string;
  vendorId: string;
  category: CategorySlug;
  name: string;
  description: string;
  /** EC$ cents, always an integer */
  priceCents: number;
  /** 0 = instant (e.g. phone credit) */
  prepMinutes: number;
  tags: string[];
}

export type OrderStatus = "placed" | "accepted" | "preparing" | "ready" | "completed" | "cancelled";

export interface ChatMessage {
  from: "customer" | "vendor" | "system";
  text: string;
  /** what the sender typed before filtering; kept for admin review only */
  original?: string;
  flagged?: boolean;
  at: string;
}

export interface Order {
  id: string;
  vendorId: string;
  lines: { itemId: string; qty: number; priceCents: number }[];
  fulfilment: Fulfilment;
  subtotalCents: number;
  deliveryFeeCents: number;
  serviceFeeCents: number;
  totalCents: number;
  status: OrderStatus;
  handoffCode: string;
  createdAt: string;
  chat: ChatMessage[];
}
