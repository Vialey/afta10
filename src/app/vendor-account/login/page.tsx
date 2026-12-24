"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AuthCard, Field, FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { loginVendor } from "../actions";

export default function VendorLogin() {
  const [state, action] = useActionState<FormState, FormData>(loginVendor, undefined);
  return (
    <AuthCard badge="Vendor account" title="Sign in to your store">
      <FormMessage state={state} />
      <form action={action}>
        <Field label="Email address" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <SubmitButton className="w-full">Sign in</SubmitButton>
      </form>
      <p className="mt-5 text-center text-sm">
        New to Afta 10? <Link href="/vendor-account/signup" className="font-semibold underline">Create a vendor account</Link>
      </p>
    </AuthCard>
  );
}
