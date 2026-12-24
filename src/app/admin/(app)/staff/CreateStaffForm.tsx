"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { PERMISSION_LABELS } from "@/lib/auth/permissions";
import { createAdmin } from "../../actions";

export function CreateStaffForm() {
  const [state, action] = useActionState<FormState, FormData>(createAdmin, undefined);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} className="rounded-xl border border-line bg-white p-5 lg:sticky lg:top-40">
      <h2 className="mb-3 text-lg font-bold">Add a staff account</h2>
      <FormMessage state={state} />
      <Field label="Email address" name="email" type="email" required error={e.email} />
      <Field label="Full name as on their ID" name="legalName" required error={e.legalName} />
      <Field label="Temporary password" name="password" type="text" autoComplete="off" required error={e.password} hint="At least 10 characters with a number. Give it to them in person." />
      <fieldset className="mb-4 flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">Permissions</legend>
        {Object.entries(PERMISSION_LABELS).map(([key, { label }]) => (
          <label key={key} className="flex items-center gap-3 text-sm">
            <input type="checkbox" name={key} className="h-5 w-5 accent-night" />
            {label}
          </label>
        ))}
      </fieldset>
      <SubmitButton className="w-full">Create staff account</SubmitButton>
    </form>
  );
}
