// Order chat for the browser: GET reads (and marks read), POST sends. Only the order's shopper and shop get anything back.
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth/session";
import { readChat, sendChat } from "@/lib/chat";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store" };

async function who() {
  const user = await currentUser();
  return user && user.emailVerifiedAt && (user.role === "customer" || user.role === "vendor") ? user : null;
}

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await who();
  const view = user ? await readChat(user, (await params).id) : null;
  if (!view) return NextResponse.json({ error: "Not found." }, { status: 404, headers: noStore });
  return NextResponse.json(view, { headers: noStore });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await who();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401, headers: noStore });
  const body = (await req.json().catch(() => null)) as { text?: unknown } | null;
  const result = await sendChat(user, (await params).id, typeof body?.text === "string" ? body.text : "");
  return NextResponse.json(result, { status: "error" in result ? 400 : 200, headers: noStore });
}
