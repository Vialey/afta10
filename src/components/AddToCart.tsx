"use client";

import { useMemo, useRef, useState } from "react";
import { formatEC } from "@/lib/money";
import { parseOptions, resolveChoices } from "@/lib/productOptions";
import { useStore } from "@/store/AppStore";

/**
 * "Add to cart" for a real vendor product. Only the product id and the ids of the choices ticked go in the cart; prices
 * are checked on the server. Products with choices (size, extras…) open a panel to pick them first.
 * options: the product's stored choices JSON (products.options); priceCents: its base price, for the running total.
 */
export function AddToCart({
  productId,
  name,
  disabled,
  closed,
  options,
  priceCents = 0,
}: {
  productId: string;
  name: string;
  disabled?: boolean;
  closed?: boolean;
  options?: string | null;
  priceCents?: number;
}) {
  const { addToBasket } = useStore();
  const [added, setAdded] = useState(false);
  const groups = useMemo(() => parseOptions(options), [options]);
  const dialog = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [tried, setTried] = useState(false);

  const done = (choices: string[] = []) => {
    addToBasket(productId, 1, choices);
    setAdded(true);
    setTimeout(() => setAdded(false), 900);
  };
  const check = resolveChoices(groups, picked);
  const total =
    priceCents +
    (check.ok
      ? check.extraCents
      : groups
          .flatMap((g) => g.choices)
          .filter((c) => picked.includes(c.id))
          .reduce((s, c) => s + c.priceCents, 0));
  const toggle = (groupId: string, id: string, one: boolean) =>
    setPicked((now) => {
      if (!one)
        return now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
      const others = groups
        .find((g) => g.id === groupId)!
        .choices.map((c) => c.id);
      return [...now.filter((x) => !others.includes(x)), id];
    });

  return (
    <>
      <button
        disabled={disabled || closed}
        onClick={() => {
          if (!groups.length) return done();
          setPicked([]);
          setTried(false);
          dialog.current?.showModal();
        }}
        aria-label={
          closed
            ? `${name}: shop closed now`
            : disabled
              ? `${name} is out of stock`
              : groups.length
                ? `Choose options for ${name}`
                : `Add ${name} to cart`
        }
        className="mt-2 min-h-11 rounded-lg bg-sun font-semibold text-night hover:bg-sun-dark disabled:cursor-not-allowed disabled:bg-line disabled:text-mute"
      >
        {closed
          ? "Shop closed now"
          : disabled
            ? "Out of stock"
            : added
              ? "Added ✓"
              : groups.length
                ? "Choose options"
                : "Add to cart"}
      </button>
      {groups.length > 0 && (
        <dialog
          ref={dialog}
          aria-labelledby={`opt-${productId}`}
          className="m-auto max-h-[90vh] w-[min(28rem,calc(100vw-2rem))] rounded-2xl p-0 text-ink backdrop:bg-night/60"
          onClick={(e) =>
            e.target === dialog.current && dialog.current?.close()
          }
        >
          <form
            method="dialog"
            className="flex max-h-[90vh] flex-col"
            onSubmit={(e) => {
              if (!check.ok) {
                e.preventDefault();
                setTried(true);
                return;
              }
              done(check.choices);
            }}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line p-4">
              <div>
                <h2 id={`opt-${productId}`} className="text-lg font-bold">
                  {name}
                </h2>
                <p className="text-sm text-mute">{formatEC(priceCents)}</p>
              </div>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="h-11 w-11 shrink-0 rounded-md border border-line text-xl"
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="overflow-y-auto p-4">
              {groups.map((g) => {
                const one = g.pick === "one";
                return (
                  <fieldset key={g.id} className="mb-4">
                    <legend className="mb-1 font-semibold">
                      {g.name}{" "}
                      <span className="text-sm font-normal text-mute">
                        {g.required
                          ? one
                            ? "· choose one"
                            : `· choose 1 to ${g.max}`
                          : one
                            ? "· optional"
                            : `· optional, up to ${g.max}`}
                      </span>
                    </legend>
                    {g.choices.map((c) => {
                      const on = picked.includes(c.id);
                      const full =
                        !one &&
                        !on &&
                        g.choices.filter((x) => picked.includes(x.id)).length >=
                          g.max;
                      return (
                        <label
                          key={c.id}
                          className={`flex min-h-11 items-center gap-3 border-t border-line py-1 ${!c.inStock || full ? "text-mute" : ""}`}
                        >
                          <input
                            type={one ? "radio" : "checkbox"}
                            name={`${productId}-${g.id}`}
                            checked={on}
                            disabled={!c.inStock || full}
                            onChange={() => toggle(g.id, c.id, one)}
                            onClick={() =>
                              one &&
                              on &&
                              !g.required &&
                              setPicked((now) => now.filter((x) => x !== c.id))
                            }
                            className="h-5 w-5 accent-night"
                          />
                          <span className="flex-1">
                            {c.name}
                            {!c.inStock && " (sold out)"}
                          </span>
                          {c.priceCents > 0 && (
                            <span className="text-sm">
                              +{formatEC(c.priceCents)}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </fieldset>
                );
              })}
            </div>
            <div className="border-t border-line p-4">
              {tried && !check.ok && (
                <p role="alert" className="mb-2 text-sm text-red-700">
                  {check.reason}
                </p>
              )}
              <button className="flex min-h-12 w-full items-center justify-center rounded-lg bg-sun font-semibold text-night hover:bg-sun-dark">
                Add to cart · {formatEC(total)}
              </button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}
