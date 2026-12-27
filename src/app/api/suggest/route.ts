import { NextResponse } from "next/server";
import { suggestLive } from "@/lib/liveSearch";
import { hitFromConnection } from "@/lib/rateLimit";

// Suggestions from real shops while a shopper types in the search box. Public, read-only, names only.
export async function GET(req: Request) {
  const limit = await hitFromConnection("suggest");
  if (!limit.ok) return NextResponse.json({ products: [], shops: [] }, { status: 429, headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) } });
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const result = await suggestLive(q).catch(() => ({ products: [], shops: [] }));
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
