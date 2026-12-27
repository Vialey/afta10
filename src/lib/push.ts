import "server-only";
// Phone notifications (Web Push). Free: browsers deliver them through Google, Apple or Mozilla. The site signs them with
// two keys it makes for itself the first time they're needed and keeps in the database (`app_secrets`), so nobody copies
// a secret. VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY in Vercel settings override them if ever set. PUSH_NOTIFICATIONS=off
// switches the feature off.
// Email stays the reliable copy; a notification that fails (or takes over 5 seconds) is simply dropped, so it never holds up an order. Never log endpoints (they act as addresses).
import { randomUUID } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import webpush from "web-push";
import { appSecrets, db, pushSubscriptions, sessions, users } from "@/db";
import { pushMessage, type PushEvent } from "@/lib/pushMessages";
import { hit } from "@/lib/rateLimit";
import { SUPPORT_EMAIL } from "@/lib/site";

export const pushEnabled = () => process.env.PUSH_NOTIFICATIONS?.trim().toLowerCase() !== "off";

type Keys = { publicKey: string; privateKey: string };
let cached: Keys | null = null;

/** The signing keys: from settings, else from the database, else made now and saved (once, even if two servers race). */
async function pushKeys(): Promise<Keys> {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPublic && envPrivate) return { publicKey: envPublic, privateKey: envPrivate };
  if (cached) return cached;
  const read = async () => {
    const row = await db.select().from(appSecrets).where(eq(appSecrets.name, "push_keys")).get();
    return row ? (JSON.parse(row.value) as Keys) : null;
  };
  let keys = await read();
  if (!keys) {
    await db.insert(appSecrets).values({ name: "push_keys", value: JSON.stringify(webpush.generateVAPIDKeys()), createdAt: new Date() }).onConflictDoNothing();
    keys = await read();
  }
  if (!keys) throw new Error("no keys");
  cached = keys;
  return keys;
}

/** The public half (browsers need it to turn notifications on). Null if switched off or unavailable. */
export async function pushPublicKey(): Promise<string | null> {
  if (!pushEnabled()) return null;
  try {
    return (await pushKeys()).publicKey;
  } catch {
    return null;
  }
}

const MAX_DEVICES = 10;

export interface DeviceSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** Checks what the browser sent: an https endpoint and the two key strings. */
export function checkSubscription(raw: unknown): DeviceSubscription | null {
  const s = raw as Partial<DeviceSubscription> | null;
  if (!s || typeof s.endpoint !== "string" || !s.keys || typeof s.keys.p256dh !== "string" || typeof s.keys.auth !== "string") return null;
  if (s.endpoint.length > 1000 || s.keys.p256dh.length > 200 || s.keys.auth.length > 100) return null;
  try {
    if (new URL(s.endpoint).protocol !== "https:") return null;
  } catch {
    return null;
  }
  const b64 = /^[A-Za-z0-9_\-+/=]+$/;
  if (!b64.test(s.keys.p256dh) || !b64.test(s.keys.auth)) return null;
  return { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
}

/** Turns notifications on for this device and sign-in session. Keeps at most 10 devices per account. */
export async function saveDevice(userId: string, sessionHash: string, sub: DeviceSubscription, device: string) {
  await db
    .insert(pushSubscriptions)
    .values({ id: randomUUID(), userId, sessionHash, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, device, createdAt: new Date() })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId, sessionHash, p256dh: sub.keys.p256dh, auth: sub.keys.auth, device } });
  const mine = await db.select({ id: pushSubscriptions.id, at: pushSubscriptions.createdAt }).from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId)).all();
  const extra = mine.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(MAX_DEVICES);
  for (const e of extra) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, e.id));
}

export async function removeDevice(userId: string, endpoint: string) {
  await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)));
}

export async function removeAllDevices(userId: string) {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
}

export async function deviceCount(userId: string) {
  return (await db.select({ id: pushSubscriptions.id }).from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId)).all()).length;
}

/** Whether this endpoint is on for this user (so the button shows the right state). */
export async function isDeviceOn(userId: string, endpoint: string) {
  return !!(await db.select({ id: pushSubscriptions.id }).from(pushSubscriptions).where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint))).get());
}

type Sender = (sub: DeviceSubscription, payload: string) => Promise<unknown>;
let sender: Sender | null = null;
/** For tests: replace the real sender. */
export function setPushSender(s: Sender | null) {
  sender = s;
}
async function realSender(): Promise<Sender> {
  const { publicKey, privateKey } = await pushKeys();
  const vapidDetails = { subject: `mailto:${SUPPORT_EMAIL}`, publicKey, privateKey };
  return (sub, payload) => webpush.sendNotification(sub, payload, { TTL: 60 * 60, urgency: "high", vapidDetails, timeout: 5000 });
}

/** Sends one event to a user's devices with a live sign-in session. Never throws. Returns how many were sent. */
export async function pushToUser(userId: string, event: PushEvent): Promise<number> {
  if (!pushEnabled()) return 0;
  try {
    if (event.kind === "shop-message" || event.kind === "shopper-message") {
      const { ok } = await hit("pushChat", `${event.orderId}|${event.kind}`);
      if (!ok) return 0;
    }
    const devices = await db
      .select({ sub: pushSubscriptions })
      .from(pushSubscriptions)
      .innerJoin(sessions, eq(sessions.tokenHash, pushSubscriptions.sessionHash))
      .innerJoin(users, eq(users.id, pushSubscriptions.userId))
      .where(and(eq(pushSubscriptions.userId, userId), eq(sessions.userId, userId), gt(sessions.expiresAt, new Date()), eq(users.status, "active")))
      .all();
    if (!devices.length) return 0;
    const send = sender ?? (await realSender());
    const payload = JSON.stringify(pushMessage(event));
    let sent = 0;
    await Promise.all(
      devices.map(async ({ sub }) => {
        try {
          await send({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload);
          sent++;
        } catch (e) {
          const status = (e as { statusCode?: number }).statusCode;
          // 404/410: the phone uninstalled Afta 10 or turned notifications off; forget it.
          if (status === 404 || status === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id));
          else console.error(`[push] A notification could not be sent (status ${status ?? "unknown"}).`);
        }
      }),
    );
    return sent;
  } catch {
    console.error("[push] Notifications skipped: unexpected error.");
    return 0;
  }
}
