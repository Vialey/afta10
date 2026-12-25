import "server-only";
// Account creation, sign-in with lockout, and email verification codes.
import { createHash, randomInt, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, emailCodes, users, type User } from "@/db";
import { emailServiceConnected, showEmailCodesOnScreen } from "@/lib/env";
import { verificationEmail } from "@/lib/emails";
import { emailProvider, EmailSendError } from "@/lib/providers/email";
import { nextSend } from "./codeLimits";
import { hashPassword, verifyPassword } from "./password";

export const normaliseEmail = (e: string) => e.trim().toLowerCase();

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const CODE_MINUTES = 15;

export async function emailTaken(email: string) {
  return !!(await db.select({ id: users.id }).from(users).where(eq(users.email, normaliseEmail(email))).get());
}

export async function createUser(input: {
  email: string;
  password: string;
  legalName: string;
  dateOfBirth: string | null;
  role: User["role"];
  permissions?: User["permissions"];
  verified?: boolean;
}): Promise<User> {
  const row = {
    id: randomUUID(),
    email: normaliseEmail(input.email),
    passwordHash: await hashPassword(input.password),
    legalName: input.legalName.trim().replace(/\s+/g, " "),
    dateOfBirth: input.dateOfBirth,
    role: input.role,
    permissions: input.permissions ?? null,
    emailVerifiedAt: input.verified ? new Date() : null,
  };
  // The unique index on email is the final guard if two sign-ups race.
  return db.insert(users).values(row).returning().get();
}

export type SignInResult = { ok: true; user: User } | { ok: false; message: string };

export async function signIn(emailInput: string, password: string, roles: User["role"][]): Promise<SignInResult> {
  const fail = { ok: false as const, message: "That email and password don't match an account." };
  const user = await db.select().from(users).where(eq(users.email, normaliseEmail(emailInput))).get();
  if (!user || !roles.includes(user.role)) {
    await verifyPassword(password, "scrypt$16384$8$1$AAAA$AAAA"); // similar timing whether or not the email exists
    return fail;
  }
  if (user.lockedUntil && user.lockedUntil > new Date())
    return { ok: false, message: `Too many attempts. Try again after ${user.lockedUntil.toLocaleTimeString("en-US", { timeZone: "America/St_Vincent", hour: "numeric", minute: "2-digit" })}.` };
  if (!(await verifyPassword(password, user.passwordHash))) {
    const failed = user.failedLogins + 1;
    await db
      .update(users)
      .set(failed >= MAX_FAILED ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } : { failedLogins: failed })
      .where(eq(users.id, user.id));
    return fail;
  }
  if (user.status === "blocked") return { ok: false, message: "This account is blocked. Contact Afta 10 support." };
  if (user.status === "removed") return { ok: false, message: "This account has been closed." };
  await db.update(users).set({ failedLogins: 0, lockedUntil: null }).where(eq(users.id, user.id));
  return { ok: true, user };
}

const hashCode = (code: string) => createHash("sha256").update(code).digest("hex");

/**
 * Sends a 6-digit code. Returns { code } with the code itself only while it should be shown on screen (no real email
 * service yet, development, previews), otherwise { code: null }. Returns { error } when the person must wait or the
 * email could not be sent.
 */
export async function sendEmailCode(user: User): Promise<{ code: string | null } | { error: string }> {
  const now = new Date();
  const previous = await db.select().from(emailCodes).where(eq(emailCodes.userId, user.id)).get();
  // Limits only matter when real emails go out; on-screen codes cost nothing and reach nobody.
  let history = { sentAt: now, windowStartedAt: now, sendsInWindow: 1 } as { sentAt: Date | null; windowStartedAt: Date | null; sendsInWindow: number };
  if (emailServiceConnected()) {
    const decision = nextSend(previous ?? null, now);
    if ("wait" in decision) return { error: decision.wait };
    history = decision.history;
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.delete(emailCodes).where(eq(emailCodes.userId, user.id));
  await db.insert(emailCodes).values({
    id: randomUUID(),
    userId: user.id,
    codeHash: hashCode(code),
    expiresAt: new Date(now.getTime() + CODE_MINUTES * 60_000),
    ...history,
  });
  try {
    await emailProvider().send({ to: user.email, ...verificationEmail(code, CODE_MINUTES) });
  } catch (e) {
    // Log the reason only: never the address or the code.
    console.error(`[email] Could not send a code: ${e instanceof EmailSendError ? e.message : "unexpected error"}`);
    // A failed send still counts towards the hourly limit, but the person may try again straight away.
    await db.update(emailCodes).set({ sentAt: previous?.sentAt ?? null }).where(eq(emailCodes.userId, user.id));
    return { error: "We couldn't send the email just now. Please try again in a minute." };
  }
  return { code: showEmailCodesOnScreen() ? code : null };
}

export async function checkEmailCode(userId: string, code: string): Promise<string | null> {
  const row = await db.select().from(emailCodes).where(eq(emailCodes.userId, userId)).get();
  if (!row || row.expiresAt < new Date()) return "That code has expired. Send a new one.";
  if (row.attempts >= 5) return "Too many wrong codes. Send a new one.";
  if (row.codeHash !== hashCode(code.trim())) {
    await db.update(emailCodes).set({ attempts: row.attempts + 1 }).where(eq(emailCodes.id, row.id));
    return "That code isn't right.";
  }
  await db.update(users).set({ emailVerifiedAt: new Date() }).where(and(eq(users.id, userId)));
  await db.delete(emailCodes).where(eq(emailCodes.userId, userId));
  return null;
}
