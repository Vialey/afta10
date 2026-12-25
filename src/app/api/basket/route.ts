// Prices a cart on the server (anyone can ask; nothing is saved). The browser only sends product ids and amounts.
import { NextResponse } from "next/server";
import { quoteBasket } from "@/lib/orders";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { lines?: unknown; fulfilment?: unknown } | null;
  const fulfilment = body?.fulfilment === "pickup" ? "pickup" : "delivery";
  const quote = await quoteBasket(body?.lines, fulfilment);
  return NextResponse.json(quote, { headers: { "Cache-Control": "no-store" } });
}
