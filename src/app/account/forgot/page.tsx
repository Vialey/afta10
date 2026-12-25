import { ForgotPasswordForm } from "@/components/PasswordForms";
import { requestCustomerReset, resetCustomerPassword } from "../actions";

export const metadata = { title: "Forgot password" };

export default function CustomerForgotPassword() {
  return <ForgotPasswordForm badge="Shopper account" loginHref="/account/login" request={requestCustomerReset} reset={resetCustomerPassword} />;
}
