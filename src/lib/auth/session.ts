import "server-only";
// Sign-in sessions: a random token in an httpOnly cookie; only its sha256 hash is stored.
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, pushSubscriptions, sessions, users, type User } from "@/db";

const COOKIE = "afta10_session";
const DAYS = 30;

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 86_400_000);
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    await db.delete(pushSubscriptions).where(eq(pushSubscriptions.sessionHash, hashToken(token)));
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }
  jar.delete(COOKIE);
}

/** Hash of the current sign-in session (ties a device's notifications to it), or null when signed out. */
export async function currentSessionHash(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? hashToken(token) : null;
}

/** Signs a user out everywhere (used when an account is blocked or removed). */
export async function endAllSessions(userId: string) {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

/** The signed-in user, or null. Blocked and removed accounts count as signed out. */
export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .get();
  if (!row || row.user.status !== "active") return null;
  return row.user;
}

/** Use at the top of every protected page and server action. */
export async function requireUser(roles: User["role"][], loginPath: string): Promise<User> {
  const user = await currentUser();
  if (!user || !roles.includes(user.role)) redirect(loginPath);
  return user;
}
