// npm run db:seed — DEMO accounts and sample sales for trying the app on your own computer.
// Refuses to run in production. All demo passwords are below; never use them for real accounts.
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { hashPassword } from "../src/lib/auth/password";
import { db, runMigrations, schema } from "./db";

export const DEMO = {
  master: { email: "master@afta10.test", password: "master-demo-2026", name: "Demo Master Owner" },
  admin: { email: "admin@afta10.test", password: "admin-demo-2026", name: "Demo Staff Member" },
  vendor: { email: "vendor@afta10.test", password: "vendor-demo-2026", name: "Jordan Baptiste" },
};

// Small deterministic random generator so the sample data is the same every time.
let seed = 42;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];

async function upsertUser(u: { email: string; password: string; name: string }, role: "master" | "admin" | "vendor", extra: Partial<typeof schema.users.$inferInsert> = {}) {
  const found = await db.select().from(schema.users).where(eq(schema.users.email, u.email)).get();
  if (found) return found.id;
  const id = randomUUID();
  await db.insert(schema.users).values({
    id,
    email: u.email,
    legalName: u.name,
    passwordHash: await hashPassword(u.password),
    role,
    emailVerifiedAt: new Date(),
    ...extra,
  });
  return id;
}

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Demo data is for development only.");
  await runMigrations();

  const existingMaster = await db.select().from(schema.users).where(eq(schema.users.role, "master")).get();
  if (!existingMaster) await upsertUser(DEMO.master, "master");
  await upsertUser(DEMO.admin, "admin", { permissions: { blockAccounts: true, removeAccounts: false, manageOperations: true } });
  const vendorId = await upsertUser(DEMO.vendor, "vendor", { dateOfBirth: "1988-03-14" });

  if (!(await db.select().from(schema.vendorProfiles).where(eq(schema.vendorProfiles.userId, vendorId)).get())) {
    await db.insert(schema.vendorProfiles).values({
      userId: vendorId,
      businessName: "Jordan's Late Kitchen",
      addressLine: "12 Middle Street",
      area: "Kingstown",
      storeColor: "purple",
      approval: "approved",
    });
  }

  let products = await db.select().from(schema.products).where(eq(schema.products.vendorId, vendorId)).all();
  if (!products.length) {
    const rows = [
      ["Chicken roti, large", "hot-food", 1800, "orange"],
      ["Curry goat roti", "hot-food", 2400, "brown"],
      ["Fish cakes, 6 pieces", "hot-food", 1200, null],
      ["Bake and saltfish", "hot-food", 1200, "sun"],
      ["Sorrel drink, 500 ml", "drinks", 600, "red"],
      ["Mauby, 500 ml", "drinks", 500, "brown"],
    ] as const;
    for (const [name, category, priceCents, color] of rows) {
      await db.insert(schema.products).values({ id: randomUUID(), vendorId, name, category, priceCents, color, description: "" });
    }
    products = await db.select().from(schema.products).where(eq(schema.products.vendorId, vendorId)).all();
  }

  const hasOrders = await db.select().from(schema.orders).where(eq(schema.orders.vendorId, vendorId)).get();
  if (!hasOrders) {
    // ~120 nights of sample orders, mostly between 8 p.m. and 3 a.m. St. Vincent time.
    const now = Date.now();
    const nightHours = [20, 21, 22, 22, 23, 23, 23, 0, 0, 1, 1, 2, 3];
    for (let day = 0; day < 120; day++) {
      const weekend = new Date(now - day * 86_400_000).getUTCDay() % 6 === 0 || new Date(now - day * 86_400_000).getUTCDay() === 5;
      const count = Math.floor(rand() * (weekend ? 14 : 8)) + 2;
      for (let n = 0; n < count; n++) {
        const hour = pick(nightHours);
        // St. Vincent local midnight of `day` days ago, then add the hour (after-midnight hours fall on the next date)
        const base = Math.floor((now - 4 * 3_600_000) / 86_400_000) * 86_400_000 + 4 * 3_600_000 - day * 86_400_000;
        const placedAt = new Date(base + (hour < 12 ? hour + 24 : hour) * 3_600_000 - 86_400_000 + Math.floor(rand() * 3_600_000));
        if (placedAt.getTime() > now) continue;
        const lines = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => ({ p: pick(products), qty: 1 + Math.floor(rand() * 2) }));
        const subtotalCents = lines.reduce((s, l) => s + l.p.priceCents * l.qty, 0);
        const orderId = randomUUID();
        await db.insert(schema.orders).values({
          id: orderId,
          vendorId,
          placedAt,
          status: rand() < 0.05 ? "cancelled" : "completed",
          fulfilment: rand() < 0.6 ? "delivery" : "pickup",
          subtotalCents,
          isSample: true,
        });
        for (const l of lines) {
          await db.insert(schema.orderItems).values({ id: randomUUID(), orderId, productId: l.p.id, name: l.p.name, qty: l.qty, priceCents: l.p.priceCents });
        }
      }
    }
  }

  console.log("Demo data ready. Sign in with:");
  if (!existingMaster) console.log(`  Master: ${DEMO.master.email} / ${DEMO.master.password}  (at /admin/login)`);
  else console.log(`  Master: your existing master account (${existingMaster.email})`);
  console.log(`  Staff:  ${DEMO.admin.email} / ${DEMO.admin.password}  (at /admin/login)`);
  console.log(`  Vendor: ${DEMO.vendor.email} / ${DEMO.vendor.password}  (at /vendor-account/login)`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
