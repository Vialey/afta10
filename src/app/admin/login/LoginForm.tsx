"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AuthCard, Field, FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { loginStaff } from "../actions";

export function LoginForm({ resetDone, testReset = false }: { resetDone: boolean; testReset?: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(loginStaff, undefined);
  return (
    <AuthCard badge="Master & staff" title="Afta 10 administration">
      <p className="mb-5 text-mute">For the master account and Afta 10 staff only. Vendors sign in from “Sell on Afta 10”.</p>
      {testReset && !state && (
        <p role="status" className="mb-4 rounded-lg bg-ok-bg p-3 text-sm text-ok">
          Test data reset. The demo accounts are back; sign in again.
        </p>
      )}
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
        <Link href="/admin/forgot" className="inline-flex min-h-11 items-center font-semibold underline">Forgot password?</Link>
      </p>
    </AuthCard>
  );
}
