// Shop ratings: rules, and real orders against a throwaway database file.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { checkRating, ratingLabel, summarise, whyCantRate } from "../ratingRules";

describe("rating rules", () => {
  const done = new Date("2030-01-01T03:00:00Z");
  it("only completed orders, for 14 days", () => {
    expect(whyCantRate({ status: "accepted", completedAt: null }, done)).toMatch(/once it's completed/);
    expect(whyCantRate({ status: "cancelled", completedAt: null }, done)).not.toBeNull();
    expect(whyCantRate({ status: "completed", completedAt: done }, new Date(done.getTime() + 13 * 86_400_000))).toBeNull();
    expect(whyCantRate({ status: "completed", completedAt: done }, new Date(done.getTime() + 15 * 86_400_000))).toMatch(/14 days/);
  });
  it("whole stars 1–5, notes up to 300 characters", () => {
    expect(checkRating("5", "  Lovely roti  ")).toEqual({ stars: 5, note: "Lovely roti" });
    expect(checkRating("3", "")).toEqual({ stars: 3, note: null });
    for (const bad of ["0", "6", "4.5", "", "x"]) expect(checkRating(bad, "")).toHaveProperty("error");
    expect(checkRating("4", "x".repeat(301))).toHaveProperty("error");
  });
  it("shows the average only from 3 ratings", () => {
    expect(ratingLabel(summarise([5, 4]))).toBe("New shop");
    const s = summarise([5, 4, 4]);
    expect(s).toMatchObject({ count: 3, average: 4.3, show: true, byStars: [0, 0, 0, 2, 1] });
    expect(ratingLabel(s)).toBe("★ 4.3 (3 ratings)");
    expect(ratingLabel(undefined)).toBe("New shop");
  });
});

const dir = mkdtempSync(path.join(tmpdir(), "afta10-ratings-"));
let db: typeof import("@/db");
let ordersMod: typeof import("../orders");
let accounts: typeof import("../auth/accounts");
let ratingsMod: typeof import("../ratings");
const evening = new Date("2030-12-25T02:00:00Z");
const later = (min: number) => new Date(evening.getTime() + min * 60_000);

beforeAll(async () => {
  for (const k of ["VERCEL", "VERCEL_ENV", "EMAIL_PROVIDER", "RESEND_API_KEY", "TURSO_DATABASE_URL"]) vi.stubEnv(k, "");
  vi.stubEnv("DATABASE_URL", `file:${dir}/test.db`);
  db = await import("@/db");
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  await migrate(db.getDb(), { migrationsFolder: path.resolve(__dirname, "../../../drizzle") });
  ordersMod = await import("../orders");
  accounts = await import("../auth/accounts");
  ratingsMod = await import("../ratings");
});
afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

let n = 0;
const person = (role: "vendor" | "customer" | "admin", extra: object = {}) =>
  accounts.createUser({ email: `r${++n}@example.com`, password: "a-password-1", legalName: "Kesha Williams", dateOfBirth: null, role, verified: true, ...extra });
async function shop() {
  const v = await person("vendor");
  await db.db.insert(db.vendorProfiles).values({ userId: v.id, businessName: `Shop ${n}`, addressLine: "1 Private Road", area: "Kingstown", approval: "approved" });
  const pid = `prod-${++n}`;
  await db.db.insert(db.products).values({ id: pid, vendorId: v.id, name: "Roti", category: "hot-food", priceCents: 1000 });
  return { v, pid };
}
async function completedOrder(s: Awaited<ReturnType<typeof shop>>, complete = true) {
  const me = await person("customer");
  const lines = [{ productId: s.pid, qty: 1 }];
  const { totalCents } = await ordersMod.quoteBasket(lines, "pickup", evening);
  const res = await ordersMod.placeOrders(me, { lines, fulfilment: "pickup", addressId: null, expectedTotalCents: totalCents }, evening);
  if (!("ok" in res)) throw new Error(res.error);
  const order = (await ordersMod.customerOrder(me.id, res.orderIds[0]))!.order;
  await ordersMod.vendorOrderStep(s.v, order.id, "accept", {}, later(1));
  if (complete) await ordersMod.vendorOrderStep(s.v, order.id, "complete", { code: order.handoffCode! }, later(5));
  return { me, order };
}

describe("rating real orders", () => {
  it("only the order's own shopper rates, only once completed; re-rating replaces it", async () => {
    const s = await shop();
    const open = await completedOrder(s, false);
    expect(await ratingsMod.rateOrder(open.me, open.order.id, "5", "", later(10))).toMatchObject({ error: expect.stringMatching(/completed/) });

    const { me, order } = await completedOrder(s);
    const stranger = await person("customer");
    expect(await ratingsMod.rateOrder(stranger, order.id, "1", "", later(10))).toMatchObject({ error: "That order wasn't found." });
    expect(await ratingsMod.rateOrder(s.v, order.id, "5", "", later(10))).toMatchObject({ error: "That order wasn't found." });

    expect(await ratingsMod.rateOrder(me, order.id, "2", "Cold. Call me on 784 555 1234", later(10))).toMatchObject({ ok: true, notice: expect.stringMatching(/hidden/) });
    expect(await ratingsMod.rateOrder(me, order.id, "4", "Better than I said", later(20))).toHaveProperty("ok", true);
    expect(await ratingsMod.myRating(me.id, order.id)).toEqual({ stars: 4, note: "Better than I said" });
    expect(await ratingsMod.rateOrder(me, order.id, "1", "", new Date(evening.getTime() + 15 * 86_400_000))).toHaveProperty("error");
  });

  it("hides the phone number from the shop, keeps the original for staff", async () => {
    const s = await shop();
    const { me, order } = await completedOrder(s);
    await ratingsMod.rateOrder(me, order.id, "3", "WhatsApp me 784 555 1234", later(10));
    const mine = await ratingsMod.vendorRatings(s.v.id);
    expect(mine.list[0]).toMatchObject({ stars: 3, shopperFirstName: "Kesha" });
    expect(JSON.stringify(mine)).not.toContain("555");
    expect(JSON.stringify(mine)).not.toContain("Williams");
    const staff = (await ratingsMod.staffRatings()).find((r) => r.orderId === order.id)!;
    expect(staff).toMatchObject({ flagged: true, noteOriginal: "WhatsApp me 784 555 1234" });
  });

  it("public summary counts from 3 ratings; hidden ratings count nowhere; hiding needs permission and a reason", async () => {
    const s = await shop();
    const orders = [await completedOrder(s), await completedOrder(s), await completedOrder(s)];
    expect((await ratingsMod.shopSummaries([s.v.id])).get(s.v.id)).toMatchObject({ count: 0, show: false });
    for (const [i, o] of orders.entries()) await ratingsMod.rateOrder(o.me, o.order.id, [5, 5, 1][i], "", later(10));
    expect((await ratingsMod.shopSummaries([s.v.id])).get(s.v.id)).toMatchObject({ count: 3, average: 3.7, show: true });

    const plain = await person("admin", { permissions: { blockAccounts: false, removeAccounts: false, manageOperations: false } });
    const ops = await person("admin", { permissions: { blockAccounts: false, removeAccounts: false, manageOperations: true } });
    const low = (await ratingsMod.staffRatings()).find((r) => r.orderId === orders[2].order.id)!;
    expect(await ratingsMod.setRatingHidden(plain, low.id, true, "Unfair")).toHaveProperty("error");
    expect(await ratingsMod.setRatingHidden(ops, low.id, true, "")).toMatchObject({ error: expect.stringMatching(/reason/) });
    expect(await ratingsMod.setRatingHidden(ops, low.id, true, "Not about this shop")).toHaveProperty("ok", true);
    expect((await ratingsMod.shopSummaries([s.v.id])).get(s.v.id)).toMatchObject({ count: 2, average: 5, show: false });
    expect((await ratingsMod.vendorRatings(s.v.id)).list).toHaveLength(2);
    const { eq } = await import("drizzle-orm");
    const log = await db.db.select().from(db.auditLog).where(eq(db.auditLog.action, "rating_hidden")).all();
    expect(log[0]).toMatchObject({ actorId: ops.id, targetId: s.v.id, details: expect.stringMatching(/1 star: Not about this shop/) });
    expect(await ratingsMod.setRatingHidden(ops, low.id, false, "")).toHaveProperty("ok", true);
    expect((await ratingsMod.shopSummaries([s.v.id])).get(s.v.id)).toMatchObject({ count: 3 });
  });
});
