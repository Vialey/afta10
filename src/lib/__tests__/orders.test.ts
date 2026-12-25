// Placing real orders against a throwaway database file.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const dir = mkdtempSync(path.join(tmpdir(), "afta10-orders-"));
let db: typeof import("@/db");
let ordersMod: typeof import("../orders");
let accounts: typeof import("../auth/accounts");
const evening = new Date("2026-12-25T02:00:00Z"); // 10 p.m. in St. Vincent

beforeAll(async () => {
  for (const k of ["VERCEL", "VERCEL_ENV", "EMAIL_PROVIDER", "RESEND_API_KEY", "TURSO_DATABASE_URL"]) vi.stubEnv(k, "");
  vi.stubEnv("DATABASE_URL", `file:${dir}/test.db`);
  db = await import("@/db");
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  await migrate(db.getDb(), { migrationsFolder: path.resolve(__dirname, "../../../drizzle") });
  ordersMod = await import("../orders");
  accounts = await import("../auth/accounts");
});
afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

let n = 0;
async function person(role: "vendor" | "customer") {
  return accounts.createUser({ email: `p${++n}@example.com`, password: "a-password-1", legalName: "Kesha Williams", dateOfBirth: null, role, verified: true });
}
async function shop(approval: "approved" | "pending" = "approved") {
  const v = await person("vendor");
  await db.db.insert(db.vendorProfiles).values({ userId: v.id, businessName: `Shop ${n}`, addressLine: "1 Private Road", area: "Kingstown", approval });
  return v;
}
async function product(vendorId: string, priceCents: number, extra: Partial<{ inStock: boolean; archived: boolean }> = {}) {
  const id = `prod-${++n}`;
  await db.db.insert(db.products).values({ id, vendorId, name: `Thing ${n}`, category: "groceries", priceCents, ...extra });
  return id;
}
async function address(userId: string) {
  const id = `addr-${++n}`;
  await db.db.insert(db.addresses).values({ id, userId, label: "Home", line: "12 Bay Street", area: "Kingstown", notes: "Blue gate", isDefault: true });
  return id;
}

describe("placing orders", () => {
  it("saves one order per shop with server prices, a hand-off code and pretend payment", async () => {
    const [a, b, me] = [await shop(), await shop(), await person("customer")];
    const [p1, p2] = [await product(a.id, 1000), await product(b.id, 2000)];
    const addr = await address(me.id);
    const lines = [{ productId: p1, qty: 2 }, { productId: p2, qty: 1 }];
    const quote = await ordersMod.quoteBasket(lines, "delivery", evening);
    expect(quote.totalCents).toBe(2000 + 500 + 100 + 2000 + 500 + 100);

    const res = await ordersMod.placeOrders(me, { lines, fulfilment: "delivery", addressId: addr, expectedTotalCents: quote.totalCents }, evening);
    expect(res).toHaveProperty("ok", true);
    const mine = await ordersMod.customerOrders(me.id);
    expect(mine).toHaveLength(2);
    for (const { order } of mine) {
      expect(order).toMatchObject({ status: "placed", payment: "pretend", deliveryAddress: "12 Bay Street, Kingstown", deliveryNotes: "Blue gate" });
      expect(order.handoffCode).toMatch(/^\d{4}$/);
    }
    const one = await ordersMod.customerOrder(me.id, mine[0].order.id);
    expect(one?.items.length).toBe(1);
    const someoneElse = await person("customer");
    expect(await ordersMod.customerOrder(someoneElse.id, mine[0].order.id)).toBeNull();
  });

  it("refuses if the price changed since the shopper saw it", async () => {
    const [a, me] = [await shop(), await person("customer")];
    const p = await product(a.id, 1000);
    const res = await ordersMod.placeOrders(me, { lines: [{ productId: p, qty: 1 }], fulfilment: "pickup", expectedTotalCents: 999 }, evening);
    expect(res).toMatchObject({ error: expect.stringMatching(/Prices have changed/) });
  });

  it("refuses unavailable products: out of stock, removed, or from a shop that isn't approved", async () => {
    const [a, pending, me] = [await shop(), await shop("pending"), await person("customer")];
    for (const p of [await product(a.id, 500, { inStock: false }), await product(a.id, 500, { archived: true }), await product(pending.id, 500)]) {
      const quote = await ordersMod.quoteBasket([{ productId: p, qty: 1 }], "pickup", evening);
      expect(quote.unavailable).toHaveLength(1);
      const res = await ordersMod.placeOrders(me, { lines: [{ productId: p, qty: 1 }], fulfilment: "pickup", expectedTotalCents: 0 }, evening);
      expect(res).toHaveProperty("error");
    }
  });

  it("needs the shopper's own address for delivery, and a shopper account", async () => {
    const [a, me, other] = [await shop(), await person("customer"), await person("customer")];
    const p = await product(a.id, 1000);
    const lines = [{ productId: p, qty: 1 }];
    const { totalCents } = await ordersMod.quoteBasket(lines, "delivery", evening);
    const theirs = await address(other.id);
    expect(await ordersMod.placeOrders(me, { lines, fulfilment: "delivery", addressId: theirs, expectedTotalCents: totalCents }, evening)).toMatchObject({ error: expect.stringMatching(/delivery address/) });
    expect(await ordersMod.placeOrders(a, { lines, fulfilment: "delivery", expectedTotalCents: totalCents }, evening)).toMatchObject({ error: expect.stringMatching(/shopper accounts/) });
    expect(await ordersMod.customerOrders(me.id)).toHaveLength(0);
  });
});
