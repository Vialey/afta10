import { NextResponse } from "next/server";
import { suggestLive } from "@/lib/liveSearch";

// Suggestions from real shops while a shopper types in the search box. Public, read-only, names only.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const result = await suggestLive(q).catch(() => ({ products: [], shops: [] }));
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
