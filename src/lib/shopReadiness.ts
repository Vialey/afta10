import "server-only";
// Loads what the shop checklist needs (src/lib/shopChecklist.ts) for one or many shops, in a few queries.
import { and, count, eq, inArray, isNotNull } from "drizzle-orm";
import { db, products, pushSubscriptions, users, vendorProfiles } from "@/db";
import { shopChecklist, type ShopFacts } from "@/lib/shopChecklist";

export async function shopFacts(
  ids: string[],
): Promise<Map<string, ShopFacts>> {
  if (!ids.length) return new Map();
  const [rows, withPhoto, devices] = await Promise.all([
    db
      .select({
        id: users.id,
        verified: users.emailVerifiedAt,
        p: vendorProfiles,
      })
      .from(vendorProfiles)
      .innerJoin(users, eq(users.id, vendorProfiles.userId))
      .where(inArray(vendorProfiles.userId, ids))
      .all(),
    db
      .select({ id: products.vendorId, n: count() })
      .from(products)
      .where(
        and(
          inArray(products.vendorId, ids),
          eq(products.archived, false),
          isNotNull(products.photoPath),
        ),
      )
      .groupBy(products.vendorId)
      .all(),
    db
      .select({ id: pushSubscriptions.userId, n: count() })
      .from(pushSubscriptions)
      .where(inArray(pushSubscriptions.userId, ids))
      .groupBy(pushSubscriptions.userId)
      .all(),
  ]);
  const photos = new Map(withPhoto.map((r) => [r.id, r.n]));
  const phones = new Map(devices.map((r) => [r.id, r.n]));
  return new Map(
    rows.map(({ id, verified, p }) => [
      id,
      {
        emailConfirmed: !!verified,
        approval: p.approval,
        hasLogo: !!p.logoPath,
        productsWithPhoto: photos.get(id) ?? 0,
        hoursSet: !!p.hoursSetAt,
        offersDelivery: p.offersDelivery,
        offersPickup: p.offersPickup,
        deliveryChosen: !!p.deliveryPlan,
        hasPickupSpot: !!p.pickupSpot?.trim(),
        phoneAlerts: (phones.get(id) ?? 0) > 0,
      },
    ]),
  );
}

export async function checklistFor(id: string) {
  const facts = (await shopFacts([id])).get(id);
  return facts ? shopChecklist(facts) : null;
}
