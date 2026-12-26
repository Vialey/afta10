// For the new-order alert in the vendor account: which orders are waiting to be accepted. Only the signed-in shop's own.
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { waitingOrderIds } from "@/lib/orders";
import { vendorUnreadOrderIds } from "@/lib/chat";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  if (!user || user.role !== "vendor" || !user.emailVerifiedAt || user.status !== "active") {
    return NextResponse.json({ error: "Sign in as a vendor." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const [waiting, unreadChats] = await Promise.all([waitingOrderIds(user.id), vendorUnreadOrderIds(user.id)]);
  return NextResponse.json({ waiting, unreadChats }, { headers: { "Cache-Control": "private, no-store" } });
}
