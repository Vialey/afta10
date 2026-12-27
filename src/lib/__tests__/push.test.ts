// Phone notifications: wording, who gets what, devices tied to sign-in sessions. Real sending is replaced by a stub.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { deviceLabel, pushMessage } from "../pushMessages";

describe("notification wording", () => {
  const id = "abcdef12-3456-7890-abcd-ef1234567890";
  it("only the order number and what happened", () => {
    expect(pushMessage({ kind: "shop-new-order", orderId: id })).toEqual({
      title: "New order #ABCDEF",
      body: "Tap to accept it within 15 minutes.",
      url: "/vendor-account/orders",
      tag: "order-ABCDEF",
    });
    expect(pushMessage({ kind: "shopper-update", orderId: id, status: "ready" })).toMatchObject({ title: "Order #ABCDEF is ready", url: `/orders/${id}` });
    expect(pushMessage({ kind: "shopper-message", orderId: id })).toMatchObject({ tag: "chat-ABCDEF", url: `/orders/${id}` });
  });
  it("device labels say nothing identifying", () => {
    expect(deviceLabel("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit Chrome/120 Mobile Safari")).toBe("Android phone");
    expect(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe("iPhone");
    expect(deviceLabel("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("Windows computer");
  });
});

const dir = mkdtempSync(path.join(tmpdir(), "afta10-push-"));
let db: typeof import("@/db");
let ordersMod: typeof import("../orders");
let accounts: typeof import("../auth/accounts");
let push: typeof import("../push");
let chat: typeof import("../chat");
const sent: { endpoint: string; payload: { title: string; body: string; url: string } }[] = [];
const evening = new Date("2030-12-25T02:00:00Z");
const later = (min: number) => new Date(evening.getTime() + min * 60_000);

beforeAll(async () => {
  for (const k of ["VERCEL", "VERCEL_ENV", "EMAIL_PROVIDER", "RESEND_API_KEY", "TURSO_DATABASE_URL", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "PUSH_NOTIFICATIONS"]) vi.stubEnv(k, "");
  vi.stubEnv("DATABASE_URL", `file:${dir}/test.db`);
  db = await import("@/db");
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  await migrate(db.getDb(), { migrationsFolder: path.resolve(__dirname, "../../../drizzle") });
  ordersMod = await import("../orders");
  accounts = await import("../auth/accounts");
  push = await import("../push");
  chat = await import("../chat");
  push.setPushSender(async (sub, payload) => {
    if (sub.endpoint.includes("gone")) throw Object.assign(new Error("gone"), { statusCode: 410 });
    sent.push({ endpoint: sub.endpoint, payload: JSON.parse(payload) });
  });
});
afterAll(() => {
  push.setPushSender(null);
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});
beforeEach(() => {
  sent.length = 0;
});

let n = 0;
async function person(role: "vendor" | "customer") {
  const u = await accounts.createUser({ email: `p${++n}@example.com`, password: "a-password-1", legalName: "Kesha Williams", dateOfBirth: null, role, verified: true });
  const sessionHash = `s-${n}`;
  await db.db.insert(db.sessions).values({ tokenHash: sessionHash, userId: u.id, expiresAt: new Date(Date.now() + 86_400_000) });
  return { u, sessionHash };
}
const device = (name: string) => ({ endpoint: `https://push.example.com/${name}-${++n}`, keys: { p256dh: "BPk3y", auth: "authkey" } });
async function shopWithPhone() {
  const v = await person("vendor");
  await db.db.insert(db.vendorProfiles).values({ userId: v.u.id, businessName: `Shop ${n}`, addressLine: "1 Private Road", area: "Kingstown", approval: "approved" });
  const pid = `prod-${++n}`;
  await db.db.insert(db.products).values({ id: pid, vendorId: v.u.id, name: "Roti", category: "hot-food", priceCents: 1000 });
  const phone = device("shop");
  await push.saveDevice(v.u.id, v.sessionHash, phone, "Android phone");
  return { ...v, pid, phone };
}
async function order(shop: Awaited<ReturnType<typeof shopWithPhone>>) {
  const me = await person("customer");
  const phone = device("shopper");
  await push.saveDevice(me.u.id, me.sessionHash, phone, "iPhone");
  const lines = [{ productId: shop.pid, qty: 1 }];
  const { totalCents } = await ordersMod.quoteBasket(lines, "pickup", evening);
  const res = await ordersMod.placeOrders(me.u, { lines, fulfilment: "pickup", addressId: null, expectedTotalCents: totalCents }, evening);
  if (!("ok" in res)) throw new Error(res.error);
  return { me, phone, orderId: res.orderIds[0] };
}

describe("who gets notified", () => {
  it("new order to the shop, then accepted and ready to the shopper; nothing private in any of them", async () => {
    const shop = await shopWithPhone();
    const { me, phone, orderId } = await order(shop);
    expect(sent.map((s) => [s.endpoint, s.payload.title])).toEqual([[shop.phone.endpoint, `New order #${orderId.slice(0, 6).toUpperCase()}`]]);
    sent.length = 0;
    await ordersMod.vendorOrderStep(shop.u, orderId, "accept", {}, later(1));
    await ordersMod.vendorOrderStep(shop.u, orderId, "ready", {}, later(2));
    expect(sent.map((s) => [s.endpoint, s.payload.title.replace(/#\w+/, "#X")])).toEqual([
      [phone.endpoint, "Order #X accepted"],
      [phone.endpoint, "Order #X is ready"],
    ]);
    const all = JSON.stringify(sent);
    for (const secret of ["Kesha", "Williams", "Roti", "Private Road", me.u.email]) expect(all).not.toContain(secret);
  });

  it("chat messages notify the other side, at most once per order every 2 minutes, without the text", async () => {
    const shop = await shopWithPhone();
    const { phone, orderId } = await order(shop);
    sent.length = 0;
    await chat.sendChat(shop.u, orderId, "Your roti is almost done", later(1));
    await chat.sendChat(shop.u, orderId, "Two more minutes", later(1));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ endpoint: phone.endpoint, payload: { title: "New message from the shop" } });
    expect(JSON.stringify(sent)).not.toContain("roti");
  });

  it("shopper cancelling tells the shop", async () => {
    const shop = await shopWithPhone();
    const { me, orderId } = await order(shop);
    sent.length = 0;
    await ordersMod.shopperCancel(me.u, orderId, later(1));
    expect(sent).toEqual([expect.objectContaining({ endpoint: shop.phone.endpoint, payload: expect.objectContaining({ title: expect.stringMatching(/was cancelled/) }) })]);
  });
});

describe("devices", () => {
  it("signing out of that session stops notifications to that device only", async () => {
    const shop = await shopWithPhone();
    const tablet = device("tablet");
    const other = `s-other-${n}`;
    await db.db.insert(db.sessions).values({ tokenHash: other, userId: shop.u.id, expiresAt: new Date(Date.now() + 86_400_000) });
    await push.saveDevice(shop.u.id, other, tablet, "Android tablet");
    const { eq } = await import("drizzle-orm");
    await db.db.delete(db.sessions).where(eq(db.sessions.tokenHash, shop.sessionHash)); // the phone signed out
    expect(await push.pushToUser(shop.u.id, { kind: "shop-new-order", orderId: "abcdef-1" })).toBe(1);
    expect(sent.map((s) => s.endpoint)).toEqual([tablet.endpoint]);
  });

  it("forgets devices that uninstalled, and turning off works per device or for all", async () => {
    const shop = await shopWithPhone();
    await push.saveDevice(shop.u.id, shop.sessionHash, device("gone"), "Old phone");
    expect(await push.deviceCount(shop.u.id)).toBe(2);
    await push.pushToUser(shop.u.id, { kind: "shop-new-order", orderId: "abcdef-2" });
    expect(await push.deviceCount(shop.u.id)).toBe(1);
    await push.removeDevice(shop.u.id, shop.phone.endpoint);
    expect(await push.pushToUser(shop.u.id, { kind: "shop-new-order", orderId: "abcdef-3" })).toBe(0);
    await push.saveDevice(shop.u.id, shop.sessionHash, device("a"), "A");
    await push.saveDevice(shop.u.id, shop.sessionHash, device("b"), "B");
    await push.removeAllDevices(shop.u.id);
    expect(await push.deviceCount(shop.u.id)).toBe(0);
  });

  it("checks what the browser sends", () => {
    expect(push.checkSubscription({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "BAbc_-", auth: "xyz" } })).not.toBeNull();
    expect(push.checkSubscription({ endpoint: "http://insecure.example/x", keys: { p256dh: "a", auth: "b" } })).toBeNull();
    expect(push.checkSubscription({ endpoint: "https://x.example", keys: { p256dh: "<script>", auth: "b" } })).toBeNull();
    expect(push.checkSubscription(null)).toBeNull();
  });
});

describe("signing keys", () => {
  it("are made once, kept in the database, and only the public half is handed out", async () => {
    const a = await push.pushPublicKey();
    expect(a).toMatch(/^[A-Za-z0-9_-]{80,}$/);
    expect(await push.pushPublicKey()).toBe(a);
    const rows = await db.db.select().from(db.appSecrets).all();
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe("push_keys");
    vi.stubEnv("PUSH_NOTIFICATIONS", "off");
    expect(await push.pushPublicKey()).toBeNull();
    expect(await push.pushToUser("anyone", { kind: "shop-new-order", orderId: "abcdef" })).toBe(0);
    vi.stubEnv("PUSH_NOTIFICATIONS", "");
  });
});
