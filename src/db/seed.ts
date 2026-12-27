// Demo accounts and sample sales. Used by `npm run db:seed` on your computer and, automatically, when a
// Vercel server starts (src/instrumentation.ts). On the live site it only ever adds the master and sample
// vendor with the private passwords from Vercel's settings, never the public demo passwords.
// Everything here only ADDS what is missing; existing accounts and data are never changed.
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import { hashPassword } from "../lib/auth/password";
import * as schema from "./schema";

type Db = LibSQLDatabase<typeof schema>;

export const DEMO = {
  master: {
    email: "master@afta10.test",
    password: "master-demo-2026",
    name: "Demo Master Owner",
  },
  admin: {
    email: "admin@afta10.test",
    password: "admin-demo-2026",
    name: "Demo Staff Member",
  },
  vendor: {
    email: "vendor@afta10.test",
    password: "vendor-demo-2026",
    name: "Jordan Baptiste",
  },
};

// Small deterministic random generator so the sample data is the same every time.
let seed = 42;
const rand = () => (seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
const pick = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)];

async function upsertUser(
  db: Db,
  u: { email: string; password: string; name: string },
  role: "master" | "admin" | "vendor",
  extra: Partial<typeof schema.users.$inferInsert> = {},
) {
  const found = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, u.email))
    .get();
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

export interface SeedOptions {
  /** Master account to create if none exists. Defaults to the public demo master (never on the live site). */
  master?: { email: string; password: string; name: string } | null;
  /** Add the demo staff account (public password). */
  staff?: boolean;
  /** Password for the sample vendor (Jordan's Late Kitchen). null = no sample vendor. */
  vendorPassword?: string | null;
}

