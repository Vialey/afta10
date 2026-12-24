import "server-only";
// Loading the signed-in vendor for pages and actions. Kept out of the server-actions file
// so it can never be called from the browser.
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, vendorProfiles } from "@/db";
import { requireUser } from "@/lib/auth/session";

export async function requireVerifiedVendor() {
  const user = await requireUser(["vendor"], "/vendor-account/login");
  if (!user.emailVerifiedAt) redirect("/vendor-account/verify");
  return user;
}

export async function loadVendor() {
  const user = await requireVerifiedVendor();
  const profile = await db.select().from(vendorProfiles).where(eq(vendorProfiles.userId, user.id)).get();
  if (!profile) redirect("/vendor-account/login");
  return { user, profile };
}
