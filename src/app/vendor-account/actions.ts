"use server";

// Server actions for the vendor account. Every action checks the signed-in user on the server.
import { checkOptionsForm, readRawGroups } from "@/lib/productOptions";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { afterSignIn } from "@/lib/auth/destination";
import type { FormState } from "@/components/forms";
import { hitFromConnection } from "@/lib/rateLimit";
import { db, products, vendorProfiles } from "@/db";
import { checkEmailCode, createUser, emailTaken, sendEmailCode, signIn } from "@/lib/auth/accounts";
import { passwordProblem } from "@/lib/auth/password";
import { changePassword, requestPasswordReset, resetPassword } from "@/lib/auth/passwords";
import { canonicalArea } from "@/lib/areas";
import { currentUser, endSession, startSession } from "@/lib/auth/session";
import { requireVerifiedVendor } from "@/lib/vendor";
import { isSwatchKey } from "@/lib/palette";
import { svDate } from "@/lib/stats";
import { deleteImage, saveImage } from "@/lib/storage";
import { checkProduct, checkVendorSignup } from "@/lib/validation";

const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function signupVendor(_: FormState, f: FormData): Promise<FormState> {
  const input = {
    email: str(f, "email"),
    password: str(f, "password"),
    legalName: str(f, "legalName"),
    dateOfBirth: str(f, "dateOfBirth"),
    businessName: str(f, "businessName"),
    addressLine: str(f, "addressLine"),
    area: str(f, "area"),
    agree: f.get("agree") === "on",
  };
  const fieldErrors: Record<string, string | undefined> = checkVendorSignup(input, svDate(new Date()));
  const pw = passwordProblem(input.password);
  if (pw) fieldErrors.password = pw;
  if (input.password !== str(f, "confirm")) fieldErrors.confirm = "The passwords don't match.";
  if (!fieldErrors.email && (await emailTaken(input.email))) fieldErrors.email = "An account already uses this email. Sign in instead.";
  const values = { email: input.email, legalName: input.legalName, dateOfBirth: input.dateOfBirth, businessName: input.businessName, addressLine: input.addressLine, area: input.area };
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: "Please fix the highlighted fields.", values };

  const limit = await hitFromConnection("signup");
  if (!limit.ok) return { error: limit.message, values };
  let user;
  try {
    user = await createUser({ email: input.email, password: input.password, legalName: input.legalName, dateOfBirth: input.dateOfBirth, role: "vendor" });
  } catch {
    return { fieldErrors: { email: "An account already uses this email. Sign in instead." }, values };
  }
  await db.insert(vendorProfiles).values({
    userId: user.id,
    businessName: input.businessName.trim(),
    addressLine: input.addressLine.trim(),
    area: canonicalArea(input.area) ?? input.area.trim(),
  });
  await startSession(user.id);
  const sent = await sendEmailCode(user);
  redirect("error" in sent ? "/vendor-account/verify?unsent=1" : "/vendor-account/verify");
}

export async function loginVendor(_: FormState, f: FormData): Promise<FormState> {
  const limit = await hitFromConnection("signin");
  if (!limit.ok) return { error: limit.message, values: { email: str(f, "email") } };
  // Shopper accounts are accepted here too and sent to the shopper account (see src/lib/auth/destination.ts).
  const result = await signIn(str(f, "email"), str(f, "password"), ["vendor", "customer"]);
  if (!result.ok) return { error: result.message };
  await startSession(result.user.id);
  redirect(afterSignIn(result.user));
}

export async function verifyEmail(_: FormState, f: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect("/vendor-account/login");
  const problem = await checkEmailCode(user.id, str(f, "code"));
  if (problem) return { error: problem };
  redirect("/vendor-account");
}

export async function resendCode(): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect("/vendor-account/login");
  const sent = await sendEmailCode(user);
  if ("error" in sent) return { error: sent.error };
  return { notice: `We sent a new code to ${user.email}.`, devCode: sent.code ?? undefined };
}

/** "Forgot password?" step 1: email a code (same answer whether or not the account exists). */
export async function requestVendorReset(_: FormState, f: FormData): Promise<FormState> {
  const limit = await hitFromConnection("reset");
  if (!limit.ok) return { error: limit.message, values: { email: str(f, "email") } };
  const email = str(f, "email").trim();
  if (!email) return { error: "Enter your email address." };
  const { notice, devCode } = await requestPasswordReset(email, ["vendor"]);
  return { notice, devCode, values: { email } };
}

/** "Forgot password?" step 2: check the code and save the new password, then sign in again. */
export async function resetVendorPassword(_: FormState, f: FormData): Promise<FormState> {
  // Wrong codes count like wrong passwords, so codes can't be guessed across many accounts.
  const limit = await hitFromConnection("signin");
  if (!limit.ok) return { error: limit.message, values: { email: str(f, "email") } };
  const email = str(f, "email");
  if (str(f, "password") !== str(f, "confirm")) return { fieldErrors: { confirm: "The passwords don't match." }, values: { email } };
  const result = await resetPassword(email, ["vendor"], str(f, "code"), str(f, "password"));
  if ("error" in result) return { error: result.error, values: { email } };
  redirect("/vendor-account/login?reset=1");
}

