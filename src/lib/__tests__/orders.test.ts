// Placing real orders against a throwaway database file.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

const dir = mkdtempSync(path.join(tmpdir(), "afta10-orders-"));
let db: typeof import("@/db");
let ordersMod: typeof import("../orders");
let accounts: typeof import("../auth/accounts");
// 10 p.m. in St. Vincent, in the future: opening orders runs the auto-cancel check against the real clock.
const evening = new Date("2030-12-25T02:00:00Z");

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
async function address(userId: string, area = "Kingstown") {
  const id = `addr-${++n}`;
  await db.db.insert(db.addresses).values({ id, userId, label: "Home", line: "12 Bay Street", area, notes: "Blue gate", isDefault: true });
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

describe("order steps", () => {
  async function newOrder(fulfilment: "delivery" | "pickup" = "delivery", at = evening) {
    const [v, me] = [await shop(), await person("customer")];
    const p = await product(v.id, 1000);
    const addr = await address(me.id);
    const lines = [{ productId: p, qty: 1 }];
    const { totalCents } = await ordersMod.quoteBasket(lines, fulfilment, at);
    const res = await ordersMod.placeOrders(me, { lines, fulfilment, addressId: addr, expectedTotalCents: totalCents }, at);
    if (!("ok" in res)) throw new Error(res.error);
    const order = (await ordersMod.customerOrder(me.id, res.orderIds[0]))!.order;
    return { v, me, order };
  }
  const soon = (min: number) => new Date(evening.getTime() + min * 60_000);

  it("goes accept → ready → complete with the right hand-off code, and the shop sees only a first name", async () => {
    const { v, me, order } = await newOrder();
    let list = await ordersMod.vendorOrders(v.id, soon(1));
    expect(list.open[0]).toMatchObject({ shopperFirstName: "Kesha", deliveryAddress: null });
    expect(JSON.stringify(list)).not.toContain("Williams");

    expect(await ordersMod.vendorOrderStep(v, order.id, "accept", {}, soon(2))).toHaveProperty("ok", true);
    list = await ordersMod.vendorOrders(v.id, soon(3));
    expect(list.open[0].deliveryAddress).toBe("12 Bay Street, Kingstown");
    expect(await ordersMod.vendorOrderStep(v, order.id, "ready", {}, soon(10))).toHaveProperty("ok", true);
    expect(await ordersMod.vendorOrderStep(v, order.id, "complete", { code: "0000" === order.handoffCode ? "1111" : "0000" }, soon(20))).toMatchObject({ error: expect.stringMatching(/wrong/) });
    expect(await ordersMod.vendorOrderStep(v, order.id, "complete", { code: order.handoffCode! }, soon(20))).toHaveProperty("ok", true);
    const done = (await ordersMod.customerOrder(me.id, order.id))!.order;
    expect(done).toMatchObject({ status: "completed", handoffAttempts: 1 });
    expect(done.completedAt).toBeTruthy();
    list = await ordersMod.vendorOrders(v.id, soon(30));
    expect(list.finished[0]).toMatchObject({ status: "completed", deliveryAddress: null });
  });

  it("shows the shop's pickup spot only to this shopper, and only while the shop has accepted the pickup order", async () => {
    const { v, me, order } = await newOrder("pickup");
    const { eq } = await import("drizzle-orm");
    await db.db.update(db.vendorProfiles).set({ pickupSpot: "Front counter, Arnos Vale" }).where(eq(db.vendorProfiles.userId, v.id));
    expect((await ordersMod.customerOrder(me.id, order.id))!.pickupSpot).toBeNull();
    await ordersMod.vendorOrderStep(v, order.id, "accept", {}, soon(2));
    const accepted = (await ordersMod.customerOrder(me.id, order.id))!;
    expect(accepted.pickupSpot).toBe("Front counter, Arnos Vale");
    expect(JSON.stringify(accepted)).not.toContain("1 Private Road");
    const other = await person("customer");
    expect(await ordersMod.customerOrder(other.id, order.id)).toBeNull();
    await ordersMod.vendorOrderStep(v, order.id, "ready", {}, soon(5));
    expect((await ordersMod.customerOrder(me.id, order.id))!.pickupSpot).toBe("Front counter, Arnos Vale");
    await ordersMod.vendorOrderStep(v, order.id, "complete", { code: order.handoffCode! }, soon(9));
    expect((await ordersMod.customerOrder(me.id, order.id))!.pickupSpot).toBeNull();
  });

  it("locks completing after five wrong codes", async () => {
    const { v, order } = await newOrder("pickup");
    await ordersMod.vendorOrderStep(v, order.id, "accept", {}, soon(1));
    const wrong = order.handoffCode === "9999" ? "1234" : "9999";
    for (let i = 0; i < 5; i++) await ordersMod.vendorOrderStep(v, order.id, "complete", { code: wrong }, soon(2));
    expect(await ordersMod.vendorOrderStep(v, order.id, "complete", { code: order.handoffCode! }, soon(3))).toMatchObject({ error: expect.stringMatching(/Too many/) });
  });

  it("needs a reason to decline, and only the order's own shop can act on it", async () => {
    const { v, me, order } = await newOrder();
    const other = await shop();
    expect(await ordersMod.vendorOrderStep(other, order.id, "accept", {}, soon(1))).toMatchObject({ error: expect.stringMatching(/wasn't found/) });
    expect(await ordersMod.vendorOrderStep(v, order.id, "decline", { reason: "whatever" }, soon(1))).toMatchObject({ error: expect.stringMatching(/reason/) });
    expect(await ordersMod.vendorOrderStep(v, order.id, "decline", { reason: "Item sold out" }, soon(1))).toHaveProperty("ok", true);
    expect((await ordersMod.customerOrder(me.id, order.id))!.order).toMatchObject({ status: "cancelled", cancelledBy: "vendor", cancelReason: "Item sold out" });
    expect(await ordersMod.vendorOrderStep(v, order.id, "accept", {}, soon(2))).toHaveProperty("error");
  });

  it("cancels new orders automatically after 15 minutes, not before", async () => {
    const { v, me, order } = await newOrder("pickup");
    await ordersMod.expireStaleOrders(soon(14));
    expect((await ordersMod.customerOrder(me.id, order.id))!.order.status).toBe("placed");
    await ordersMod.expireStaleOrders(soon(15));
    expect((await ordersMod.customerOrder(me.id, order.id))!.order).toMatchObject({ status: "cancelled", cancelledBy: "system" });
    expect(await ordersMod.vendorOrderStep(v, order.id, "accept", {}, soon(16))).toMatchObject({ error: expect.stringMatching(/already cancelled/) });
  });

  it("lets the shopper cancel only before the shop accepts", async () => {
    const now = evening;
    const first = await newOrder("pickup", now);
    expect(await ordersMod.shopperCancel(first.me, first.order.id, now)).toHaveProperty("ok", true);
    const second = await newOrder("pickup", now);
    await ordersMod.vendorOrderStep(second.v, second.order.id, "accept", {}, now);
    expect(await ordersMod.shopperCancel(second.me, second.order.id, now)).toMatchObject({ error: expect.stringMatching(/already accepted/) });
  });
});

describe("shop hours and options", () => {
  it("refuses orders while a shop is paused or closed, or for an option it doesn't offer", async () => {
    const { eq } = await import("drizzle-orm");
    const [v, me] = [await shop(), await person("customer")];
    const p = await product(v.id, 1000);
    const lines = [{ productId: p, qty: 1 }];
    const set = (values: Record<string, unknown>) => db.db.update(db.vendorProfiles).set(values).where(eq(db.vendorProfiles.userId, v.id));
    const tryOrder = async (fulfilment: "delivery" | "pickup") => {
      const { totalCents } = await ordersMod.quoteBasket(lines, fulfilment, evening);
      return ordersMod.placeOrders(me, { lines, fulfilment, expectedTotalCents: totalCents }, evening);
    };

    await set({ paused: true });
    expect(await tryOrder("pickup")).toMatchObject({ error: expect.stringMatching(/Not taking orders right now/) });
    await set({ paused: false, hours: JSON.stringify(Array(7).fill({ open: 6 * 60, close: 18 * 60 })) }); // 6 a.m.–6 p.m.; "evening" is 10 p.m.
    expect(await tryOrder("pickup")).toMatchObject({ error: expect.stringMatching(/Closed · opens 6 a\.m\./) });
    await set({ hours: '"always"', offersDelivery: false });
    expect(await tryOrder("delivery")).toMatchObject({ error: expect.stringMatching(/doesn't deliver/) });
    expect(await tryOrder("pickup")).toHaveProperty("ok", true);
  });
});

describe("delivery areas", () => {
  it("charges the shop's fee for the address's area and refuses areas it doesn't serve", async () => {
    const { eq } = await import("drizzle-orm");
    const [v, me] = [await shop(), await person("customer")];
    const plan = { everywhereCents: null, fees: { Kingstown: 700, Bequia: 3000 }, minOrderCents: 1500, lateExtraCents: 0 };
    await db.db.update(db.vendorProfiles).set({ deliveryPlan: JSON.stringify(plan) }).where(eq(db.vendorProfiles.userId, v.id));
    const p = await product(v.id, 1000);
    const [town, villa] = [await address(me.id, "Kingstown"), await address(me.id, "Villa")];
    const order = async (qty: number, addressId: string, area: string) => {
      const lines = [{ productId: p, qty }];
      const { totalCents } = await ordersMod.quoteBasket(lines, "delivery", evening, area);
      return ordersMod.placeOrders(me, { lines, fulfilment: "delivery", addressId, expectedTotalCents: totalCents }, evening);
    };

    expect(await order(1, town, "Kingstown")).toMatchObject({ error: expect.stringMatching(/at least/) });
    expect(await order(2, villa, "Villa")).toMatchObject({ error: expect.stringMatching(/doesn't deliver to Villa/) });
    // The fee comes from the saved address, not from what the browser says the area is.
    expect(await order(2, villa, "Kingstown")).toMatchObject({ error: expect.stringMatching(/doesn't deliver to Villa/) });
    const res = await order(2, town, "Kingstown");
    expect(res).toHaveProperty("ok", true);
    const [saved] = await ordersMod.customerOrders(me.id);
    expect(saved.order).toMatchObject({ deliveryFeeCents: 700, totalCents: 2000 + 700 + 100 });
  });
});

describe("order alert", () => {
  it("lists only this shop's orders still waiting to be accepted", async () => {
    const [v, other, me] = [await shop(), await shop(), await person("customer")];
    const [p1, p2] = [await product(v.id, 1000), await product(other.id, 1000)];
    const now = new Date();
    const place = async (productId: string) => {
      const lines = [{ productId, qty: 1 }];
      const { totalCents } = await ordersMod.quoteBasket(lines, "pickup", now);
      const res = await ordersMod.placeOrders(me, { lines, fulfilment: "pickup", expectedTotalCents: totalCents }, now);
      if (!("ok" in res)) throw new Error(res.error);
      return res.orderIds[0];
    };
    const [a, b] = [await place(p1), await place(p1)];
    await place(p2);
    expect((await ordersMod.waitingOrderIds(v.id, now)).sort()).toEqual([a, b].sort());
    await ordersMod.vendorOrderStep(v, a, "accept", {}, now);
    expect(await ordersMod.waitingOrderIds(v.id, now)).toEqual([b]);
  });
});

describe("order again", () => {
  it("returns only items that can still be bought, and only for the shopper's own order", async () => {
    const [v, me, stranger] = [await shop(), await person("customer"), await person("customer")];
    const [keep, soldOut, removed] = [await product(v.id, 1000), await product(v.id, 500), await product(v.id, 700)];
    const now = new Date();
    const lines = [{ productId: keep, qty: 2 }, { productId: soldOut, qty: 1 }, { productId: removed, qty: 3 }];
    const { totalCents } = await ordersMod.quoteBasket(lines, "pickup", now);
    const res = await ordersMod.placeOrders(me, { lines, fulfilment: "pickup", expectedTotalCents: totalCents }, now);
    if (!("ok" in res)) throw new Error(res.error);
    const orderId = res.orderIds[0];
    await db.db.update(db.products).set({ inStock: false }).where(eq(db.products.id, soldOut));
    await db.db.update(db.products).set({ archived: true }).where(eq(db.products.id, removed));

    const again = await ordersMod.reorderLines(me.id, orderId);
    expect(again?.lines).toEqual([{ productId: keep, qty: 2 }]);
    expect(again?.missing).toHaveLength(2);
    expect(await ordersMod.reorderLines(stranger.id, orderId)).toBeNull();
  });
});

describe("data downloads", () => {
  it("leave out codes, passwords and street addresses of shoppers, and show shoppers by first name", async () => {
    const exportsMod = await import("../exports");
    const [v, me] = [await shop(), await person("customer")];
    const p = await product(v.id, 1250);
    const addr = await address(me.id);
    const lines = [{ productId: p, qty: 1 }];
    const now = new Date();
    const { totalCents } = await ordersMod.quoteBasket(lines, "delivery", now, "Kingstown");
    const res = await ordersMod.placeOrders(me, { lines, fulfilment: "delivery", addressId: addr, expectedTotalCents: totalCents }, now);
    if (!("ok" in res)) throw new Error(res.error);
    const [order] = await db.db.select().from(db.orders).where(eq(db.orders.id, res.orderIds[0])).all();

    const { csv, rows } = await exportsMod.buildDownload("orders");
    expect(rows).toBeGreaterThan(0);
    expect(csv).toContain("12.50");
    expect(csv).toContain(",Kesha,");
    expect(csv).not.toContain("Williams");
    expect(csv).not.toContain("12 Bay Street");
    expect(csv).not.toMatch(new RegExp(`,${order.handoffCode},`));

    const shops = await exportsMod.buildDownload("shops");
    expect(shops.csv).toContain("1 Private Road");
    expect(shops.csv).not.toMatch(/scrypt|\$[0-9a-f]{16}/);
    const all = (await Promise.all((["shops", "products", "orders", "ratings"] as const).map((k) => exportsMod.buildDownload(k)))).map((d) => d.csv).join("\n");
    const [hash] = await db.db.select({ h: db.users.passwordHash }).from(db.users).where(eq(db.users.id, me.id)).all();
    expect(all).not.toContain(hash.h);
  });
});

describe("product choices", () => {
  it("saves the chosen options and their price with the order, and Order again keeps them", async () => {
    const [v, me] = [await shop(), await person("customer")];
    const p = await product(v.id, 1500);
    const groups = [{ id: "gsize", name: "Size", pick: "one", required: true, max: 1, choices: [{ id: "small", name: "Small", priceCents: 0, inStock: true }, { id: "large", name: "Large", priceCents: 500, inStock: true }] }];
    await db.db.update(db.products).set({ options: JSON.stringify(groups) }).where(eq(db.products.id, p));
    const now = new Date();
    const missing = await ordersMod.quoteBasket([{ productId: p, qty: 1 }], "pickup", now);
    expect(missing.orders).toHaveLength(0);
    expect(missing.unavailable[0].reason).toBe("Choose size.");

    const lines = [{ productId: p, qty: 2, choices: ["large"] }];
    const { totalCents } = await ordersMod.quoteBasket(lines, "pickup", now);
    const res = await ordersMod.placeOrders(me, { lines, fulfilment: "pickup", expectedTotalCents: totalCents }, now);
    if (!("ok" in res)) throw new Error(res.error);
    const [item] = await db.db.select().from(db.orderItems).where(eq(db.orderItems.orderId, res.orderIds[0])).all();
    expect(item).toMatchObject({ qty: 2, priceCents: 2000, optionsLabel: "Large" });

    // A later menu change doesn't touch the saved order; Order again keeps the same choice while it still exists.
    expect((await ordersMod.reorderLines(me.id, res.orderIds[0]))?.lines).toEqual([{ productId: p, qty: 2, choices: ["large"] }]);
    await db.db.update(db.products).set({ options: JSON.stringify([{ ...groups[0], choices: [groups[0].choices[0], { ...groups[0].choices[1], inStock: false }] }]) }).where(eq(db.products.id, p));
    const again = await ordersMod.reorderLines(me.id, res.orderIds[0]);
    expect(again?.lines).toEqual([]);
    expect(again?.missing[0]).toMatch(/Large.*choices changed/);
    const [still] = await db.db.select().from(db.orderItems).where(eq(db.orderItems.orderId, res.orderIds[0])).all();
    expect(still.optionsLabel).toBe("Large");
  });
});
