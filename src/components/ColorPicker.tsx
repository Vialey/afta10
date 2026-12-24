"use client";

import { useState } from "react";
import { PALETTE } from "@/lib/palette";

/** Swatch radio buttons. `allowStore` adds "Use my store colour" as the first option. */
export function ColorPicker({ name, defaultValue, allowStore, storeColor, onChange }: {
  name: string;
  defaultValue: string;
  allowStore?: boolean;
  storeColor?: string;
  onChange?: (key: string) => void;
}) {
  const [value, setValue] = useState(defaultValue);
  const options = [...(allowStore ? [{ key: "store", name: "Use my store colour", tint: PALETTE.find((p) => p.key === storeColor)?.tint ?? PALETTE[0].tint, accent: "" }] : []), ...PALETTE];
  return (
    <fieldset className="mb-4">
      <legend className="mb-2 text-sm font-semibold">Background colour</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.key}
            className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-sun ${
              value === o.key ? "border-night bg-night text-cream" : "border-line bg-white"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o.key}
              checked={value === o.key}
              onChange={() => {
                setValue(o.key);
                onChange?.(o.key);
              }}
              className="sr-only"
            />
            <span className="h-6 w-6 rounded-full border border-black/10" style={{ background: o.tint }} aria-hidden="true">
              {o.accent && <span className="m-1.5 block h-3 w-3 rounded-full" style={{ background: o.accent }} />}
            </span>
            {o.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
