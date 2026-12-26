// Per-order chat against a throwaway database file.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { chatLocked } from "../orderFlow";

const dir = mkdtempSync(path.join(tmpdir(), "afta10-chat-"));
let db: typeof import("@/db");
let chat: typeof import("../chat");
let ordersMod: typeof import("../orders");
let accounts: typeof import("../auth/accounts");
const now = new Date("2030-12-25T02:00:00Z"); // future, so auto-cancel against the real clock never interferes
const later = (min: number) => new Date(now.getTime() + min * 60_000);

beforeAll(async () => {
  for (const k of ["VERCEL", "VERCEL_ENV", "EMAIL_PROVIDER", "RESEND_API_KEY", "TURSO_DATABASE_URL"]) vi.stubEnv(k, "");
  vi.stubEnv("DATABASE_URL", `file:${dir}/test.db`);
  vi.spyOn(console, "info").mockImplementation(() => {});
  db = await import("@/db");
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  await migrate(db.getDb(), { migrationsFolder: path.resolve(__dirname, "../../../drizzle") });
  chat = await import("../chat");
  ordersMod = await import("../orders");
  accounts = await import("../auth/accounts");
});
afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

let n = 0;
async function setup() {
  const mk = (role: "vendor" | "customer") => accounts.createUser({ email: `c${++n}@example.com`, password: "a-password-1", legalName: "Kesha Williams", dateOfBirth: null, role, verified: true });
  const [v, me, stranger, otherShop] = [await mk("vendor"), await mk("customer"), await mk("customer"), await mk("vendor")];
  await db.db.insert(db.vendorProfiles).values({ userId: v.id, businessName: "Night Bites", addressLine: "Private", area: "Kingstown", approval: "approved" });
  const pid = `p-${++n}`;
  await db.db.insert(db.products).values({ id: pid, vendorId: v.id, name: "Roti", category: "hot-food", priceCents: 1500 });
  const lines = [{ productId: pid, qty: 1 }];
  const { totalCents } = await ordersMod.quoteBasket(lines, "pickup", now);
  const res = await ordersMod.placeOrders(me, { lines, fulfilment: "pickup", expectedTotalCents: totalCents }, now);
  if (!("ok" in res)) throw new Error(res.error);
  return { v, me, stranger, otherShop, orderId: res.orderIds[0] };
}

describe("order chat", () => {
  it("lets only the order's shopper and shop talk, with names kept private", async () => {
    const { v, me, stranger, otherShop, orderId } = await setup();
    expect(await chat.sendChat(me, orderId, "Extra pepper please", later(1))).toEqual({ ok: true, hidden: false });
    expect(await chat.sendChat(stranger, orderId, "hi", later(1))).toHaveProperty("error");
    expect(await chat.sendChat(otherShop, orderId, "hi", later(1))).toHaveProperty("error");
    expect(await chat.readChat(stranger, orderId, later(1))).toBeNull();

    const shopView = (await chat.readChat(v, orderId, later(2)))!;
    expect(shopView.otherName).toBe("Kesha");
    expect(shopView.messages).toMatchObject([{ from: "them", body: "Extra pepper please" }]);
    const shopperView = (await chat.readChat(me, orderId, later(2)))!;
    expect(shopperView.otherName).toBe("Night Bites");
    expect(shopperView.messages[0].from).toBe("me");
  });

  it("hides contact details, keeps the original for staff only, and adds a note", async () => {
    const { v, me, orderId } = await setup();
    expect(await chat.sendChat(v, orderId, "WhatsApp me on 784 456 1234", later(1))).toEqual({ ok: true, hidden: true });
    const view = (await chat.readChat(me, orderId, later(2)))!;
    expect(view.messages.map((m) => m.from)).toEqual(["them", "afta10"]);
    expect(view.messages[0].body).not.toMatch(/456|WhatsApp/i);
    expect(JSON.stringify(view)).not.toContain("1234");
    const flagged = await chat.flaggedMessages();
    const mine = flagged.find((f) => f.message.orderId === orderId)!;
    expect(mine.message.original).toBe("WhatsApp me on 784 456 1234");
    expect(mine.message.reasons).toMatch(/phone number/);
    expect(mine.shopName).toBe("Night Bites");
  });

  it("counts unread messages until the other side opens the chat", async () => {
    const { v, me, orderId } = await setup();
    await chat.sendChat(me, orderId, "On my way", later(1));
    await chat.sendChat(me, orderId, "Blue car", later(2));
    expect((await chat.unreadCounts("vendor", [orderId])).get(orderId)).toBe(2);
    expect(await chat.vendorUnreadOrderIds(v.id, later(3))).toEqual([orderId]);
    expect((await chat.unreadCounts("customer", [orderId])).get(orderId)).toBeUndefined();
    await chat.readChat(v, orderId, later(3));
    expect((await chat.unreadCounts("vendor", [orderId])).get(orderId)).toBeUndefined();
    await chat.sendChat(v, orderId, "See you soon", later(4));
    expect((await chat.unreadCounts("customer", [orderId])).get(orderId)).toBe(1);
  });

  it("refuses empty, long and too-fast messages", async () => {
    const { me, orderId } = await setup();
    expect(await chat.sendChat(me, orderId, "   ", later(1))).toHaveProperty("error");
    expect(await chat.sendChat(me, orderId, "x".repeat(501), later(1))).toHaveProperty("error");
    for (let i = 0; i < 10; i++) expect(await chat.sendChat(me, orderId, `msg ${i}`, later(1))).toHaveProperty("ok", true);
    expect(await chat.sendChat(me, orderId, "one more", later(1))).toMatchObject({ error: expect.stringMatching(/very fast/) });
    expect(await chat.sendChat(me, orderId, "a minute later", later(2.1))).toHaveProperty("ok", true);
  });

  it("locks 24 hours after the order finishes", async () => {
    const { v, me, orderId } = await setup();
    await ordersMod.vendorOrderStep(v, orderId, "decline", { reason: "Item sold out" }, later(1));
    expect(await chat.sendChat(me, orderId, "Oh no", later(2))).toHaveProperty("ok", true);
    expect(await chat.sendChat(me, orderId, "Hello?", later(1 + 24 * 60))).toMatchObject({ error: expect.stringMatching(/closed/) });
    expect((await chat.readChat(me, orderId, later(1 + 24 * 60)))!.locked).toBe(true);
  });
});

describe("chat lock rule", () => {
  it("stays open while the order is in progress", () => {
    expect(chatLocked({ status: "accepted", completedAt: null, cancelledAt: null }, later(10_000))).toBe(false);
    expect(chatLocked({ status: "completed", completedAt: now, cancelledAt: null }, later(24 * 60 - 1))).toBe(false);
    expect(chatLocked({ status: "completed", completedAt: now, cancelledAt: null }, later(24 * 60))).toBe(true);
  });
});
