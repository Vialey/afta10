// Staff order desk: attention rules, who may cancel, and cancelling against a throwaway database.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { canManageOrders } from "../auth/permissions";
import { attentionReasons } from "../orderFlow";

const now = new Date("2030-12-25T14:00:00Z"); // 10 a.m. in St. Vincent
const ago = (min: number) => new Date(now.getTime() - min * 60_000);

describe("attention rules", () => {
  const base = { placedAt: now, acceptedAt: null, readyAt: null, handoffAttempts: 0 };
  it("flags orders waiting 10+ minutes, stuck 2+ hours, locked codes and flagged chats", () => {
    expect(attentionReasons({ ...base, status: "placed", placedAt: ago(9) }, now)).toEqual([]);
    expect(attentionReasons({ ...base, status: "placed", placedAt: ago(11) }, now)).toEqual(["Waiting 11 min for the shop"]);
    expect(attentionReasons({ ...base, status: "accepted", acceptedAt: ago(119) }, now)).toEqual([]);
    expect(attentionReasons({ ...base, status: "accepted", acceptedAt: ago(121) }, now)).toEqual(["Preparing for over 2 hours"]);
    expect(attentionReasons({ ...base, status: "ready", acceptedAt: ago(300), readyAt: ago(130) }, now)).toEqual(["Ready for over 2 hours"]);
    expect(attentionReasons({ ...base, status: "ready", readyAt: ago(5), handoffAttempts: 5 }, now)).toEqual(["Hand-off code locked"]);
    expect(attentionReasons({ ...base, status: "accepted", acceptedAt: ago(5) }, now, true)).toEqual(["Flagged chat message"]);
    expect(attentionReasons({ ...base, status: "completed" }, now, true)).toEqual([]);
  });
});

describe("who may cancel orders", () => {
  it("is the master, or staff with Manage operations", () => {
    const perms = (manageOperations: boolean) => ({ blockAccounts: true, removeAccounts: true, manageOperations });
    expect(canManageOrders({ id: "m", role: "master", status: "active" })).toBe(true);
    expect(canManageOrders({ id: "a", role: "admin", status: "active", permissions: perms(true) })).toBe(true);
    expect(canManageOrders({ id: "a", role: "admin", status: "active", permissions: perms(false) })).toBe(false);
    expect(canManageOrders({ id: "a", role: "admin", status: "blocked", permissions: perms(true) })).toBe(false);
    expect(canManageOrders({ id: "v", role: "vendor", status: "active" })).toBe(false);
  });
});

const dir = mkdtempSync(path.join(tmpdir(), "afta10-desk-"));
let db: typeof import("@/db");
let desk: typeof import("../staffOrders");
let ordersMod: typeof import("../orders");
let accounts: typeof import("../auth/accounts");
let chat: typeof import("../chat");
const sent: { to: string; subject: string }[] = [];

beforeAll(async () => {
  for (const k of ["VERCEL", "VERCEL_ENV", "EMAIL_PROVIDER", "RESEND_API_KEY", "TURSO_DATABASE_URL"]) vi.stubEnv(k, "");
  vi.stubEnv("DATABASE_URL", `file:${dir}/test.db`);
  vi.spyOn(console, "info").mockImplementation(() => {});
  db = await import("@/db");
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  await migrate(db.getDb(), { migrationsFolder: path.resolve(__dirname, "../../../drizzle") });
  const email = await import("../providers/email");
  vi.spyOn(email, "emailProvider").mockReturnValue({ name: "test", send: async (m: { to: string; subject: string }) => void sent.push(m) } as never);
  desk = await import("../staffOrders");
  ordersMod = await import("../orders");
  accounts = await import("../auth/accounts");
  chat = await import("../chat");
});
afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

let n = 0;
const mk = (role: "vendor" | "customer" | "admin" | "master", legalName = "Kesha Williams") =>
  accounts.createUser({ email: `d${++n}@example.com`, password: "a-password-1", legalName, dateOfBirth: null, role, verified: true });
