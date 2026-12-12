"use client";

import Link from "next/link";
import { useStore } from "@/store/AppStore";

export default function AccountPage() {
  const { state, patch } = useStore();
  const rows: [string, string, boolean][] = [
    ["Google account", state.user?.email ?? "Not linked", !!state.user],
    ["Mobile number", state.phone ? "Verified" : "Not verified", !!state.phone],
    ["ID check", state.kyc?.status === "verified" ? `Verified (${state.kyc.nameOnId})` : "Needed before first card payment", state.kyc?.status === "verified"],
    ["Saved card", state.card ? `${state.card.brand} ending ${state.card.last4}` : "None", !!state.card],
  ];

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-3xl font-extrabold">{state.user ? state.user.name : "Your account"}</h1>
      {!state.user && (
        <p className="mb-4 rounded-xl bg-cream p-4">
          You&apos;ll be asked to sign in at checkout. <Link href="/" className="font-semibold underline">Start shopping</Link>
        </p>
      )}
      <section className="mb-4 rounded-xl border border-line bg-white p-5">
        <h2 className="mb-3 text-lg font-bold">Sign-in and safety</h2>
        {rows.map(([label, value, ok]) => (
          <div key={label} className="flex justify-between gap-4 border-t border-line py-2.5">
            <span>{label}</span>
            <b className={ok ? "text-ok" : "text-mute"}>{value}</b>
          </div>
        ))}
      </section>
      <section className="rounded-xl border border-line bg-white p-5">
        <h2 className="text-lg font-bold">Afta 10 Plus</h2>
        <p className="mt-1 mb-4 text-mute">EC$ 5 a month. No delivery fee on any order. Cancel any time. (Price to be confirmed.)</p>
        <button
          onClick={() => patch({ plus: !state.plus })}
          className={`min-h-11 rounded-lg px-5 font-semibold ${state.plus ? "border border-line" : "bg-sun text-night hover:bg-sun-dark"}`}
        >
          {state.plus ? "Cancel Plus" : "Start Plus, first month free"}
        </button>
      </section>
    </div>
  );
}