export async function seedDemo(
  db: Db,
  log: (line: string) => void = console.log,
  opts: SeedOptions = {},
) {
  const masterIn = opts.master === undefined ? DEMO.master : opts.master;
  const withStaff = opts.staff ?? true;
  const vendorPassword =
    opts.vendorPassword === undefined
      ? DEMO.vendor.password
      : opts.vendorPassword;
  if (
    process.env.VERCEL_ENV === "production" &&
    (masterIn?.password === DEMO.master.password ||
      withStaff ||
      vendorPassword === DEMO.vendor.password)
  )
    throw new Error("Public demo passwords are never used on the live site.");

  const existingMaster = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.role, "master"))
    .get();
  if (!existingMaster && masterIn) await upsertUser(db, masterIn, "master");
  if (withStaff)
    await upsertUser(db, DEMO.admin, "admin", {
      permissions: {
        blockAccounts: true,
        removeAccounts: false,
        manageOperations: true,
      },
    });
  if (vendorPassword === null) {
    log("Accounts ready (no sample vendor).");
    return;
  }
  const vendorId = await upsertUser(
    db,
    { ...DEMO.vendor, password: vendorPassword },
    "vendor",
    { dateOfBirth: "1988-03-14" },
  );

  if (
    !(await db
      .select()
      .from(schema.vendorProfiles)
      .where(eq(schema.vendorProfiles.userId, vendorId))
      .get())
  ) {
    await db.insert(schema.vendorProfiles).values({
      userId: vendorId,
      businessName: "Jordan's Late Kitchen",
      addressLine: "12 Middle Street",
      area: "Kingstown",
      storeColor: "purple",
      pickupSpot:
        "Front counter, Middle Street, Kingstown. Ring the bell after 10 pm.",
      // Example delivery areas and fees (see src/lib/delivery.ts).
      deliveryPlan: JSON.stringify({
        everywhereCents: null,
        fees: {
          Kingstown: 500,
          "Kingstown Park": 500,
          "Cane Garden": 600,
          "Arnos Vale": 800,
          Calliaqua: 1000,
          Villa: 1000,
        },
        minOrderCents: 1500,
        lateExtraCents: 300,
      }),
      approval: "approved",
    });
  }

  const SAMPLE_CHOICES = [
    {
      id: "gsize",
      name: "Size",
      pick: "one",
      required: true,
      max: 1,
      choices: [
        { id: "regular", name: "Regular", priceCents: 0, inStock: true },
        { id: "large", name: "Large", priceCents: 500, inStock: true },
      ],
    },
    {
      id: "gextras",
      name: "Extras",
      pick: "many",
      required: false,
      max: 3,
      choices: [
        { id: "cheese", name: "Cheese", priceCents: 200, inStock: true },
        { id: "pepper", name: "Pepper sauce", priceCents: 0, inStock: true },
        { id: "slaw", name: "Coleslaw", priceCents: 150, inStock: true },
      ],
    },
  ];
  let products = await db
    .select()
    .from(schema.products)
    .where(eq(schema.products.vendorId, vendorId))
    .all();
  if (!products.length) {
    const rows = [
      ["Chicken roti, large", "hot-food", 1800, "orange"],
      ["Curry goat roti", "hot-food", 2400, "brown"],
      ["Fish cakes, 6 pieces", "hot-food", 1200, null],
      ["Bake and saltfish", "hot-food", 1200, "sun"],
      ["Sorrel drink, 500 ml", "drinks", 600, "red"],
      ["Mauby, 500 ml", "drinks", 500, "brown"],
    ] as const;
    // Fixed ids: if two servers start at once, the database refuses the second copy instead of doubling the menu.
    await db.insert(schema.products).values(
      rows.map(([name, category, priceCents, color], i) => ({
        id: `${vendorId}-sample-${i}`,
        vendorId,
        name,
        category,
        priceCents,
        color,
        description: "",
        // One example of product choices (src/lib/productOptions.ts).
        options: i === 1 ? JSON.stringify(SAMPLE_CHOICES) : null,
      })),
    );
    products = await db
      .select()
      .from(schema.products)
      .where(eq(schema.products.vendorId, vendorId))
      .all();
  }

  const hasOrders = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.vendorId, vendorId))
    .get();
  if (!hasOrders) {
    // ~120 nights of sample orders, mostly between 8 p.m. and 3 a.m. St. Vincent time.
    const now = Date.now();
    const nightHours = [20, 21, 22, 22, 23, 23, 23, 0, 0, 1, 1, 2, 3];
    const orderRows: (typeof schema.orders.$inferInsert)[] = [];
    const itemRows: (typeof schema.orderItems.$inferInsert)[] = [];
    for (let day = 0; day < 120; day++) {
      const weekend =
        new Date(now - day * 86_400_000).getUTCDay() % 6 === 0 ||
        new Date(now - day * 86_400_000).getUTCDay() === 5;
      const count = Math.floor(rand() * (weekend ? 14 : 8)) + 2;
      for (let n = 0; n < count; n++) {
        const hour = pick(nightHours);
        // St. Vincent local midnight of `day` days ago, then add the hour (after-midnight hours fall on the next date)
        const base =
          Math.floor((now - 4 * 3_600_000) / 86_400_000) * 86_400_000 +
          4 * 3_600_000 -
          day * 86_400_000;
        const placedAt = new Date(
          base +
            (hour < 12 ? hour + 24 : hour) * 3_600_000 -
            86_400_000 +
            Math.floor(rand() * 3_600_000),
        );
        if (placedAt.getTime() > now) continue;
        const lines = Array.from(
          { length: 1 + Math.floor(rand() * 3) },
          () => ({ p: pick(products), qty: 1 + Math.floor(rand() * 2) }),
        );
        const subtotalCents = lines.reduce(
          (s, l) => s + l.p.priceCents * l.qty,
          0,
        );
        const orderId = `${vendorId}-sample-${day}-${n}`;
        orderRows.push({
          id: orderId,
          vendorId,
          placedAt,
          status: rand() < 0.05 ? "cancelled" : "completed",
          fulfilment: rand() < 0.6 ? "delivery" : "pickup",
          subtotalCents,
          isSample: true,
        });
        lines.forEach((l, i) =>
          itemRows.push({
            id: `${orderId}-${i}`,
            orderId,
            productId: l.p.id,
            name: l.p.name,
            qty: l.qty,
            priceCents: l.p.priceCents,
          }),
        );
      }
    }
    // Saved in a few large batches in one all-or-nothing step: quick over the internet to a hosted database,
    // and with fixed ids a second server starting at the same moment cannot add the sample sales twice.
    const chunk = <T>(xs: T[], size = 200) =>
      Array.from({ length: Math.ceil(xs.length / size) }, (_, i) =>
        xs.slice(i * size, i * size + size),
      );
    const statements = [
      ...chunk(orderRows).map((c) => db.insert(schema.orders).values(c)),
      ...chunk(itemRows).map((c) => db.insert(schema.orderItems).values(c)),
    ];
    if (statements.length)
      await db.batch(
        statements as [
          (typeof statements)[number],
          ...(typeof statements)[number][],
        ],
      );
  }

  // Only print passwords that are public demo passwords anyway.
  const show = (pw: string, demo: string) =>
    pw === demo ? pw : "(your own password)";
  log("Demo data ready. Sign in with:");
  if (existingMaster)
    log(`  Master: your existing master account (${existingMaster.email})`);
  else if (masterIn)
    log(
      `  Master: ${masterIn.email} / ${show(masterIn.password, DEMO.master.password)}  (at /admin/login)`,
    );
  if (withStaff)
    log(
      `  Staff:  ${DEMO.admin.email} / ${DEMO.admin.password}  (at /admin/login)`,
    );
  log(
    `  Vendor: ${DEMO.vendor.email} / ${show(vendorPassword, DEMO.vendor.password)}  (at /vendor-account/login)`,
  );
}
