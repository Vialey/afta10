// Prices a cart on the server (anyone can ask; nothing is saved). The browser only sends product ids and amounts.
import { NextResponse } from "next/server";
import { quoteBasket } from "@/lib/orders";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { lines?: unknown; fulfilment?: unknown; area?: unknown } | null;
  const fulfilment = body?.fulfilment === "pickup" ? "pickup" : "delivery";
  // The town or district of the address chosen at checkout (only used to show fees; placing an order reads the saved address).
  const area = typeof body?.area === "string" ? body.area.slice(0, 60) : undefined;
  const quote = await quoteBasket(body?.lines, fulfilment, new Date(), area);
  return NextResponse.json(quote, { headers: { "Cache-Control": "no-store" } });
}
