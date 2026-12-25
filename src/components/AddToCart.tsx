"use client";

import { useState } from "react";
import { useStore } from "@/store/AppStore";

/** "Add to cart" for a real vendor product. Only the product id goes in the cart; prices are checked on the server. */
export function AddToCart({ productId, name, disabled }: { productId: string; name: string; disabled?: boolean }) {
  const { addToBasket } = useStore();
  const [added, setAdded] = useState(false);
  return (
    <button
      disabled={disabled}
      onClick={() => {
        addToBasket(productId);
        setAdded(true);
        setTimeout(() => setAdded(false), 900);
      }}
      aria-label={disabled ? `${name} is out of stock` : `Add ${name} to cart`}
      className="mt-2 min-h-11 rounded-lg bg-sun font-semibold text-night hover:bg-sun-dark disabled:cursor-not-allowed disabled:bg-line disabled:text-mute"
    >
      {disabled ? "Out of stock" : added ? "Added ✓" : "Add to cart"}
    </button>
  );
}
