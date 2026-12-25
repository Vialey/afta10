import { redirect } from "next/navigation";
import { VerifyCodeForm } from "@/components/VerifyCodeForm";
import { currentUser } from "@/lib/auth/session";
import { showEmailCodesOnScreen } from "@/lib/env";
import { resendCustomerCode, verifyCustomerEmail } from "../actions";

export const metadata = { title: "Confirm your email" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ unsent?: string }> }) {
  const user = await currentUser();
  if (!user || user.role !== "customer") redirect("/account/login");
  if (user.emailVerifiedAt) redirect("/account");
  const { unsent } = await searchParams;
  return <VerifyCodeForm badge="Shopper account" email={user.email} demo={showEmailCodesOnScreen()} unsent={unsent === "1"} verify={verifyCustomerEmail} resend={resendCustomerCode} />;
}
