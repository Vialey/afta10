import { redirect } from "next/navigation";
import { VerifyCodeForm } from "@/components/VerifyCodeForm";
import { currentUser } from "@/lib/auth/session";
import { showEmailCodesOnScreen } from "@/lib/env";
import { resendCode, verifyEmail } from "../actions";

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ unsent?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/vendor-account/login");
  if (user.emailVerifiedAt) redirect("/vendor-account");
  const { unsent } = await searchParams;
  return <VerifyCodeForm badge="Vendor account" email={user.email} demo={showEmailCodesOnScreen()} unsent={unsent === "1"} verify={verifyEmail} resend={resendCode} />;
}
