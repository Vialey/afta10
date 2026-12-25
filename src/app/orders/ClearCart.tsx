"use client";

import { useEffect } from "react";
import { useStore } from "@/store/AppStore";

/** Empties the cart on this device once the order has been placed. */
export function ClearCart() {
  const { ready, clearBasket } = useStore();
  useEffect(() => {
    if (ready) clearBasket();
  }, [ready, clearBasket]);
  return null;
}
