"use client";

// 1–5 stars and an optional private note, after a completed order. Submitted by hand so a refused save keeps the choice.
import { startTransition, useActionState, useState } from "react";
import { FormMessage, type FormState } from "@/components/forms";
import { RATING_NOTE_MAX } from "@/lib/ratingRules";
import { rateMyOrder } from "../actions";

const WORDS = ["", "Poor", "Not great", "OK", "Good", "Excellent"];

export function RateOrder({ orderId, shopName, current, open }: { orderId: string; shopName: string; current: { stars: number; note: string | null } | null; open: boolean }) {
  const [state, run, pending] = useActionState<FormState, FormData>(rateMyOrder, undefined);
  const [stars, setStars] = useState(current?.stars ?? 0);
  const [note, setNote] = useState(current?.note ?? "");

  if (!open)
    return current ? (
      <p>
        You rated {shopName} <b aria-label={`${current.stars} out of 5 stars`}>{"★".repeat(current.stars)}{"☆".repeat(5 - current.stars)}</b>. Ratings for this order are now closed.
      </p>
    ) : (
      <p className="text-mute">Ratings for this order are closed.</p>
    );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => run(fd));
      }}
    >
      <FormMessage state={state} />
      <input type="hidden" name="orderId" value={orderId} />
      <fieldset className="mb-3">
        <legend className="mb-1 font-semibold">{current ? "Your rating (you can change it)" : `How was ${shopName}?`}</legend>
        <div className="flex flex-wrap items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer">
              <input type="radio" name="stars" value={n} checked={stars === n} onChange={() => setStars(n)} className="peer sr-only" />
              <span
                aria-hidden
                className={`grid h-11 w-11 place-items-center rounded-lg text-3xl leading-none peer-focus-visible:outline-3 peer-focus-visible:outline-night ${n <= stars ? "text-[#A87400]" : "text-[#C9C2B2]"}`}
              >
                ★
              </span>
              <span className="sr-only">{n} star{n === 1 ? "" : "s"}, {WORDS[n]}</span>
            </label>
          ))}
          <span className="ml-2 text-sm font-semibold" aria-live="polite">{stars ? WORDS[stars] : "Tap a star"}</span>
        </div>
      </fieldset>
      <label htmlFor="rating-note" className="block font-semibold">Note for the shop (optional)</label>
      <p id="rating-note-help" className="mb-1 text-sm text-mute">Only the shop and Afta 10 see this. Other shoppers only see the stars.</p>
      <textarea
        id="rating-note"
        name="note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={RATING_NOTE_MAX}
        rows={3}
        aria-describedby="rating-note-help"
        className="mb-3 w-full rounded-lg border border-line bg-white p-2"
      />
      <button disabled={pending || !stars} className="min-h-12 rounded-lg bg-sun px-5 font-semibold text-night hover:bg-sun-dark disabled:opacity-60">
        {pending ? "Saving…" : current ? "Update rating" : "Send rating"}
      </button>
    </form>
  );
}
