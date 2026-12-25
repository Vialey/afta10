import Link from "next/link";
import { AuthCard } from "@/components/forms";
import { ChangePasswordForm } from "@/components/PasswordForms";
import { requireUser } from "@/lib/auth/session";
import { changeStaffPassword, logoutStaff } from "../actions";

export const metadata = { title: "Change password" };

// Outside the (app) group on purpose: staff on a temporary password are sent here and can open nothing else.
export default async function StaffPasswordPage() {
  const me = await requireUser(["master", "admin"], "/admin/login");
  const forced = me.mustChangePassword;
  return (
    <AuthCard badge={me.role === "master" ? "Master account" : "Staff account"} title={forced ? "Choose your own password" : "Change password"}>
      <p className="mb-5 text-mute">
        {forced
          ? "You signed in with a temporary password. Choose your own before you continue; only you should know it."
          : `Signed in as ${me.email}. Enter your current password, then choose a new one.`}
      </p>
      <ChangePasswordForm action={changeStaffPassword} forced={forced} />
      <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm">
        {!forced && (
          <Link href="/admin" className="inline-flex min-h-11 items-center font-semibold underline">
            Back to administration
          </Link>
        )}
        <form action={logoutStaff}>
          <button className="min-h-11 font-semibold underline">Sign out</button>
        </form>
      </div>
    </AuthCard>
  );
}
