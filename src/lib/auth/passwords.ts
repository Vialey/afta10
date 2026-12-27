import "server-only";
// Changing a password (signed in) and choosing a new one after "Forgot password?" (by email code).
// Kept apart from cookies so it can be tested on its own; the server actions start a fresh session afterwards.
import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { auditLog, db, pushSubscriptions, sessions, users, type User } from "@/db";
import { passwordChangedEmail } from "@/lib/emails";
import { emailProvider, EmailSendError } from "@/lib/providers/email";
import { checkEmailCode, LOCK_MINUTES, MAX_FAILED, normaliseEmail, sendEmailCode } from "./accounts";
import { hashPassword, passwordProblem, verifyPassword } from "./password";

/** Shown whether or not an account uses the email, so the form can't be used to find out who has an account. */
export const RESET_SENT_NOTICE =
  "If an account uses this email, we've sent it a 6-digit code. It can take a minute to arrive; check your spam folder too.";
const BAD_RESET = "That code isn't right or has expired. Ask for a new one.";

type Roles = User["role"][];

async function activeAccount(email: string, roles: Roles) {
  const user = await db
    .select()
    .from(users)
    .where(and(eq(users.email, normaliseEmail(email)), inArray(users.role, roles)))
    .get();
  return user && user.status === "active" ? user : null;
}

/**
 * Step 1 of "Forgot password?": emails a code if an active account with one of these roles uses the address.
 * Always answers the same way. devCode is only set where codes are shown on screen (your computer, previews).
 */
export async function requestPasswordReset(email: string, roles: Roles): Promise<{ notice: string; devCode?: string }> {
  const user = await activeAccount(email, roles);
  if (user) {
    const sent = await sendEmailCode(user, "reset");
    // A wait or a failed send is not shown: it would reveal that the account exists. sendEmailCode logs failures.
    if ("code" in sent && sent.code) return { notice: RESET_SENT_NOTICE, devCode: sent.code };
  }
  return { notice: RESET_SENT_NOTICE };
}

/** Step 2: checks the code and sets the new password. */
export async function resetPassword(email: string, roles: Roles, code: string, password: string): Promise<{ ok: true; user: User } | { error: string }> {
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  const user = await activeAccount(email, roles);
  if (!user) return { error: BAD_RESET };
  const wrong = await checkEmailCode(user.id, code, "reset");
  if (wrong) return { error: wrong === "That code isn't right." ? BAD_RESET : wrong };
  await setNewPassword(user, password, "password_reset");
  return { ok: true, user };
}

/** Signed in: change the password after re-entering the current one. Wrong guesses count towards the sign-in lockout. */
export async function changePassword(user: User, current: string, password: string): Promise<{ ok: true } | { error: string; field?: "current" | "password" }> {
  if (user.lockedUntil && user.lockedUntil > new Date()) return { error: "Too many wrong passwords. Try again in 15 minutes, or sign out and use “Forgot password?”." };
  if (!(await verifyPassword(current, user.passwordHash))) {
    const failed = user.failedLogins + 1;
    await db
      .update(users)
      .set(failed >= MAX_FAILED ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } : { failedLogins: failed })
      .where(eq(users.id, user.id));
    return { error: "Your current password isn't right.", field: "current" };
  }
  const problem = passwordProblem(password);
  if (problem) return { error: problem, field: "password" };
  if (await verifyPassword(password, user.passwordHash)) return { error: "Choose a password that's different from your current one.", field: "password" };
  await setNewPassword(user, password, "password_changed");
  return { ok: true };
}

/** Saves the password, clears any lockout, signs the account out everywhere, logs it and emails a notice. */
async function setNewPassword(user: User, password: string, action: "password_changed" | "password_reset") {
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(password), passwordChangedAt: new Date(), mustChangePassword: false, failedLogins: 0, lockedUntil: null })
    .where(eq(users.id, user.id));
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, user.id));
  await db.delete(sessions).where(eq(sessions.userId, user.id));
  await db.insert(auditLog).values({ id: randomUUID(), actorId: user.id, action, targetId: user.id });
  try {
    await emailProvider().send({ to: user.email, ...passwordChangedEmail() });
  } catch (e) {
    console.error(`[email] Could not send a password-changed notice: ${e instanceof EmailSendError ? e.message : "unexpected error"}`);
  }
}
