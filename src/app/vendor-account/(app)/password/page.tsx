import { ChangePasswordForm } from "@/components/PasswordForms";
import { changeVendorPassword } from "../../actions";

export const metadata = { title: "Change password" };

export default function VendorPasswordPage() {
  return (
    <div>
      <h2 className="mb-1 text-2xl font-bold">Change password</h2>
      <p className="mb-5 text-mute">Enter your current password, then choose a new one.</p>
      <ChangePasswordForm action={changeVendorPassword} />
    </div>
  );
}
