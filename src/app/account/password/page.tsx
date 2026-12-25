import Link from "next/link";
import { AuthCard } from "@/components/forms";
import { ChangePasswordForm } from "@/components/PasswordForms";
import { requireCustomer } from "@/lib/customer";
import { changeCustomerPassword } from "../actions";

export const metadata = { title: "Change password" };

export default async function CustomerPasswordPage() {
  const me = await requireCustomer();
  return (
    <AuthCard badge="Shopper account" title="Change password">
      <p className="mb-5 text-mute">Signed in as {me.email}. Enter your current password, then choose a new one.</p>
      <ChangePasswordForm action={changeCustomerPassword} />
      <p className="mt-5 text-sm">
        <Link href="/account" className="inline-flex min-h-11 items-center font-semibold underline">Back to your account</Link>
      </p>
    </AuthCard>
  );
}
