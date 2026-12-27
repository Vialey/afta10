"use client";

// The shop's choices for one product: groups like "Size" (pick one) or "Extras" (pick any), each with named choices and an
// optional extra price. Sent to the server as JSON in a hidden "options" field; checkOptionsForm checks it there.
import { useState } from "react";
import {
  MAX_CHOICES,
  MAX_GROUPS,
  NAME_MAX,
  type RawChoice,
  type RawGroup,
} from "@/lib/productOptions";

const blankChoice = (): RawChoice => ({ name: "", price: "", inStock: true });
const blankGroup = (): RawGroup => ({
  name: "",
  pick: "one",
  required: true,
  max: "",
  choices: [blankChoice(), blankChoice()],
});

export function OptionsEditor({
  initial,
  error,
}: {
  initial: RawGroup[];
  error?: string;
}) {
  const [groups, setGroups] = useState<RawGroup[]>(initial);
  const setGroup = (i: number, patch: Partial<RawGroup>) =>
    setGroups((gs) => gs.map((g, j) => (j === i ? { ...g, ...patch } : g)));
  const setChoice = (i: number, k: number, patch: Partial<RawChoice>) =>
    setGroups((gs) =>
      gs.map((g, j) =>
        j === i
          ? {
              ...g,
              choices: g.choices.map((c, m) =>
                m === k ? { ...c, ...patch } : c,
              ),
            }
          : g,
      ),
    );

  return (
    <fieldset className="mb-5 rounded-xl border border-line p-4">
      <legend className="px-1 font-semibold">Choices (optional)</legend>
      <p className="mb-3 text-sm text-mute">
        For sizes, flavours or extras, e.g. <b>Size</b>: Small, Large +EC$5.
        Shoppers pick them before adding to the cart. The price above is the
        starting price.
      </p>
      <input type="hidden" name="options" value={JSON.stringify(groups)} />
      {error && (
        <p
          role="alert"
          className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-800"
        >
          {error}
        </p>
      )}
      {groups.map((g, i) => (
        <div key={i} className="mb-4 rounded-lg bg-paper p-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-40 flex-1 flex-col gap-1 text-sm font-semibold">
              Group name
              <input
                value={g.name}
                maxLength={NAME_MAX}
                placeholder="Size, Meat, Extras…"
                onChange={(e) => setGroup(i, { name: e.target.value })}
                className="h-11 rounded-lg border border-line bg-white px-3 text-base font-normal"
              />
            </label>
            <button
              type="button"
              onClick={() => setGroups((gs) => gs.filter((_, j) => j !== i))}
              className="min-h-11 text-sm font-semibold text-red-700 underline"
            >
              Remove group
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                checked={g.pick === "one"}
                onChange={() => setGroup(i, { pick: "one" })}
                className="h-5 w-5 accent-night"
              />
              Pick one
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                checked={g.pick === "many"}
                onChange={() => setGroup(i, { pick: "many" })}
                className="h-5 w-5 accent-night"
              />
              Pick any
            </label>
            {g.pick === "many" && (
              <label className="flex min-h-11 items-center gap-2">
                up to
                <input
                  value={g.max}
                  inputMode="numeric"
                  placeholder="all"
                  aria-label={`${g.name || "Group"}: up to how many`}
                  onChange={(e) => setGroup(i, { max: e.target.value })}
                  className="h-11 w-16 rounded-lg border border-line bg-white px-2 text-base"
                />
              </label>
            )}
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={g.required}
                onChange={(e) => setGroup(i, { required: e.target.checked })}
                className="h-5 w-5 accent-night"
              />
              Shopper must choose
            </label>
          </div>
          <ul className="mt-1">
            {g.choices.map((c, k) => (
              <li
                key={k}
                className="flex flex-wrap items-center gap-2 border-t border-line py-2"
              >
                <input
                  value={c.name}
                  maxLength={NAME_MAX}
                  placeholder="Choice, e.g. Large"
                  aria-label={`${g.name || "Group"}: choice ${k + 1} name`}
                  onChange={(e) => setChoice(i, k, { name: e.target.value })}
                  className="h-11 min-w-32 flex-1 rounded-lg border border-line bg-white px-3 text-base"
                />
                <label className="flex items-center gap-1 text-sm">
                  +EC$
                  <input
                    value={c.price}
                    inputMode="decimal"
                    placeholder="0"
                    aria-label={`${c.name || `Choice ${k + 1}`}: extra price`}
                    onChange={(e) => setChoice(i, k, { price: e.target.value })}
                    className="h-11 w-20 rounded-lg border border-line bg-white px-2 text-base"
                  />
                </label>
                <label className="flex min-h-11 items-center gap-1 text-sm">
                  <input
                    type="checkbox"
                    checked={c.inStock}
                    onChange={(e) =>
                      setChoice(i, k, { inStock: e.target.checked })
                    }
                    className="h-5 w-5 accent-night"
                  />
                  In stock
                </label>
                <button
                  type="button"
                  aria-label={`Remove ${c.name || `choice ${k + 1}`}`}
                  onClick={() =>
                    setGroup(i, {
                      choices: g.choices.filter((_, m) => m !== k),
                    })
                  }
                  className="h-11 w-11 rounded-md border border-line bg-white"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          {g.choices.length < MAX_CHOICES && (
            <button
              type="button"
              onClick={() =>
                setGroup(i, { choices: [...g.choices, blankChoice()] })
              }
              className="min-h-11 text-sm font-semibold underline"
            >
              + Add a choice
            </button>
          )}
        </div>
      ))}
      {groups.length < MAX_GROUPS && (
        <button
          type="button"
          onClick={() => setGroups((gs) => [...gs, blankGroup()])}
          className="min-h-11 rounded-lg border border-line bg-white px-4 font-semibold"
        >
          + Add a group of choices
        </button>
      )}
    </fieldset>
  );
}
