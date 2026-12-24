"use client";

import { useActionState } from "react";
import { AuthCard, Field, FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { resendCode, verifyEmail } from "../actions";

export function VerifyForm({ email }: { email: string }) {
  const [state, action] = useActionState<FormState, FormData>(verifyEmail, undefined);
  const [resent, resend] = useActionState<FormState, FormData>(resendCode, undefined);
  return (
    <AuthCard badge="Vendor account" title="Check your email">
      <p className="mb-5 text-mute">
        We sent a 6-digit code to <b className="text-ink">{email}</b>. Enter it to confirm this email is yours.
      </p>
      <FormMessage state={state} />
      <FormMessage state={resent} />
      {process.env.NODE_ENV !== "production" && (
        <p className="mb-4 rounded-lg bg-cream p-3 text-sm">
          Development build: no email is really sent. {resent?.devCode ? <>Your new code is <b>{resent.devCode}</b>.</> : "The code is printed in the terminal running the app, or press “Send a new code”."}
        </p>
      )}
      <form action={action}>
        <Field label="Code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
        <SubmitButton className="w-full">Confirm email</SubmitButton>
      </form>
      <form action={resend} className="mt-3 text-center">
        <button className="min-h-11 text-sm font-semibold underline">Send a new code</button>
      </form>
    </AuthCard>
  );
}
