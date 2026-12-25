"use client";

import { useActionState, useState } from "react";
import { ColorPicker } from "@/components/ColorPicker";
import { FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { swatch } from "@/lib/palette";
import { updateStore } from "../../actions";

export function StoreLookForm({ storeColor, logoPath }: { storeColor: string; logoPath: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(updateStore, undefined);
  const [color, setColor] = useState(storeColor);
  const [logo, setLogo] = useState(logoPath);
  const s = swatch(color);
  return (
    <form action={action} className="rounded-xl border border-line bg-white p-5">
      <FormMessage state={state} />
      <div className="mb-5 flex items-center gap-4 rounded-xl p-4 text-white" style={{ background: s.accent }}>
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-white/20">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo && <img src={logo} alt="" className="h-full w-full object-cover" />}
        </div>
        <div>
          <p className="font-bold">Banner preview</p>
          <p className="text-sm text-white/80">Your product cards get the lighter shade, shown on the right.</p>
        </div>
        {/* A tiny product card: the lighter shade sits behind the product photo. */}
        <div className="ml-auto w-24 shrink-0 overflow-hidden rounded-lg bg-white shadow-sm" aria-hidden="true">
          <div className="grid h-12 place-items-center" style={{ background: s.tint }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={s.accent} strokeWidth="1.8">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <circle cx="9" cy="10" r="1.6" />
              <path d="M4 17l5-4 4 3 3-2 4 3" />
            </svg>
          </div>
          <p className="px-2 py-1 text-xs font-semibold text-night">Product card</p>
        </div>
      </div>
      <ColorPicker name="storeColor" defaultValue={storeColor} onChange={setColor} />
      <div className="mb-5 flex flex-col gap-1">
        <label htmlFor="f-logo" className="text-sm font-semibold">Store logo or photo (optional)</label>
        <input
          id="f-logo"
          name="logo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="text-sm"
          onChange={(ev) => {
            const f = ev.target.files?.[0];
            if (f) setLogo(URL.createObjectURL(f));
          }}
        />
        {state?.fieldErrors?.logo && <p className="text-sm text-red-700">{state.fieldErrors.logo}</p>}
      </div>
      <SubmitButton>Save store look</SubmitButton>
    </form>
  );
}
