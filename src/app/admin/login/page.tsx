"use client";

import { useActionState } from "react";
import { AuthCard, Field, FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { loginStaff } from "../actions";

export default function StaffLogin() {
  const [state, action] = useActionState<FormState, FormData>(loginStaff, undefined);
  return (
    <AuthCard badge="Master & staff" title="Afta 10 administration">
      <p className="mb-5 text-mute">For the master account and Afta 10 staff only. Vendors sign in from “Sell on Afta 10”.</p>
      <FormMessage state={state} />
      <form action={action}>
        <Field label="Email address" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <SubmitButton className="w-full">Sign in</SubmitButton>
      </form>
    </AuthCard>
  );
}
