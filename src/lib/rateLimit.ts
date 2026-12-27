import "server-only";
// Limits on repeated requests from one connection (or one account), so nobody can try passwords across many accounts,
// mass-create accounts or flood forms. Counts live in the database (Vercel runs many short-lived servers, so memory
// isn't shared). Connection addresses are hashed before storing and rows disappear after their window.
// If the database can't be reached, the request is allowed: a limit must never lock everyone out.
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { lt, sql } from "drizzle-orm";
import { db, rateLimits } from "@/db";

const MIN = 60_000;

/**
 * The limits. Mobile networks often put many customers behind one shared address, so the per-connection numbers are
 * generous: they stop machines, not a busy neighbourhood.
 */
export const LIMITS = {
  /** Sign-in attempts from one connection, across all accounts (each account also locks after 5 wrong passwords). */
  signin: { max: 40, windowMs: 15 * MIN },
  /** New shopper or shop accounts from one connection. */
  signup: { max: 20, windowMs: 60 * MIN },
  /** "Forgot password?" requests from one connection. */
  reset: { max: 20, windowMs: 60 * MIN },
  /** Checkout tries by one shopper account (a refused try, e.g. a changed price, counts too). */
  order: { max: 20, windowMs: 60 * MIN },
  /** Search-box suggestion requests from one connection. */
  suggest: { max: 120, windowMs: 1 * MIN },
  /** Phone notifications for chat messages: at most one per order and side every 2 minutes (src/lib/push.ts). */
  pushChat: { max: 1, windowMs: 2 * MIN },
  /** Turning notifications on from one account (stops a script filling the table). */
  pushSubscribe: { max: 20, windowMs: 60 * MIN },
  /** Error alert emails of one kind (src/lib/errorAlerts.ts). */
  alert: { max: 1, windowMs: 15 * MIN },
  /** Error alert emails of all kinds together, so a bad hour can't flood the inbox. */
  alertAll: { max: 8, windowMs: 60 * MIN },
} as const;
export type LimitName = keyof typeof LIMITS;

export const hashSubject = (subject: string) => createHash("sha256").update(`afta10-limit:${subject}`).digest("hex").slice(0, 32);

/** The visitor's connection address as Vercel reports it (first entry of x-forwarded-for). */
export async function clientAddress(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "unknown";
}

/** Plain words for how long to wait. */
export const waitMessage = (retryAfterMs: number) => {
  const minutes = Math.max(1, Math.ceil(retryAfterMs / MIN));
  return `Too many tries. Please wait ${minutes} minute${minutes === 1 ? "" : "s"} and try again.`;
};

/** Counts one request against a limit. `subject` is a connection address or account id (hashed before storing). */
export async function hit(name: LimitName, subject: string, now = new Date()): Promise<{ ok: true } | { ok: false; retryAfterMs: number; message: string }> {
  const { max, windowMs } = LIMITS[name];
  const key = `${name}:${hashSubject(subject)}`;
  const nowMs = now.getTime();
  try {
    // One statement, so two requests at the same moment can't both slip through: start a new window, or add one.
    const [row] = await db
      .insert(rateLimits)
      .values({ key, count: 1, windowStart: now, expiresAt: new Date(nowMs + windowMs) })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`CASE WHEN ${rateLimits.windowStart} + ${windowMs} <= ${nowMs} THEN 1 ELSE ${rateLimits.count} + 1 END`,
          windowStart: sql`CASE WHEN ${rateLimits.windowStart} + ${windowMs} <= ${nowMs} THEN ${nowMs} ELSE ${rateLimits.windowStart} END`,
          expiresAt: sql`CASE WHEN ${rateLimits.windowStart} + ${windowMs} <= ${nowMs} THEN ${nowMs + windowMs} ELSE ${rateLimits.expiresAt} END`,
        },
      })
      .returning();
    if (Math.random() < 0.02) await db.delete(rateLimits).where(lt(rateLimits.expiresAt, now));
    if (row && row.count > max) {
      const retryAfterMs = Math.max(0, row.windowStart.getTime() + windowMs - nowMs);
      return { ok: false, retryAfterMs, message: waitMessage(retryAfterMs) };
    }
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

/** Counts a request from the current visitor's connection. */
export async function hitFromConnection(name: LimitName) {
  return hit(name, await clientAddress());
}
