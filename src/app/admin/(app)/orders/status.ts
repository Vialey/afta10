import type { Order } from "@/db/schema";

const LABEL: Record<Order["status"], string> = { placed: "Waiting for shop", accepted: "Being prepared", ready: "Ready", completed: "Completed", cancelled: "Cancelled", refunded: "Refunded" };
const BY: Record<NonNullable<Order["cancelledBy"]>, string> = { vendor: "by shop", customer: "by shopper", system: "automatically", staff: "by Afta 10" };

export const STAFF_STATUS = (status: Order["status"], cancelledBy: Order["cancelledBy"]) =>
  status === "cancelled" && cancelledBy ? `Cancelled ${BY[cancelledBy]}` : LABEL[status];
