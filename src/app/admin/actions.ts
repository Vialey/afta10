"use server";

// Staff actions. Every one re-checks, on the server, who is signing in and what they may do
// (see src/lib/auth/permissions.ts), and writes an entry to the activity log.
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/forms";
import { hitFromConnection } from "@/lib/rateLimit";
import { auditLog, db, users, vendorProfiles, type AdminPermissions } from "@/db";
import { createUser, emailTaken, signIn } from "@/lib/auth/accounts";
import { passwordProblem } from "@/lib/auth/password";
import { changePassword, requestPasswordReset, resetPassword } from "@/lib/auth/passwords";
import { canManageStaff, whyNot, type StaffAction } from "@/lib/auth/permissions";
import { endAllSessions, endSession, requireUser, startSession } from "@/lib/auth/session";
import { EMAIL_RE } from "@/lib/validation";

const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const ACTIONS: StaffAction[] = ["block", "unblock", "remove", "restore", "approveVendor", "rejectVendor"];

const STAFF_ROLES: ("master" | "admin")[] = ["master", "admin"];

/** The signed-in master or staff member. Staff still on a temporary password are sent to choose their own first. */
async function staff() {
  const me = await requireUser(STAFF_ROLES, "/admin/login");
  if (me.mustChangePassword) redirect("/admin/password");
  return me;
}

async function log(actorId: string, action: string, targetId: string | null, details?: string) {
  await db.insert(auditLog).values({ id: randomUUID(), actorId, action, targetId, details });
}

export async function loginStaff(_: FormState, f: FormData): Promise<FormState> {
  const limit = await hitFromConnection("signin");
  if (!limit.ok) return { error: limit.message, values: { email: str(f, "email") } };
  const result = await signIn(str(f, "email"), str(f, "password"), ["master", "admin"]);
  if (!result.ok) return { error: result.message };
  await startSession(result.user.id);
  await log(result.user.id, "signed_in", result.user.id);
  redirect(result.user.mustChangePassword ? "/admin/password" : "/admin");
}

export async function requestStaffReset(_: FormState, f: FormData): Promise<FormState> {
  const limit = await hitFromConnection("reset");
  if (!limit.ok) return { error: limit.message, values: { email: str(f, "email") } };
  const email = str(f, "email").trim();
  if (!email) return { error: "Enter your email address." };
  const { notice, devCode } = await requestPasswordReset(email, STAFF_ROLES);
  return { notice, devCode, values: { email } };
}

export async function resetStaffPassword(_: FormState, f: FormData): Promise<FormState> {
  // Wrong codes count like wrong passwords, so codes can't be guessed across many accounts.
  const limit = await hitFromConnection("signin");
  if (!limit.ok) return { error: limit.message, values: { email: str(f, "email") } };
  const email = str(f, "email");
  if (str(f, "password") !== str(f, "confirm")) return { fieldErrors: { confirm: "The passwords don't match." }, values: { email } };
  const result = await resetPassword(email, STAFF_ROLES, str(f, "code"), str(f, "password"));
  if ("error" in result) return { error: result.error, values: { email } };
  redirect("/admin/login?reset=1");
}

/** Change password, also used for the required change of a temporary password at first sign-in. */
export async function changeStaffPassword(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireUser(STAFF_ROLES, "/admin/login");
  if (str(f, "password") !== str(f, "confirm")) return { fieldErrors: { confirm: "The passwords don't match." } };
  const result = await changePassword(me, str(f, "current"), str(f, "password"));
  if ("error" in result) return result.field ? { fieldErrors: { [result.field]: result.error } } : { error: result.error };
  await startSession(me.id); // every session was ended, including this one: keep this device signed in
  if (me.mustChangePassword) redirect("/admin");
  return { notice: "Password changed. Any other device signed in to your account has been signed out." };
}

export async function logoutStaff() {
  await endSession();
  redirect("/admin/login");
}

