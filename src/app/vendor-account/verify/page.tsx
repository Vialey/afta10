import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/session";
import { showEmailCodesOnScreen } from "@/lib/env";
import { VerifyForm } from "./VerifyForm";

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ unsent?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/vendor-account/login");
  if (user.emailVerifiedAt) redirect("/vendor-account");
  const { unsent } = await searchParams;
  return <VerifyForm email={user.email} demo={showEmailCodesOnScreen()} unsent={unsent === "1"} />;
}
