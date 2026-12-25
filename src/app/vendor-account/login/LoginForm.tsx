"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AuthCard, Field, FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { loginVendor } from "../actions";

export function LoginForm({ resetDone }: { resetDone: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(loginVendor, undefined);
  return (
    <AuthCard badge="Vendor account" title="Sign in to your store">
      {resetDone && !state && (
        <p role="status" className="mb-4 rounded-lg bg-ok-bg p-3 text-sm text-ok">
          Your password has been changed. Sign in with your new password.
        </p>
      )}
      <FormMessage state={state} />
      <form action={action}>
        <Field label="Email address" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <SubmitButton className="w-full">Sign in</SubmitButton>
      </form>
      <p className="mt-4 text-center text-sm">
        <Link href="/vendor-account/forgot" className="inline-flex min-h-11 items-center font-semibold underline">Forgot password?</Link>
      </p>
      <p className="mt-5 text-center text-sm">
        New to Afta 10? <Link href="/vendor-account/signup" className="font-semibold underline">Create a vendor account</Link>
      </p>
    </AuthCard>
  );
}