async function order(at: Date) {
  const v = await mk("vendor");
  await db.db.insert(db.vendorProfiles).values({ userId: v.id, businessName: `Shop ${n}`, addressLine: "Private", area: "Kingstown", approval: "approved" });
  const pid = `p-${++n}`;
  await db.db.insert(db.products).values({ id: pid, vendorId: v.id, name: "Roti", category: "hot-food", priceCents: 1000 });
  const me = await mk("customer");
  const lines = [{ productId: pid, qty: 1 }];
  const { totalCents } = await ordersMod.quoteBasket(lines, "pickup", at);
  const res = await ordersMod.placeOrders(me, { lines, fulfilment: "pickup", expectedTotalCents: totalCents }, at);
  if (!("ok" in res)) throw new Error(res.error);
  return { v, me, id: res.orderIds[0] };
}

describe("staff order desk", () => {
  it("lists orders, finds them by number, and never shows the hand-off code", async () => {
    const a = await order(ago(11));
    const b = await order(ago(2));
    const att = await desk.deskOrders("attention", "", now);
    expect(att.orders.map((o) => o.id)).toContain(a.id);
    expect(att.orders.map((o) => o.id)).not.toContain(b.id);
    expect((await desk.deskOrders("all", `#${b.id.slice(0, 6).toUpperCase()}`, now)).orders.map((o) => o.id)).toEqual([b.id]);
    expect((await desk.deskOrders("all", "roti'; drop", now)).orders).toEqual([]);
    await chat.sendChat(b.me, b.id, "call me on 784 456 1234", now);
    const detail = (await desk.deskOrder(b.id, now))!;
    expect(detail.attention).toEqual(["Flagged chat message"]);
    expect(detail.messages[0]).toMatchObject({ from: "customer", flagged: true });
    expect(JSON.stringify(detail)).not.toContain(`"handoffCode"`);
    expect(detail.shopperName).toBe("Kesha Williams");
  });

  it("lets permitted staff cancel with a reason, logs it, and emails both sides", async () => {
    const { v, me, id } = await order(ago(3));
    const viewer = await mk("admin");
    const master = await mk("master");
    expect(await desk.staffCancelOrder(viewer, id, "Safety concern", "", now)).toHaveProperty("error");
    expect(await desk.staffCancelOrder(master, id, "Made up", "", now)).toHaveProperty("error");
    expect(await desk.staffCancelOrder(master, id, "Other", " ", now)).toMatchObject({ error: expect.stringMatching(/Type the reason/) });
    sent.length = 0;
    expect(await desk.staffCancelOrder(master, id, "Other", "Shop lost power", now)).toHaveProperty("ok", true);
    const o = (await desk.deskOrder(id, now))!.order;
    expect(o).toMatchObject({ status: "cancelled", cancelledBy: "staff", cancelReason: "Shop lost power" });
    const log = await db.db.select().from(db.auditLog).all();
    expect(log.at(-1)).toMatchObject({ actorId: master.id, action: "order_cancelled", targetId: v.id, details: `Order #${id.slice(0, 6).toUpperCase()}: Shop lost power` });
    const emails = await db.db.select({ id: db.users.id, email: db.users.email }).from(db.users).all();
    const addr = (uid: string) => emails.find((e) => e.id === uid)!.email;
    expect(sent.map((m) => m.to).sort()).toEqual([addr(me.id), addr(v.id)].sort());
    expect(await desk.staffCancelOrder(master, id, "Safety concern", "", now)).toMatchObject({ error: expect.stringMatching(/already finished/) });
  });

  it("counts today's orders in St. Vincent time", async () => {
    expect(desk.startOfSvgDay(now).toISOString()).toBe("2030-12-25T04:00:00.000Z");
    expect(desk.startOfSvgDay(new Date("2030-12-25T03:00:00Z")).toISOString()).toBe("2030-12-24T04:00:00.000Z");
    const t = await desk.deskToday(now);
    expect(t.placed).toBeGreaterThanOrEqual(3);
    expect(t.cancelled).toBeGreaterThanOrEqual(1);
  });
});
