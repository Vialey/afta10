"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { setRatingHidden } from "@/lib/ratings";

/** Hide or show a rating. Permission and reason are checked in setRatingHidden; recorded in the activity log. */
export async function rateVisibility(f: FormData) {
  const me = await requireUser(["master", "admin"], "/admin/login");
  if (me.mustChangePassword) redirect("/admin/password");
  const res = await setRatingHidden(me, String(f.get("ratingId") ?? ""), f.get("hide") === "true", String(f.get("reason") ?? ""));
  revalidatePath("/admin/ratings");
  redirect(`/admin/ratings?${"error" in res ? "error" : "done"}=${encodeURIComponent("error" in res ? res.error : res.notice)}`);
}
