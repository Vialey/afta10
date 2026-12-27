"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  AuthCard,
  Field,
  FormMessage,
  SubmitButton,
  type FormState,
} from "@/components/forms";
import { signupVendor } from "../actions";

export default function VendorSignup() {
  const [state, action] = useActionState<FormState, FormData>(
    signupVendor,
    undefined,
  );
  const e = state?.fieldErrors ?? {};
  const v = state?.values ?? {};
  return (
    <AuthCard badge="Vendor account" title="Sell on Afta 10">
      <p className="mb-5 text-mute">
        Create your vendor account. Each email address can only have one
        account. New here? Read the{" "}
        <Link href="/help/shops" className="font-semibold underline">shop guide</Link> first.
      </p>
      <FormMessage state={state} />
      <form action={action} noValidate>
        <fieldset className="mb-2">
          <legend className="mb-3 text-sm font-bold tracking-wide text-mute uppercase">
            You
          </legend>
          <Field
            label="Email address"
            name="email"
            defaultValue={v.email}
            type="email"
            autoComplete="email"
            required
            error={e.email}
          />
          <Field
            label="Full name, exactly as on your ID or passport"
            name="legalName"
            defaultValue={v.legalName}
            autoComplete="name"
            required
            error={e.legalName}
            hint="This must match the ID you show when your account is checked."
          />
          <Field
            label="Date of birth"
            name="dateOfBirth"
            defaultValue={v.dateOfBirth}
            type="date"
            required
            error={e.dateOfBirth}
            hint="You must be 18 or older."
          />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            error={e.password}
            hint="At least 10 characters, with letters and a number."
          />
          <Field
            label="Confirm password"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
            error={e.confirm}
          />
        </fieldset>
        <fieldset className="mb-2">
          <legend className="mb-3 text-sm font-bold tracking-wide text-mute uppercase">
            Your business
          </legend>
          <Field
            label="Business name"
            name="businessName"
            defaultValue={v.businessName}
            required
            error={e.businessName}
          />
          <Field
            label="Street address where the business operates"
            name="addressLine"
            defaultValue={v.addressLine}
            autoComplete="street-address"
            required
            error={e.addressLine}
            hint="Kept private. Customers only see your town or district."
          />
          <Field
            label="Town or district"
            name="area"
            defaultValue={v.area}
            placeholder="e.g. Kingstown, Calliaqua, Georgetown"
            required
            error={e.area}
          />
        </fieldset>
        <label className="mb-1 flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="agree"
            className="mt-1 h-5 w-5 accent-night"
          />
          <span>
            I agree to the Afta 10{" "}
            <Link href="/terms" target="_blank" className="underline">terms of use</Link> (including the rules for shops and keeping all customer contact inside
            Afta 10) and have read the{" "}
            <Link href="/privacy" target="_blank" className="underline">privacy notice</Link>.
          </span>
        </label>
        {e.agree && <p className="mb-3 text-sm text-red-700">{e.agree}</p>}
        <SubmitButton className="mt-4 w-full">
          Create vendor account
        </SubmitButton>
      </form>
      <p className="mt-5 text-center text-sm">
        Already selling?{" "}
        <Link href="/vendor-account/login" className="font-semibold underline">
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
