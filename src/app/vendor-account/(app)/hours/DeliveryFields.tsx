"use client";

// The "Where you deliver" part of the shop's Hours & delivery form. Rules in src/lib/delivery.ts.
import { useState } from "react";
import { GRENADINES_AREAS, MAINLAND_AREAS, PARISH_AREAS } from "@/lib/areas";
import { LATE_UNTIL_HOUR, centsToBox, type DeliveryPlan } from "@/lib/delivery";

const money = "h-11 w-24 rounded-lg border border-line bg-white px-2 text-right";

function MoneyBox({ id, name, defaultValue, label, error, disabled }: { id: string; name: string; defaultValue: string; label: string; error?: string; disabled?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-hidden className="text-sm text-mute">EC$</span>
      <input
        id={id}
        name={name}
        inputMode="decimal"
        defaultValue={defaultValue}
        disabled={disabled}
        aria-label={label}
        aria-invalid={error ? true : undefined}
        className={`${money} ${error ? "border-red-500" : ""} disabled:bg-paper disabled:text-mute`}
      />
    </span>
  );
}

export function DeliveryFields({ plan, chosen, errors }: { plan: DeliveryPlan; chosen: boolean; errors: Record<string, string | undefined> }) {
  const [mode, setMode] = useState(plan.everywhereCents === null ? "areas" : "everywhere");
  const [ticked, setTicked] = useState<Set<string>>(() => new Set(Object.keys(plan.fees)));
  // A new area starts with the shop's most common fee, so ticking many areas needs little typing.
  const usual = plan.everywhereCents ?? Object.values(plan.fees)[0] ?? 500;
  const toggle = (a: string, on: boolean) => setTicked((t) => (on ? new Set(t).add(a) : new Set([...t].filter((x) => x !== a))));

  const areaRow = (a: string) => (
    <div key={a} className="flex min-h-11 items-center justify-between gap-2 border-t border-line py-1">
      <label className="flex min-h-11 flex-1 items-center gap-3">
        <input type="checkbox" name="area" value={a} checked={ticked.has(a)} onChange={(ev) => toggle(a, ev.target.checked)} className="h-5 w-5 accent-night" />
        {a}
      </label>
      {ticked.has(a) && <MoneyBox id={`fee-${a}`} name={`fee-${a}`} defaultValue={centsToBox(plan.fees[a] ?? usual)} label={`Delivery fee to ${a}`} error={errors[`fee-${a}`]} />}
    </div>
  );
  const feeErrors = Object.entries(errors).filter(([k, v]) => k.startsWith("fee-") && v);

  return (
    <fieldset className="mt-2 mb-2 ml-8">
      <legend className="font-semibold">Where you deliver, and your fee</legend>
      {!chosen && (
        <p className="my-2 rounded-lg bg-cream p-3 text-sm">
          You haven&apos;t chosen yet, so for now you deliver <b>everywhere</b> for the standard fee. Choose your areas and fees below and save.
        </p>
      )}
      <p className="mb-2 text-sm text-mute">The delivery fee is yours. Shoppers see it before they order, and only areas you choose can order delivery.</p>
      <label className="flex min-h-11 items-center gap-3">
        <input type="radio" name="deliveryMode" value="everywhere" checked={mode === "everywhere"} onChange={() => setMode("everywhere")} className="h-5 w-5 accent-night" />
        Everywhere, one fee
      </label>
      {mode === "everywhere" && (
        <div className="mb-2 ml-8">
          <MoneyBox id="everywhere" name="everywhere" defaultValue={centsToBox(plan.everywhereCents ?? usual)} label="Delivery fee for every area" error={errors.everywhere} />
          {errors.everywhere && <p className="text-sm text-red-700" role="alert">{errors.everywhere}</p>}
        </div>
      )}
      <label className="flex min-h-11 items-center gap-3">
        <input type="radio" name="deliveryMode" value="areas" checked={mode === "areas"} onChange={() => setMode("areas")} className="h-5 w-5 accent-night" />
        Only the areas I choose, with a fee for each
      </label>
      {mode === "areas" && (
        <div className="mb-2 ml-8">
          {errors.areas && <p className="text-sm text-red-700" role="alert">{errors.areas}</p>}
          {feeErrors.map(([k, msg]) => (
            <p key={k} className="text-sm text-red-700" role="alert">{msg}</p>
          ))}
          <p className="mt-1 text-sm font-bold text-mute">St. Vincent</p>
          {MAINLAND_AREAS.map(areaRow)}
          <p className="mt-3 text-sm font-bold text-mute">The Grenadines</p>
          {GRENADINES_AREAS.map(areaRow)}
          <p className="mt-3 text-sm font-bold text-mute">Whole parish</p>
          <p className="text-xs text-mute">For shoppers whose town isn&apos;t on the list.</p>
          {PARISH_AREAS.map(areaRow)}
          <p className="mt-1 text-sm text-mute">{ticked.size} area{ticked.size === 1 ? "" : "s"} ticked. Enter 0 for free delivery.</p>
        </div>
      )}

      <div className="mt-3 flex flex-col gap-3">
        <div>
          <label htmlFor="minOrder" className="block font-semibold">Smallest order you deliver (optional)</label>
          <p className="mb-1 text-sm text-mute">Items total before fees. Leave empty for no minimum. Pickup orders have no minimum.</p>
          <MoneyBox id="minOrder" name="minOrder" defaultValue={centsToBox(plan.minOrderCents, true)} label="Smallest order you deliver" error={errors.minOrder} />
          {errors.minOrder && <p className="text-sm text-red-700" role="alert">{errors.minOrder}</p>}
        </div>
        <div>
          <label htmlFor="lateExtra" className="block font-semibold">Extra after midnight (optional)</label>
          <p className="mb-1 text-sm text-mute">Added to the delivery fee from midnight to {LATE_UNTIL_HOUR} a.m. Leave empty for none.</p>
          <MoneyBox id="lateExtra" name="lateExtra" defaultValue={centsToBox(plan.lateExtraCents, true)} label="Extra after midnight" error={errors.lateExtra} />
          {errors.lateExtra && <p className="text-sm text-red-700" role="alert">{errors.lateExtra}</p>}
        </div>
      </div>
    </fieldset>
  );
}
