"use client";

// "Forgot password?" and "Change password" forms, shared by the vendor account and the admin area.
import { useActionState } from "react";
import { AuthCard, Field, FormMessage, SubmitButton, type FormState } from "@/components/forms";

type Action = (state: FormState, form: FormData) => Promise<FormState>;
const HINT = "At least 10 characters, with letters and at least one number.";

export function ForgotPasswordForm({ badge, loginHref, request, reset }: { badge: string; loginHref: string; request: Action; reset: Action }) {
  const [sent, ask] = useActionState<FormState, FormData>(request, undefined);
  const [state, finish] = useActionState<FormState, FormData>(reset, undefined);
  const email = sent?.values?.email;

  if (!email)
    return (
      <AuthCard badge={badge} title="Forgot your password?">
        <p className="mb-5 text-mute">Enter the email address you sign in with. We&apos;ll email you a code to choose a new password.</p>
        <FormMessage state={sent} />
        <form action={ask}>
          <Field label="Email address" name="email" type="email" autoComplete="email" required />
          <SubmitButton className="w-full">Email me a code</SubmitButton>
        </form>
        <p className="mt-5 text-center text-sm">
          <a href={loginHref} className="font-semibold underline">Back to sign in</a>
        </p>
      </AuthCard>
    );

  return (
    <AuthCard badge={badge} title="Choose a new password">
      <p role="status" className="mb-4 rounded-lg bg-ok-bg p-3 text-sm text-ok">
        {sent?.notice} (Email entered: <b>{email}</b>)
      </p>
      {sent?.devCode && (
        <p className="mb-4 rounded-lg bg-cream p-3 text-sm">
          Test build: no email is really sent. Your code is <b>{sent.devCode}</b>.
        </p>
      )}
      <FormMessage state={state?.error ? { error: state.error } : undefined} />
      <form action={finish}>
        <input type="hidden" name="email" value={email} />
        <Field label="Code from the email" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
        <Field label="New password" name="password" type="password" autoComplete="new-password" hint={HINT} required />
        <Field label="New password again" name="confirm" type="password" autoComplete="new-password" error={state?.fieldErrors?.confirm} required />
        <SubmitButton className="w-full">Save new password</SubmitButton>
      </form>
      <div className="mt-4 flex flex-wrap justify-center gap-x-5 text-sm">
        <form action={ask}>
          <input type="hidden" name="email" value={email} />
          <button className="min-h-11 font-semibold underline">Send a new code</button>
        </form>
        <a href="" className="inline-flex min-h-11 items-center font-semibold underline">Use a different email</a>
      </div>
    </AuthCard>
  );
}

export function ChangePasswordForm({ action, forced = false }: { action: Action; forced?: boolean }) {
  const [state, change] = useActionState<FormState, FormData>(action, undefined);
  return (
    <form action={change} className="max-w-md">
      <FormMessage state={state?.fieldErrors ? undefined : state} />
      <Field
        label={forced ? "Temporary password (the one you were given)" : "Current password"}
        name="current"
        type="password"
        autoComplete="current-password"
        error={state?.fieldErrors?.current}
        required
      />
      <Field label="New password" name="password" type="password" autoComplete="new-password" hint={HINT} error={state?.fieldErrors?.password} required />
      <Field label="New password again" name="confirm" type="password" autoComplete="new-password" error={state?.fieldErrors?.confirm} required />
      <SubmitButton className="w-full">{forced ? "Save my password" : "Change password"}</SubmitButton>
      <p className="mt-3 text-sm text-mute">Every other device signed in to your account will be signed out, and we&apos;ll email you to confirm.</p>
    </form>
  );
}
