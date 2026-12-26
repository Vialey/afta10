"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AuthCard, Field, FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { signupCustomer } from "../actions";

export default function CustomerSignup() {
  const [state, action] = useActionState<FormState, FormData>(signupCustomer, undefined);
  const e = state?.fieldErrors ?? {};
  const v = state?.values ?? {};
  return (
    <AuthCard badge="Shopper account" title="Create your Afta 10 account">
      <p className="mb-5 text-mute">Order food, groceries and more from vendors open late. We&apos;ll email you a code to confirm your address.</p>
      <FormMessage state={state?.fieldErrors ? { error: state.error } : state} />
      <form action={action}>
        <Field label="Your name" name="name" autoComplete="name" defaultValue={v.name} error={e.name} hint="First and last name. Vendors only ever see your first name." required />
        <Field label="Email address" name="email" type="email" autoComplete="email" defaultValue={v.email} error={e.email} required />
        <Field label="Password" name="password" type="password" autoComplete="new-password" error={e.password} hint="At least 10 characters, with letters and at least one number." required />
        <Field label="Password again" name="confirm" type="password" autoComplete="new-password" error={e.confirm} required />
        <label className="mb-1 flex min-h-11 items-start gap-3 text-sm">
          <input type="checkbox" name="agree" className="mt-0.5 h-5 w-5 accent-night" aria-describedby={e.agree ? "agree-err" : undefined} />
          <span>
            I agree to the Afta 10{" "}
            <Link href="/terms" target="_blank" className="underline">terms of use</Link> and have read the{" "}
            <Link href="/privacy" target="_blank" className="underline">privacy notice</Link>.
          </span>
        </label>
        {e.agree && <p id="agree-err" className="mb-3 text-sm text-red-700">{e.agree}</p>}
        <SubmitButton className="mt-3 w-full">Create account</SubmitButton>
      </form>
      <p className="mt-5 text-center text-sm">
        Already have an account? <Link href="/account/login" className="font-semibold underline">Sign in</Link>
      </p>
    </AuthCard>
  );
}
