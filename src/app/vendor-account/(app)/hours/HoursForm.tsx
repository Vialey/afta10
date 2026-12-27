"use client";

import { startTransition, useActionState, useState } from "react";
import { FormMessage, type FormState } from "@/components/forms";
import type { DeliveryPlan } from "@/lib/delivery";
import { PICKUP_SPOT_MAX } from "@/lib/orderFlow";
import { DAY_NAMES, minutesToTime } from "@/lib/shopHours";
import type { WeeklyHours } from "@/lib/types";
import { saveHours } from "./actions";
import { DeliveryFields } from "./DeliveryFields";

const input = "min-h-11 rounded-lg border border-line bg-white px-2 disabled:bg-paper disabled:text-mute";

export function HoursForm({
  hours,
  offersDelivery,
  offersPickup,
  pickupSpot,
  deliveryPlan,
  deliveryChosen,
}: {
  hours: WeeklyHours;
  offersDelivery: boolean;
  offersPickup: boolean;
  pickupSpot: string | null;
  deliveryPlan: DeliveryPlan;
  deliveryChosen: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveHours, undefined);
  const [always, setAlways] = useState(hours === "always");
  const days = hours === "always" ? Array(7).fill({ open: 20 * 60, close: 27 * 60 }) : hours;
  const [pickup, setPickup] = useState(offersPickup);
  const [delivery, setDelivery] = useState(offersDelivery);
  const [closed, setClosed] = useState<boolean[]>(days.map((d) => d === null));
  const e = state?.fieldErrors ?? {};

  return (
    <form
      // Submitted by hand (not <form action>) so a refused save doesn't clear what the vendor ticked and typed.
      onSubmit={(ev) => {
        ev.preventDefault();
        const data = new FormData(ev.currentTarget);
        startTransition(() => action(data));
      }}
      className="rounded-xl border border-line bg-white p-5"
    >
      <FormMessage state={state?.fieldErrors ? { error: state.error } : state} />

      <h3 className="mb-2 text-lg font-bold">Opening hours</h3>
      <p className="mb-3 text-sm text-mute">You decide your own hours. Shoppers can only order while you&apos;re open. St. Vincent time.</p>
      <label className="mb-3 flex min-h-11 items-center gap-3 font-semibold">
        <input type="checkbox" name="always" checked={always} onChange={(ev) => setAlways(ev.target.checked)} className="h-5 w-5 accent-night" />
        Open 24 hours, every day
      </label>
      {e.always && <p className="mb-3 text-sm text-red-700" role="alert">{e.always}</p>}

      {!always && (
        <fieldset className="mb-4">
          <legend className="sr-only">Hours for each day</legend>
          {DAY_NAMES.map((name, d) => (
            <div key={name} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line py-2">
              <span className="w-24 font-semibold">{name}</span>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name={`closed-${d}`}
                  checked={closed[d]}
                  onChange={(ev) => setClosed((c) => c.map((x, i) => (i === d ? ev.target.checked : x)))}
                  className="h-5 w-5 accent-night"
                />
                Closed
              </label>
              <label className="flex items-center gap-1 text-sm">
                <span className="sr-only">{name} opens at</span>
                <input type="time" name={`open-${d}`} defaultValue={minutesToTime(days[d]?.open ?? 1200)} disabled={closed[d]} className={input} />
              </label>
              <span aria-hidden>to</span>
              <label className="flex items-center gap-1 text-sm">
                <span className="sr-only">{name} closes at</span>
                <input type="time" name={`close-${d}`} defaultValue={minutesToTime(days[d]?.close ?? 1620)} disabled={closed[d]} className={input} />
              </label>
              {e[`day-${d}`] && <p className="w-full text-sm text-red-700" role="alert">{e[`day-${d}`]}</p>}
            </div>
          ))}
          <p className="mt-2 text-sm text-mute">Closing after midnight? Just enter it, e.g. 8:00 PM to 3:00 AM. The same time for both means open around the clock.</p>
        </fieldset>
      )}

      <h3 className="mt-2 mb-2 text-lg font-bold">How shoppers get their order</h3>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="delivery" checked={delivery} onChange={(ev) => setDelivery(ev.target.checked)} className="h-5 w-5 accent-night" />
        Delivery (you deliver to the shopper)
      </label>
      {delivery && <DeliveryFields plan={deliveryPlan} chosen={deliveryChosen} errors={e} />}
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="pickup" checked={pickup} onChange={(ev) => setPickup(ev.target.checked)} className="h-5 w-5 accent-night" />
        Pickup (the shopper collects from you)
      </label>
      {pickup && (
        <div className="mt-2 mb-2 ml-8">
          <label htmlFor="pickupSpot" className="block font-semibold">Pickup spot</label>
          <p id="pickupSpot-help" className="mb-1 text-sm text-mute">
            Where shoppers collect, e.g. “Front counter, next to the Shell station, Arnos Vale. Ring the bell after 10 pm.” Shown only to shoppers whose pickup order
            you&apos;ve accepted. You don&apos;t have to give your home address.
          </p>
          <textarea
            id="pickupSpot"
            name="pickupSpot"
            defaultValue={pickupSpot ?? ""}
            maxLength={PICKUP_SPOT_MAX}
            rows={2}
            aria-describedby="pickupSpot-help"
            aria-invalid={e.pickupSpot ? true : undefined}
            className="w-full rounded-lg border border-line bg-white p-2"
          />
          {e.pickupSpot && <p className="text-sm text-red-700" role="alert">{e.pickupSpot}</p>}
        </div>
      )}
      {e.offers && <p className="mb-2 text-sm text-red-700" role="alert">{e.offers}</p>}

      <button disabled={pending} className="mt-4 min-h-12 rounded-lg bg-sun px-5 font-semibold text-night hover:bg-sun-dark disabled:opacity-60">
        {pending ? "Saving…" : "Save hours and options"}
      </button>
    </form>
  );
}
