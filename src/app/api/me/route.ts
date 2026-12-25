// Tells the header who is signed in (first name and kind of account), so pages can stay static.
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  const body = user ? { firstName: user.legalName.split(" ")[0], role: user.role } : null;
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