/** Block, unblock, remove, restore, approve or reject an account. */
export async function accountAction(f: FormData) {
  const actor = await staff();
  const action = str(f, "action") as StaffAction;
  // Only ever return to a staff page (never another website, e.g. "//example.com").
  const backIn = str(f, "back");
  const back = /^\/admin(?:[/?]|$)/.test(backIn) ? backIn : "/admin";
  const reason = str(f, "reason").trim().slice(0, 200) || null;
  const target = await db.select().from(users).where(eq(users.id, str(f, "targetId"))).get();
  const fail = (msg: string) => redirect(`${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);
  if (!ACTIONS.includes(action) || !target) fail("That account wasn't found.");
  const problem = whyNot(actor, action, target!);
  if (problem) fail(problem);

  switch (action) {
    case "block":
      await db.update(users).set({ status: "blocked", statusReason: reason }).where(eq(users.id, target!.id));
      await endAllSessions(target!.id);
      break;
    case "remove":
      await db.update(users).set({ status: "removed", statusReason: reason }).where(eq(users.id, target!.id));
      await endAllSessions(target!.id);
      break;
    case "unblock":
    case "restore":
      await db.update(users).set({ status: "active", statusReason: null, failedLogins: 0, lockedUntil: null }).where(eq(users.id, target!.id));
      break;
    case "approveVendor":
    case "rejectVendor":
      await db
        .update(vendorProfiles)
        .set({ approval: action === "approveVendor" ? "approved" : "rejected" })
        .where(eq(vendorProfiles.userId, target!.id));
      break;
  }
  await log(actor.id, action, target!.id, reason ?? undefined);
  revalidatePath("/admin", "layout");
  redirect(`${back}${back.includes("?") ? "&" : "?"}done=${encodeURIComponent(`${action} · ${target!.email}`)}`);
}

const readPermissions = (f: FormData): AdminPermissions => ({
  blockAccounts: f.get("blockAccounts") === "on",
  removeAccounts: f.get("removeAccounts") === "on",
  manageOperations: f.get("manageOperations") === "on",
});

/** Master only: create a staff (admin) account. */
export async function createAdmin(_: FormState, f: FormData): Promise<FormState> {
  const actor = await staff();
  if (!canManageStaff(actor)) return { error: "Only the master account can add staff." };
  const email = str(f, "email");
  const name = str(f, "legalName").trim();
  const password = str(f, "password");
  const fieldErrors: Record<string, string | undefined> = {};
  if (!EMAIL_RE.test(email.trim())) fieldErrors.email = "Enter a valid email address.";
  else if (await emailTaken(email)) fieldErrors.email = "An account already uses this email.";
  if (name.split(/\s+/).length < 2) fieldErrors.legalName = "Enter their full name as on their ID.";
  const pw = passwordProblem(password);
  if (pw) fieldErrors.password = pw;
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: "Please fix the highlighted fields." };
  const permissions = readPermissions(f);
  const admin = await createUser({ email, password, legalName: name, dateOfBirth: null, role: "admin", permissions, verified: true, temporaryPassword: true });
  await log(actor.id, "admin_created", admin.id, JSON.stringify(permissions));
  revalidatePath("/admin/staff");
  return { notice: `Staff account created for ${admin.email}. Give them the temporary password in person. They'll be asked to choose their own password when they first sign in.` };
}

/** Master only: change what a staff account may do. */
export async function updatePermissions(f: FormData) {
  const actor = await staff();
  if (!canManageStaff(actor)) redirect("/admin/staff?error=" + encodeURIComponent("Only the master account can change permissions."));
  const target = await db.select().from(users).where(eq(users.id, str(f, "targetId"))).get();
  if (!target || target.role !== "admin") redirect("/admin/staff?error=" + encodeURIComponent("That staff account wasn't found."));
  const permissions = readPermissions(f);
  await db.update(users).set({ permissions }).where(eq(users.id, target!.id));
  await log(actor.id, "permissions_changed", target!.id, JSON.stringify(permissions));
  revalidatePath("/admin/staff");
  redirect("/admin/staff?done=" + encodeURIComponent(`Permissions saved for ${target!.email}`));
}
