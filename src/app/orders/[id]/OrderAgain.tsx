"use client";

// "Order again": puts the items that can still be bought back in the cart, then opens the cart (prices are checked fresh).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useStore } from "@/store/AppStore";
import { orderAgain } from "../actions";

export function OrderAgain({ orderId }: { orderId: string }) {
  const { addToBasket } = useStore();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState<
    { added: number; missing: string[] } | { error: string } | null
  >(null);

  const go = () =>
    start(async () => {
      const r = await orderAgain(orderId);
      if ("error" in r) return setNote({ error: r.error });
      for (const l of r.lines) addToBasket(l.productId, l.qty, l.choices);
      if (!r.missing.length) return router.push("/cart");
      setNote({ added: r.lines.length, missing: r.missing });
    });

  return (
    <div>
      <button
        onClick={go}
        disabled={pending}
        className="min-h-12 rounded-lg bg-sun px-5 font-semibold text-night hover:bg-sun-dark disabled:opacity-60"
      >
        {pending ? "Adding…" : "Order again"}
      </button>
      {note && "error" in note && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {note.error}
        </p>
      )}
      {note && "missing" in note && (
        <p role="status" className="mt-2 rounded-lg bg-cream p-3 text-sm">
          {note.added ? "Added to your cart. " : ""}
          {note.missing.length === 1
            ? "This item can't be ordered right now"
            : "These items can't be ordered right now"}
          : {note.missing.join(", ")}.{" "}
          {note.added > 0 && (
            <Link href="/cart" className="font-semibold underline">
              Go to your cart
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
