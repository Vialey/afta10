import { ForgotPasswordForm } from "@/components/PasswordForms";
import { requestStaffReset, resetStaffPassword } from "../actions";

export const metadata = { title: "Forgot password" };

export default function StaffForgotPassword() {
  return <ForgotPasswordForm badge="Master & staff" loginHref="/admin/login" request={requestStaffReset} reset={resetStaffPassword} />;
}
