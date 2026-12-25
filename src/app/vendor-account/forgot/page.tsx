import { ForgotPasswordForm } from "@/components/PasswordForms";
import { requestVendorReset, resetVendorPassword } from "../actions";

export const metadata = { title: "Forgot password" };

export default function VendorForgotPassword() {
  return <ForgotPasswordForm badge="Vendor account" loginHref="/vendor-account/login" request={requestVendorReset} reset={resetVendorPassword} />;
}
