"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { useStore } from "@/store/AppStore";
import { AreaSelect } from "@/components/AreaSelect";
import { deleteAddress, makeDefaultAddress, saveAddress, saveCustomerDetails } from "./actions";

export function DetailsForm({ name, phone }: { name: string; phone: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(saveCustomerDetails, undefined);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action}>
      <FormMessage state={state?.fieldErrors ? undefined : state} />
      <Field label="Your name" name="name" autoComplete="name" defaultValue={state?.values?.name ?? name} error={e.name} hint="Vendors only see your first name." required />
      <Field
        label="Mobile number (optional)"
        name="phone"
        type="tel"
        autoComplete="tel"
        defaultValue={state?.values?.phone ?? phone ?? ""}
        error={e.phone}
        hint="So a vendor or driver can reach you about an order through Afta 10. Text-message checks are coming later."
      />
      <SubmitButton>Save details</SubmitButton>
    </form>
  );
}

type Address = { id: string; label: string; line: string; area: string; notes: string | null; isDefault: boolean };

function AddressForm({ address, onDoneLabel }: { address?: Address; onDoneLabel: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveAddress, undefined);
  const e = state?.fieldErrors ?? {};
  const v = state?.values ?? {};
  const key = address?.id ?? "new";
  return (
    <form action={action} className="mt-3">
      <FormMessage state={state?.fieldErrors ? { error: state.error } : state} />
      {address && <input type="hidden" name="id" value={address.id} />}
      <Field id={`label-${key}`} label="Name for this address" name="label" placeholder="Home, Work…" defaultValue={v.label ?? address?.label ?? ""} error={e.label} />
      <Field id={`line-${key}`} label="Street, house or building" name="line" autoComplete="street-address" defaultValue={v.line ?? address?.line ?? ""} error={e.line} required />
      <AreaSelect id={`area-${key}`} label="Town or district" defaultValue={v.area ?? address?.area ?? ""} error={e.area} hint="Shops choose which areas they deliver to. Not listed? Choose the nearest one." />
      <Field id={`notes-${key}`} label="Directions for the driver (optional)" name="notes" placeholder="e.g. Blue gate opposite the church" defaultValue={v.notes ?? address?.notes ?? ""} error={e.notes} />
      <SubmitButton>{onDoneLabel}</SubmitButton>
    </form>
  );
}

export function AddressBook({ addresses }: { addresses: Address[] }) {
  return (
    <div>
      {addresses.length === 0 && <p className="mb-3 text-mute">No addresses yet. Add one for faster checkout when delivery starts.</p>}
      <ul className="mb-4 flex flex-col gap-3">
        {addresses.map((a) => (
          <li key={a.id} className="rounded-lg border border-line p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <b>{a.label}</b>
                {a.isDefault && <span className="ml-2 rounded-full bg-ok-bg px-2 py-0.5 text-xs font-semibold text-ok">Default</span>}
                <span className="block">{a.line}, {a.area}</span>
                {a.notes && <span className="block text-sm text-mute">{a.notes}</span>}
              </div>
              <div className="flex flex-wrap gap-2 text-sm">
                {!a.isDefault && (
                  <form action={makeDefaultAddress}>
                    <input type="hidden" name="id" value={a.id} />
                    <button className="min-h-11 rounded-lg border border-line px-3 font-semibold hover:bg-paper">Make default</button>
                  </form>
                )}
                <form action={deleteAddress}>
                  <input type="hidden" name="id" value={a.id} />
                  <button className="min-h-11 rounded-lg border border-line px-3 font-semibold text-red-700 hover:bg-red-50" aria-label={`Delete address ${a.label}`}>Delete</button>
                </form>
              </div>
            </div>
            <details className="mt-2">
              <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold underline">Edit</summary>
              <AddressForm address={a} onDoneLabel="Save changes" />
            </details>
          </li>
        ))}
      </ul>
      <details open={addresses.length === 0}>
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-night px-4 font-semibold text-cream">Add an address</summary>
        <AddressForm onDoneLabel="Save address" />
      </details>
    </div>
  );
}

/** The browser-only Plus switch from the demo shop (it changes the demo cart's delivery fee). Real billing comes later. */
export function PlusDemo() {
  const { state, patch } = useStore();
  return (
    <button
      onClick={() => patch({ plus: !state.plus })}
      className={`min-h-11 rounded-lg px-5 font-semibold ${state.plus ? "border border-line" : "bg-sun text-night hover:bg-sun-dark"}`}
    >
      {state.plus ? "Turn off Plus (test)" : "Try Plus in the test shop"}
    </button>
  );
}
