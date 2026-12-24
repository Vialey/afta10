import "server-only";
// Account creation, sign-in with lockout, and email verification codes.
import { createHash, randomInt, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, emailCodes, users, type User } from "@/db";
import { showEmailCodesOnScreen } from "@/lib/env";
import { email as emailProvider } from "@/lib/providers/email";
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

/** Sends a 6-digit code. Returns it (so the page can show it) only while no real email service is connected, or in development and previews. */
export async function sendEmailCode(user: User): Promise<string | null> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.delete(emailCodes).where(eq(emailCodes.userId, user.id));
  await db.insert(emailCodes).values({
    id: randomUUID(),
    userId: user.id,
    codeHash: hashCode(code),
    expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000),
  });
  await emailProvider.send(user.email, "Your Afta 10 code", `Your Afta 10 verification code is ${code}. It expires in ${CODE_MINUTES} minutes.`);
  return showEmailCodesOnScreen() ? code : null;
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
