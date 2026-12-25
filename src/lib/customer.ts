import "server-only";
// Loading the signed-in shopper for pages and actions. Kept out of the server-actions file
// so it can never be called from the browser.
import { asc, desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { addresses, customerProfiles, db } from "@/db";
import { requireUser } from "@/lib/auth/session";

export async function requireCustomer() {
  const user = await requireUser(["customer"], "/account/login");
  if (!user.emailVerifiedAt) redirect("/account/verify");
  return user;
}

export async function loadCustomer() {
  const user = await requireCustomer();
  const [profile, saved] = await Promise.all([
    db.select().from(customerProfiles).where(eq(customerProfiles.userId, user.id)).get(),
    db.select().from(addresses).where(eq(addresses.userId, user.id)).orderBy(desc(addresses.isDefault), asc(addresses.createdAt)).all(),
  ]);
  return { user, profile: profile ?? null, addresses: saved };
}
