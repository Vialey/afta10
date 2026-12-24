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
        <div className="h-14 w-14 overflow-hidden rounded-full bg-white/20">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo && <img src={logo} alt="" className="h-full w-full object-cover" />}
        </div>
        <div>
          <p className="font-bold">Banner preview</p>
          <p className="text-sm text-white/80">Product backgrounds use the lighter shade:</p>
        </div>
        <span className="ml-auto h-10 w-16 rounded-lg" style={{ background: s.tint }} aria-hidden="true" />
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
