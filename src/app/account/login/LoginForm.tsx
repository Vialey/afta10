"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AuthCard, Field, FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { loginCustomer } from "../actions";

export function LoginForm({ resetDone, next }: { resetDone: boolean; next: string }) {
  const [state, action] = useActionState<FormState, FormData>(loginCustomer, undefined);
  return (
    <AuthCard badge="Shopper account" title="Sign in to Afta 10">
      {resetDone && !state && (
        <p role="status" className="mb-4 rounded-lg bg-ok-bg p-3 text-sm text-ok">
          Your password has been changed. Sign in with your new password.
        </p>
      )}
      <FormMessage state={state} />
      {next === "/checkout" && !state && <p className="mb-4 text-mute">Sign in to place your order. Your cart is saved.</p>}
      <form action={action}>
        <input type="hidden" name="next" value={next} />
        <Field label="Email address" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <SubmitButton className="w-full">Sign in</SubmitButton>
      </form>
      <p className="mt-4 text-center text-sm">
        <Link href="/account/forgot" className="inline-flex min-h-11 items-center font-semibold underline">Forgot password?</Link>
      </p>
      <p className="mt-3 text-center text-sm">
        New to Afta 10? <Link href="/account/signup" className="font-semibold underline">Create an account</Link>
      </p>
      <p className="mt-5 border-t border-line pt-4 text-center text-sm text-mute">
        Selling on Afta 10? <Link href="/vendor-account/login" className="font-semibold underline">Vendor sign-in</Link>
      </p>
    </AuthCard>
  );
}