export async function changeVendorPassword(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireVerifiedVendor();
  if (str(f, "password") !== str(f, "confirm")) return { fieldErrors: { confirm: "The passwords don't match." } };
  const result = await changePassword(user, str(f, "current"), str(f, "password"));
  if ("error" in result) return result.field ? { fieldErrors: { [result.field]: result.error } } : { error: result.error };
  await startSession(user.id); // every session was ended, including this one: keep this device signed in
  return { notice: "Password changed. Any other device signed in to your account has been signed out." };
}

export async function logout() {
  await endSession();
  redirect("/vendor-account/login");
}

export async function saveProduct(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireVerifiedVendor();
  const productId = str(f, "id") || null;
  const { errors, priceCents } = checkProduct({
    name: str(f, "name"),
    description: str(f, "description"),
    category: str(f, "category"),
    price: str(f, "price"),
    color: str(f, "color"),
  });
  const values = { name: str(f, "name"), description: str(f, "description"), category: str(f, "category"), price: str(f, "price"), color: str(f, "color"), inStock: f.get("inStock") === "on" ? "on" : "" };
  const choices = checkOptionsForm(readRawGroups(str(f, "options")), () => randomUUID().replace(/-/g, "").slice(0, 10));
  const fieldErrors: Record<string, string> = { ...errors };
  if ("error" in choices) fieldErrors.options = choices.error;
  if (Object.keys(fieldErrors).length) return { fieldErrors, error: "Please fix the highlighted fields.", values };

  let photoPath: string | undefined;
  const photo = f.get("photo");
  if (photo instanceof File && photo.size > 0) {
    const saved = await saveImage(photo);
    if ("error" in saved) return { fieldErrors: { photo: saved.error }, values };
    photoPath = saved.path;
  }

  const row = {
    name: str(f, "name").trim(),
    description: str(f, "description").trim(),
    category: str(f, "category"),
    priceCents,
    color: str(f, "color") === "store" ? null : str(f, "color") || null,
    inStock: f.get("inStock") === "on",
    options: "groups" in choices && choices.groups.length ? JSON.stringify(choices.groups) : null,
    ...(photoPath ? { photoPath } : {}),
  };

  if (productId) {
    // Remember the old photo so it can be deleted once the new one is in place.
    const [before] = photoPath
      ? await db.select({ photoPath: products.photoPath }).from(products).where(and(eq(products.id, productId), eq(products.vendorId, user.id)))
      : [];
    // The vendorId condition means a vendor can only ever edit their own products.
    const updated = await db
      .update(products)
      .set(row)
      .where(and(eq(products.id, productId), eq(products.vendorId, user.id)))
      .returning({ id: products.id });
    if (!updated.length) {
      await deleteImage(photoPath); // the new upload belongs to nothing
      return { error: "Product not found." };
    }
    if (before?.photoPath && before.photoPath !== photoPath) await deleteImage(before.photoPath);
  } else {
    await db.insert(products).values({ id: randomUUID(), vendorId: user.id, ...row });
  }
  revalidatePath("/vendor-account/products");
  revalidatePath(`/store/${user.id}`);
  redirect("/vendor-account/products?saved=1");
}

export async function archiveProduct(f: FormData) {
  const user = await requireVerifiedVendor();
  await db
    .update(products)
    .set({ archived: true })
    .where(and(eq(products.id, str(f, "id")), eq(products.vendorId, user.id)));
  revalidatePath("/vendor-account/products");
}

/** One-tap "Sold out" / "Back in stock" from the products list. Only the shop's own, not-removed products. */
export async function setInStock(f: FormData) {
  const user = await requireVerifiedVendor();
  await db
    .update(products)
    .set({ inStock: str(f, "inStock") === "true" })
    .where(and(eq(products.id, str(f, "id")), eq(products.vendorId, user.id), eq(products.archived, false)));
  revalidatePath("/vendor-account/products");
  revalidatePath(`/store/${user.id}`);
  revalidatePath("/");
}

export async function updateStore(_: FormState, f: FormData): Promise<FormState> {
  const user = await requireVerifiedVendor();
  const color = str(f, "storeColor");
  if (!isSwatchKey(color)) return { error: "Choose a colour from the list." };
  let logoPath: string | undefined;
  const logo = f.get("logo");
  if (logo instanceof File && logo.size > 0) {
    const saved = await saveImage(logo);
    if ("error" in saved) return { fieldErrors: { logo: saved.error } };
    logoPath = saved.path;
  }
  const [before] = logoPath
    ? await db.select({ logoPath: vendorProfiles.logoPath }).from(vendorProfiles).where(eq(vendorProfiles.userId, user.id))
    : [];
  await db
    .update(vendorProfiles)
    .set({ storeColor: color, ...(logoPath ? { logoPath } : {}) })
    .where(eq(vendorProfiles.userId, user.id));
  if (before?.logoPath && before.logoPath !== logoPath) await deleteImage(before.logoPath);
  revalidatePath("/vendor-account", "layout");
  revalidatePath(`/store/${user.id}`);
  return { notice: "Store look saved." };
}
