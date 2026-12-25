"use client";

// "Check your email" step after sign-up, shared by vendor and shopper accounts.
import { useActionState } from "react";
import { AuthCard, Field, FormMessage, SubmitButton, type FormState } from "@/components/forms";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

export function VerifyCodeForm({ badge, email, demo, unsent, verify, resend }: { badge: string; email: string; demo: boolean; unsent?: boolean; verify: Action; resend: Action }) {
  const [state, action] = useActionState<FormState, FormData>(verify, undefined);
  const [resent, again] = useActionState<FormState, FormData>(resend, undefined);
  return (
    <AuthCard badge={badge} title="Check your email">
      {unsent && !resent ? (
        <p className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">
          We couldn&apos;t send the code to <b>{email}</b> just now. Press “Send a new code” to try again.
        </p>
      ) : (
        <p className="mb-5 text-mute">
          We sent a 6-digit code to <b className="text-ink">{email}</b>. Enter it to confirm this email is yours. It can take a
          minute to arrive; check your spam folder too.
        </p>
      )}
      <FormMessage state={state} />
      <FormMessage state={resent} />
      {demo && (
        <p className="mb-4 rounded-lg bg-cream p-3 text-sm">
          Test build: no email is really sent. {resent?.devCode ? <>Your code is <b>{resent.devCode}</b>.</> : "Press “Send a new code” and it will appear here."}
        </p>
      )}
      <form action={action}>
        <Field label="Code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
        <SubmitButton className="w-full">Confirm email</SubmitButton>
      </form>
      <form action={again} className="mt-3 text-center">
        <button className="min-h-11 text-sm font-semibold underline">Send a new code</button>
      </form>
    </AuthCard>
  );
}
