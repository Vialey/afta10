import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/session";
import { showEmailCodesOnScreen } from "@/lib/env";
import { VerifyForm } from "./VerifyForm";

export default async function VerifyPage() {
  const user = await currentUser();
  if (!user) redirect("/vendor-account/login");
  if (user.emailVerifiedAt) redirect("/vendor-account");
  return <VerifyForm email={user.email} demo={showEmailCodesOnScreen()} />;
}
