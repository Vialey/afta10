"use client";

// Chat between the shopper and the shop about one order. Checks for new messages every 10 seconds while open.
import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_MESSAGE_LENGTH } from "@/lib/orderFlow";

type View = { messages: { id: string; from: "me" | "them" | "afta10"; body: string; at: string }[]; locked: boolean; otherName: string };

const time = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/St_Vincent", hour: "numeric", minute: "2-digit" });

export function OrderChatBox({ orderId }: { orderId: string }) {
  const [view, setView] = useState<View | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const list = useRef<HTMLOListElement>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/orders/${orderId}/chat`, { cache: "no-store" }).catch(() => null);
    if (r?.ok) setView(await r.json());
  }, [orderId]);

  useEffect(() => {
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 10_000);
    return () => clearInterval(t);
  }, [load]);

  const count = view?.messages.length ?? 0;
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [count]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);
    const r = await fetch(`/api/orders/${orderId}/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
    const result = r ? await r.json().catch(() => null) : null;
    setSending(false);
    if (!result || "error" in result) return setError(result?.error ?? "Couldn't send. Check your connection and try again.");
    setText("");
    load();
  }

  if (!view) return <p className="text-sm text-mute">Loading chat…</p>;
  return (
    <div>
      <ol ref={list} aria-live="polite" aria-label={`Messages with ${view.otherName}`} className="mb-3 flex max-h-80 flex-col gap-2 overflow-y-auto rounded-lg bg-paper p-3">
        {view.messages.length === 0 && <li className="text-sm text-mute">No messages yet. Questions about this order? Ask {view.otherName} here.</li>}
        {view.messages.map((m) =>
          m.from === "afta10" ? (
            <li key={m.id} className="mx-auto max-w-sm rounded-lg bg-cream px-3 py-2 text-center text-xs text-night">
              <b>Afta 10:</b> {m.body}
            </li>
          ) : (
            <li key={m.id} className={`max-w-[85%] rounded-xl px-3 py-2 ${m.from === "me" ? "self-end bg-night text-cream" : "self-start bg-white"}`}>
              <span className="block text-xs opacity-70">
                {m.from === "me" ? "You" : view.otherName} · {time(m.at)}
              </span>
              <span className="whitespace-pre-wrap">{m.body}</span>
            </li>
          ),
        )}
      </ol>
      {view.locked ? (
        <p className="text-sm text-mute">This chat closed 24 hours after the order finished.</p>
      ) : (
        <form onSubmit={send}>
          {error && <p role="alert" className="mb-2 rounded-lg bg-red-50 p-2 text-sm text-red-800">{error}</p>}
          <label htmlFor={`msg-${orderId}`} className="sr-only">Message to {view.otherName}</label>
          <div className="flex gap-2">
            <textarea
              id={`msg-${orderId}`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={MAX_MESSAGE_LENGTH}
              rows={2}
              placeholder={`Message ${view.otherName}…`}
              className="min-h-11 flex-1 rounded-lg border border-line bg-white px-3 py-2"
            />
            <button disabled={sending || !text.trim()} className="min-h-11 self-end rounded-lg bg-sun px-4 font-semibold text-night hover:bg-sun-dark disabled:opacity-50">
              {sending ? "Sending…" : "Send"}
            </button>
          </div>
          <p className="mt-1 text-xs text-mute">Keep all contact on Afta 10. Phone numbers, emails and links are hidden automatically.</p>
        </form>
      )}
    </div>
  );
}
