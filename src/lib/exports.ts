import "server-only";
// The master's data downloads (spreadsheet files). Choose columns carefully: never passwords, sign-in or email codes,
// hand-off codes, shopper street addresses or anything unfiltered (chat originals, rating notes before filtering).
import { asc, eq } from "drizzle-orm";
import {
  db,
  orderItems,
  orders,
  products,
  ratings,
  users,
  vendorProfiles,
} from "@/db";
import { deliversToLabel, parseDeliveryPlan } from "@/lib/delivery";
import { shortOrderNo } from "@/lib/orderStatus";
import { centsToText, toCsv, type Cell } from "@/lib/csv";

export const DOWNLOADS = {
  shops: {
    label: "Shops",
    about:
      "Every shop account, its approval, options and delivery areas. Includes private details (legal name, email, street address): keep the file safe.",
  },
  products: {
    label: "Products",
    about:
      "Every product with its shop, price and stock. Removed products are marked.",
  },
  orders: {
    label: "Orders",
    about:
      "Every order with its shop, steps, amounts and cancellations. Shoppers by first name only; no addresses or hand-off codes. Made-up sample orders are marked in the last column.",
  },
  ratings: {
    label: "Ratings",
    about: "Every rating with its stars and the filtered note.",
  },
} as const;
export type DownloadKind = keyof typeof DOWNLOADS;
export const isDownloadKind = (k: string): k is DownloadKind =>
  Object.hasOwn(DOWNLOADS, k);

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

async function shopNames() {
  const rows = await db
    .select({ id: vendorProfiles.userId, name: vendorProfiles.businessName })
    .from(vendorProfiles)
    .all();
  return new Map(rows.map((r) => [r.id, r.name]));
}

export async function buildDownload(
  kind: DownloadKind,
): Promise<{ csv: string; rows: number }> {
  let header: string[];
  let rows: Cell[][];
  if (kind === "shops") {
    const list = await db
      .select({ u: users, p: vendorProfiles })
      .from(vendorProfiles)
      .innerJoin(users, eq(users.id, vendorProfiles.userId))
      .orderBy(asc(users.createdAt))
      .all();
    header = [
      "Shop id",
      "Shop name",
      "Legal name",
      "Email",
      "Street address",
      "Area",
      "Approval",
      "Account",
      "Joined",
      "Delivery",
      "Pickup",
      "Paused",
      "Delivery areas",
      "Pickup spot",
    ];
    rows = list.map(({ u, p }) => [
      u.id,
      p.businessName,
      u.legalName,
      u.email,
      p.addressLine,
      p.area,
      p.approval,
      u.status,
      u.createdAt,
      p.offersDelivery,
      p.offersPickup,
      p.paused,
      p.offersDelivery
        ? p.deliveryPlan
          ? deliversToLabel(parseDeliveryPlan(p.deliveryPlan), 99)
          : "Not chosen yet (EC$ 5 everywhere)"
        : "",
      p.pickupSpot,
    ]);
  } else if (kind === "products") {
    const [list, shops] = await Promise.all([
      db.select().from(products).orderBy(asc(products.createdAt)).all(),
      shopNames(),
    ]);
    header = [
      "Product id",
      "Shop",
      "Name",
      "Category",
      "Price EC$",
      "In stock",
      "Removed",
      "Added",
    ];
    rows = list.map((p) => [
      p.id,
      shops.get(p.vendorId) ?? "",
      p.name,
      p.category,
      centsToText(p.priceCents),
      p.inStock,
      p.archived,
      p.createdAt,
    ]);
  } else if (kind === "orders") {
    const [list, items, shops, people] = await Promise.all([
      db.select().from(orders).orderBy(asc(orders.placedAt)).all(),
      db
        .select({
          orderId: orderItems.orderId,
          name: orderItems.name,
          label: orderItems.optionsLabel,
          qty: orderItems.qty,
        })
        .from(orderItems)
        .all(),
      shopNames(),
      db
        .select({ id: users.id, name: users.legalName })
        .from(users)
        .where(eq(users.role, "customer"))
        .all(),
    ]);
    const byOrder = new Map<string, string[]>();
    for (const it of items)
      byOrder.set(it.orderId, [
        ...(byOrder.get(it.orderId) ?? []),
        `${it.qty} × ${it.name}${it.label ? ` (${it.label})` : ""}`,
      ]);
    const names = new Map(people.map((p) => [p.id, firstName(p.name)]));
    header = [
      "Order",
      "Placed",
      "Shop",
      "Shopper (first name)",
      "Status",
      "Delivery or pickup",
      "Items",
      "Items EC$",
      "Delivery EC$",
      "Service fee EC$",
      "Total EC$",
      "Payment",
      "Accepted",
      "Ready",
      "Completed",
      "Cancelled",
      "Cancelled by",
      "Cancel reason",
      "Generated sample",
    ];
    rows = list.map((o) => [
      shortOrderNo(o.id),
      o.placedAt,
      shops.get(o.vendorId) ?? "",
      (o.customerId && names.get(o.customerId)) || "",
      o.status,
      o.fulfilment,
      (byOrder.get(o.id) ?? []).join("; "),
      centsToText(o.subtotalCents),
      centsToText(o.deliveryFeeCents),
      centsToText(o.serviceFeeCents),
      centsToText(o.totalCents),
      o.payment,
      o.acceptedAt,
      o.readyAt,
      o.completedAt,
      o.cancelledAt,
      o.cancelledBy,
      o.cancelReason,
      o.isSample,
    ]);
  } else {
    const [list, shops] = await Promise.all([
      db.select().from(ratings).orderBy(asc(ratings.createdAt)).all(),
      shopNames(),
    ]);
    header = [
      "Order",
      "Shop",
      "Stars",
      "Note (filtered)",
      "Flagged",
      "Hidden",
      "Rated",
      "Changed",
    ];
    rows = list.map((r) => [
      shortOrderNo(r.orderId),
      shops.get(r.vendorId) ?? "",
      r.stars,
      r.note,
      r.flagged,
      r.hidden,
      r.createdAt,
      r.updatedAt,
    ]);
  }
  return { csv: toCsv(header, rows), rows: rows.length };
}
