"use client";

import { useEffect, useRef, useState } from "react";
import type { Order } from "@/lib/types";
import { useStore } from "@/store/AppStore";

/** Order-bound chat. `as` decides which side is typing (customer page or vendor dashboard). */
export function OrderChat({ order, as }: { order: Order; as: "customer" | "vendor" }) {
  const { sendChat } = useStore();
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const locked = order.status === "completed" || order.status === "cancelled"; // TODO(M5): lock 24 h after completion

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [order.chat.length]);

  return (
    <div className="flex h-80 flex-col rounded-xl border border-line bg-white">
      <div ref={list} className="flex flex-1 flex-col gap-2 overflow-y-auto p-3" aria-live="polite">
        {order.chat.map((m, i) => {
          const mine = m.from === as;
          const cls =
            m.from === "system"
              ? "self-center bg-amber-50 text-amber-900 text-sm"
              : mine
                ? "self-end bg-night text-cream"
                : "self-start bg-paper";
          return (
            <p key={i} className={`max-w-[85%] rounded-xl px-3 py-2 ${cls}`}>
              {m.text}
            </p>
          );
        })}
      </div>
      <form
        className="flex gap-2 border-t border-line p-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim() || locked) return;
          sendChat(order.id, as, text.trim());
          setText("");
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={locked}
          aria-label="Message about this order"
          placeholder={locked ? "Chat is closed for this order" : "Message about this order…"}
          className="h-11 min-w-0 flex-1 rounded-lg border border-line px-3 text-base"
        />
        <button disabled={locked} className="min-h-11 rounded-lg bg-sun px-4 font-semibold text-night disabled:opacity-50">
          Send
        </button>
      </form>
    </div>
  );
}
