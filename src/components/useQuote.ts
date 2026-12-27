"use client";

import { useEffect, useState } from "react";
import type { Quote } from "@/lib/pricing";
import type { Fulfilment } from "@/lib/types";

/** Asks the server to price the cart whenever it changes. `null` while loading. */
/** area: the chosen delivery address's town or district (checkout); leave it out on the cart page. */
export function useQuote(basket: { productId: string; qty: number; choices?: string[] }[], fulfilment: Fulfilment, ready: boolean, refresh = 0, area?: string) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(basket) + fulfilment + refresh + (area ?? "\u0000");
  useEffect(() => {
    if (!ready) return;
    let live = true;
    setFailed(false);
    fetch("/api/basket", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines: basket, fulfilment, area }) })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((q: Quote) => live && setQuote(q))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key covers basket, fulfilment and area
  }, [key, ready]);
  return { quote, failed };
}
