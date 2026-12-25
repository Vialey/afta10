"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import { useFormStatus } from "react-dom";

export type FormState =
  | {
      error?: string;
      fieldErrors?: Record<string, string | undefined>;
      notice?: string;
      devCode?: string;
      /** What the person typed, sent back so an error doesn't wipe the form (never passwords). */
      values?: Record<string, string>;
    }
  | undefined;

export function Field({
  label,
  name,
  error,
  hint,
  id: customId,
  ...props
}: { label: string; name: string; error?: string; hint?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  // Pass an id when the same field name appears more than once on a page.
  const id = customId ?? `f-${name}`;
  return (
    <div className="mb-4 flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        name={name}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        className={`h-12 rounded-lg border bg-white px-3 text-base ${error ? "border-red-500" : "border-line"}`}
        {...props}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-mute">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={`min-h-12 rounded-lg bg-sun px-5 font-semibold text-night hover:bg-sun-dark disabled:opacity-60 ${className}`}>
      {pending ? "Please wait…" : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <>
      {state.error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state.notice && (
        <p role="status" className="mb-4 rounded-lg bg-ok-bg p-3 text-sm text-ok">
          {state.notice}
        </p>
      )}
    </>
  );
}

/** Centred card used by sign-in and sign-up pages, with a clear account-type label. */
export function AuthCard({ badge, title, children }: { badge: string; title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-line bg-white p-6 sm:p-8">
      <span className="inline-block rounded-full bg-night px-3 py-1 text-xs font-bold tracking-wide text-sun uppercase">{badge}</span>
      <h1 className="mt-3 mb-5 text-2xl font-extrabold">{title}</h1>
      {children}
    </div>
  );
}
