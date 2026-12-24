"use server";

// Staff actions. Every one re-checks, on the server, who is signing in and what they may do
// (see src/lib/auth/permissions.ts), and writes an entry to the activity log.
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/forms";
import { auditLog, db, users, vendorProfiles, type AdminPermissions } from "@/db";
import { createUser, emailTaken, signIn } from "@/lib/auth/accounts";
import { passwordProblem } from "@/lib/auth/password";
import { canManageStaff, whyNot, type StaffAction } from "@/lib/auth/permissions";
import { endAllSessions, endSession, requireUser, startSession } from "@/lib/auth/session";
import { EMAIL_RE } from "@/lib/validation";

const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const ACTIONS: StaffAction[] = ["block", "unblock", "remove", "restore", "approveVendor", "rejectVendor"];

const staff = () => requireUser(["master", "admin"], "/admin/login");

async function log(actorId: string, action: string, targetId: string | null, details?: string) {
  await db.insert(auditLog).values({ id: randomUUID(), actorId, action, targetId, details });
}

export async function loginStaff(_: FormState, f: FormData): Promise<FormState> {
  const result = await signIn(str(f, "email"), str(f, "password"), ["master", "admin"]);
  if (!result.ok) return { error: result.message };
  await startSession(result.user.id);
  await log(result.user.id, "signed_in", result.user.id);
  redirect("/admin");
}

export async function logoutStaff() {
  await endSession();
  redirect("/admin/login");
}

/** Block, unblock, remove, restore, approve or reject an account. */
export async function accountAction(f: FormData) {
  const actor = await staff();
  const action = str(f, "action") as StaffAction;
  const back = str(f, "back") || "/admin";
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
  const admin = await createUser({ email, password, legalName: name, dateOfBirth: null, role: "admin", permissions, verified: true });
  await log(actor.id, "admin_created", admin.id, JSON.stringify(permissions));
  revalidatePath("/admin/staff");
  return { notice: `Staff account created for ${admin.email}. Give them the temporary password in person, and ask them to keep it private.` };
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
