"use server";

// Server actions for shopper accounts. Every action checks the signed-in shopper on the server.
import { randomUUID } from "node:crypto";
import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { afterSignIn } from "@/lib/auth/destination";
import type { FormState } from "@/components/forms";
import { hitFromConnection } from "@/lib/rateLimit";
import { addresses, customerProfiles, db, users } from "@/db";
import { checkEmailCode, createUser, emailTaken, sendEmailCode, signIn } from "@/lib/auth/accounts";
import { passwordProblem } from "@/lib/auth/password";
import { changePassword, requestPasswordReset, resetPassword } from "@/lib/auth/passwords";
import { canonicalArea } from "@/lib/areas";
import { currentUser, endSession, startSession } from "@/lib/auth/session";
import { requireCustomer } from "@/lib/customer";
import { checkAddress, checkCustomerSignup, normalisePhone } from "@/lib/validation";

const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const MAX_ADDRESSES = 10;

export async function signupCustomer(_: FormState, f: FormData): Promise<FormState> {
  const input = { email: str(f, "email"), name: str(f, "name"), agree: f.get("agree") === "on" };
  const password = str(f, "password");
  const fieldErrors: Record<string, string | undefined> = checkCustomerSignup(input);
  const pw = passwordProblem(password);
  if (pw) fieldErrors.password = pw;
  if (password !== str(f, "confirm")) fieldErrors.confirm = "The passwords don't match.";
  if (!fieldErrors.email && (await emailTaken(input.email))) fieldErrors.email = "An account already uses this email. Sign in instead.";
  const values = { email: input.email, name: input.name };
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: "Please fix the highlighted fields.", values };

  const limit = await hitFromConnection("signup");
  if (!limit.ok) return { error: limit.message, values };
  let user;
  try {
    user = await createUser({ email: input.email, password, legalName: input.name, dateOfBirth: null, role: "customer" });
  } catch {
    return { fieldErrors: { email: "An account already uses this email. Sign in instead." }, values };
  }
  await db.insert(customerProfiles).values({ userId: user.id });
  await startSession(user.id);
  const sent = await sendEmailCode(user);
  redirect("error" in sent ? "/account/verify?unsent=1" : "/account/verify");
}

export async function loginCustomer(_: FormState, f: FormData): Promise<FormState> {
  const limit = await hitFromConnection("signin");
  if (!limit.ok) return { error: limit.message, values: { email: str(f, "email") } };
  // Shop accounts are accepted here too and sent to the shop account (see src/lib/auth/destination.ts).
  const result = await signIn(str(f, "email"), str(f, "password"), ["customer", "vendor"]);
  if (!result.ok) return { error: result.message };
  await startSession(result.user.id);
  redirect(afterSignIn(result.user, str(f, "next")));
}

export async function verifyCustomerEmail(_: FormState, f: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user || user.role !== "customer") redirect("/account/login");
  const problem = await checkEmailCode(user.id, str(f, "code"));
  if (problem) return { error: problem };
  redirect("/account?welcome=1");
}

export async function resendCustomerCode(): Promise<FormState> {
  const user = await currentUser();
  if (!user || user.role !== "customer") redirect("/account/login");
  const sent = await sendEmailCode(user);
  if ("error" in sent) return { error: sent.error };
  return { notice: `We sent a new code to ${user.email}.`, devCode: sent.code ?? undefined };
}

export async function requestCustomerReset(_: FormState, f: FormData): Promise<FormState> {
  const limit = await hitFromConnection("reset");
  if (!limit.ok) return { error: limit.message, values: { email: str(f, "email") } };
  const email = str(f, "email").trim();
  if (!email) return { error: "Enter your email address." };
  const { notice, devCode } = await requestPasswordReset(email, ["customer"]);
  return { notice, devCode, values: { email } };
}

export async function resetCustomerPassword(_: FormState, f: FormData): Promise<FormState> {
  // Wrong codes count like wrong passwords, so codes can't be guessed across many accounts.
  const limit = await hitFromConnection("signin");
  if (!limit.ok) return { error: limit.message, values: { email: str(f, "email") } };
  const email = str(f, "email");
  if (str(f, "password") !== str(f, "confirm")) return { fieldErrors: { confirm: "The passwords don't match." }, values: { email } };
  const result = await resetPassword(email, ["customer"], str(f, "code"), str(f, "password"));
  if ("error" in result) return { error: result.error, values: { email } };
  redirect("/account/login?reset=1");
}

