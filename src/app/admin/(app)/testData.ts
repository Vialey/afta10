"use server";

// The master's "Reset test data" button, on preview links with the shared test database only.
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { hasSharedTestDatabase } from "@/lib/env";
import { resetTestDatabase } from "@/lib/testDatabase";

export async function resetTestData(f: FormData) {
  await requireUser(["master"], "/admin/login");
  if (!hasSharedTestDatabase()) redirect("/admin?error=" + encodeURIComponent("Only test links with the shared test database can be reset."));
  if (String(f.get("confirm") ?? "").trim().toUpperCase() !== "RESET")
    redirect("/admin?error=" + encodeURIComponent('Type RESET in the box to confirm.'));
  try {
    await resetTestDatabase();
  } catch {
    redirect("/admin?error=" + encodeURIComponent("The reset did not finish. Try again."));
  }
  // Everyone was signed out by the reset (sessions are emptied too).
  redirect("/admin/login?testReset=1");
}