export async function changeCustomerPassword(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireCustomer();
  if (str(f, "password") !== str(f, "confirm")) return { fieldErrors: { confirm: "The passwords don't match." } };
  const result = await changePassword(user, str(f, "current"), str(f, "password"));
  if ("error" in result) return result.field ? { fieldErrors: { [result.field]: result.error } } : { error: result.error };
  await startSession(user.id); // every session was ended, including this one: keep this device signed in
  return { notice: "Password changed. Any other device signed in to your account has been signed out." };
}

/** Name and phone number. */
export async function saveCustomerDetails(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireCustomer();
  const name = str(f, "name").trim().replace(/\s+/g, " ");
  const phoneIn = str(f, "phone");
  const fieldErrors: Record<string, string | undefined> = {};
  const nameProblem = checkCustomerSignup({ email: user.email, name, agree: true }).name;
  if (nameProblem) fieldErrors.name = nameProblem;
  const phone = phoneIn.trim() ? normalisePhone(phoneIn) : null;
  if (phoneIn.trim() && !phone) fieldErrors.phone = "Enter a phone number like 784 555 1234.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values: { name, phone: phoneIn } };

  await db.update(users).set({ legalName: name }).where(eq(users.id, user.id));
  const existing = await db.select().from(customerProfiles).where(eq(customerProfiles.userId, user.id)).get();
  if (existing) {
    // A new number is unverified again.
    await db
      .update(customerProfiles)
      .set({ phone, phoneVerifiedAt: existing.phone === phone ? existing.phoneVerifiedAt : null })
      .where(eq(customerProfiles.userId, user.id));
  } else {
    await db.insert(customerProfiles).values({ userId: user.id, phone });
  }
  revalidatePath("/account");
  return { notice: "Your details are saved." };
}

/** Add an address, or edit one when an id is sent. */
export async function saveAddress(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireCustomer();
  const input = { label: str(f, "label"), line: str(f, "line"), area: str(f, "area"), notes: str(f, "notes") };
  const fieldErrors = checkAddress(input);
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: "Please fix the highlighted fields.", values: input };
  const row = { label: input.label.trim() || "Home", line: input.line.trim(), area: canonicalArea(input.area) ?? input.area.trim(), notes: input.notes.trim() || null };

  const id = str(f, "id");
  if (id) {
    const res = await db.update(addresses).set(row).where(and(eq(addresses.id, id), eq(addresses.userId, user.id))).returning({ id: addresses.id });
    if (!res.length) return { error: "That address wasn't found." };
  } else {
    const [{ n }] = await db.select({ n: count() }).from(addresses).where(eq(addresses.userId, user.id));
    if (n >= MAX_ADDRESSES) return { error: `You can save up to ${MAX_ADDRESSES} addresses. Delete one first.`, values: input };
    await db.insert(addresses).values({ id: randomUUID(), userId: user.id, ...row, isDefault: n === 0 });
  }
  revalidatePath("/account");
  return { notice: id ? "Address updated." : "Address saved." };
}

export async function deleteAddress(f: FormData) {
  const user = await requireCustomer();
  const id = str(f, "id");
  const gone = await db.delete(addresses).where(and(eq(addresses.id, id), eq(addresses.userId, user.id))).returning();
  // If the default was deleted, the oldest remaining address becomes the default.
  if (gone[0]?.isDefault) {
    const next = await db.select().from(addresses).where(eq(addresses.userId, user.id)).orderBy(addresses.createdAt).get();
    if (next) await db.update(addresses).set({ isDefault: true }).where(eq(addresses.id, next.id));
  }
  revalidatePath("/account");
}

export async function makeDefaultAddress(f: FormData) {
  const user = await requireCustomer();
  const id = str(f, "id");
  const mine = await db.select({ id: addresses.id }).from(addresses).where(and(eq(addresses.id, id), eq(addresses.userId, user.id))).get();
  if (!mine) return;
  await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, user.id));
  await db.update(addresses).set({ isDefault: true }).where(eq(addresses.id, id));
  revalidatePath("/account");
}

export async function logoutCustomer() {
  await endSession();
  redirect("/");
}
