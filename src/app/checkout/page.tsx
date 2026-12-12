"use client";

// Checkout runs the safety steps in order, skipping any already done:
// 1 sign in → 2 verify phone → 3 save card (token only) → 4 ID check (once per person) → 5 pay.
// A card cannot be charged until the ID is verified AND the ID name matches the card name.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { getVendor } from "@/lib/data";
import { splitAndPrice } from "@/lib/fees";
import { formatEC } from "@/lib/money";
import { kyc, namesMatch, payments, sms, type IdType } from "@/lib/providers";
import type { Order } from "@/lib/types";
import { useNow, useStore } from "@/store/AppStore";

const STEPS = ["Sign in", "Phone", "Card", "ID check", "Pay"];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="mb-3 flex flex-col gap-1 text-sm font-semibold">
      {label}
      {children}
    </label>
  );
}
const input = "h-12 rounded-lg border border-line px-3 text-base font-normal";

export default function CheckoutPage() {
  const router = useRouter();
  const now = useNow();
  const { state, patch } = useStore();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const step = !state.user ? 0 : !state.phone ? 1 : !state.card ? 2 : state.kyc?.status !== "verified" ? 3 : 4;
  const orders = splitAndPrice(state.cart, state.fulfilment, state.plus, now ?? new Date());
  const total = orders.reduce((s, o) => s + o.totalCents, 0);

  if (!state.cart.length)
    return (
      <p className="mx-auto max-w-lg rounded-xl border border-line bg-white p-8 text-center">
        Your cart is empty. <Link href="/" className="font-semibold underline">Go shopping</Link>
      </p>
    );

  const run = async (e: FormEvent<HTMLFormElement>, fn: (f: FormData) => Promise<string | void>) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const msg = await fn(new FormData(e.currentTarget));
      if (msg) setError(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const btn = (label: string) => (
    <button disabled={busy} className="mt-2 min-h-12 w-full rounded-lg bg-sun font-semibold text-night hover:bg-sun-dark disabled:opacity-60">
      {busy ? "Please wait…" : label}
    </button>
  );

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-line bg-white p-6 sm:p-8">
      <ol className="mb-6 flex gap-1" aria-label="Checkout steps">
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1 text-center text-xs text-mute">
            <span className={`mb-1 block h-1.5 rounded-full ${i <= step ? "bg-sun" : "bg-line"}`} />
            {s}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <form onSubmit={(e) => run(e, async (f) => {
          const name = String(f.get("name")).trim();
          if (name.split(/\s+/).length < 2) return "Enter your first and last name, as on your ID.";
          // TODO(M3): real "Continue with Google" via Auth.js. The email comes from Google.
          patch({ user: { name, email: name.toLowerCase().replace(/\s+/g, ".") + "@gmail.com" } });
        })}>
          <h1 className="mb-1 text-2xl font-bold">Sign in to check out</h1>
          <p className="mb-4 text-mute">Use your Google account. You can browse without one.</p>
          <Field label="Full name (as on your ID)">
            <input name="name" defaultValue={state.user?.name} placeholder="e.g. Jordan Baptiste" className={input} />
          </Field>
          {btn("Continue with Google")}
          <p className="mt-3 text-xs text-mute">Skeleton: no real Google sign-in happens yet.</p>
        </form>
      )}

      {step === 1 && (
        <form onSubmit={(e) => run(e, async (f) => {
          const phone = String(f.get("phone"));
          if (phone.replace(/\D/g, "").length < 10) return "Enter your full mobile number.";
          await sms.sendCode(phone);
          if (!(await sms.verifyCode(phone, String(f.get("code"))))) return "That code isn't right. It's 6 digits.";
          patch({ phone });
        })}>
          <h1 className="mb-1 text-2xl font-bold">Verify your mobile</h1>
          <p className="mb-4 text-mute">We text you a code. Vendors and riders never see this number.</p>
          <Field label="Mobile number"><input name="phone" inputMode="tel" defaultValue="+1 784 " className={input} /></Field>
          <Field label="6-digit code (any 6 digits in this build)"><input name="code" inputMode="numeric" maxLength={6} className={input} /></Field>
          {btn("Verify")}
        </form>
      )}

      {step === 2 && (
        <form onSubmit={(e) => run(e, async (f) => {
          const card = await payments.saveCard({
            number: String(f.get("number")),
            expiry: String(f.get("expiry")),
            cvc: String(f.get("cvc")),
            cardholderName: String(f.get("holder")),
          });
          patch({ card });
        })}>
          <h1 className="mb-1 text-2xl font-bold">Add a card</h1>
          <p className="mb-2 text-mute">The payment provider holds your card. Afta 10 keeps only the last 4 digits.</p>
          <p className="mb-4 rounded-lg bg-paper p-3 text-sm text-mute">Do not type a real card. Use 4242 4242 4242 4242, any future date, any 3 digits.</p>
          <Field label="Card number"><input name="number" inputMode="numeric" autoComplete="off" placeholder="4242 4242 4242 4242" className={input} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Expiry"><input name="expiry" placeholder="MM/YY" autoComplete="off" className={input} /></Field>
            <Field label="CVC"><input name="cvc" inputMode="numeric" maxLength={4} autoComplete="off" className={input} /></Field>
          </div>
          <Field label="Name on card"><input name="holder" defaultValue={state.user?.name} className={input} /></Field>
          {btn("Save card")}
        </form>
      )}

      {step === 3 && (
        <form onSubmit={(e) => run(e, async (f) => {
          const idPhoto = f.get("idPhoto") as File;
          const selfie = f.get("selfie") as File;
          if (!idPhoto?.size || !selfie?.size) return "Add a photo of your ID and a selfie.";
          const nameOnId = String(f.get("nameOnId"));
          if (!namesMatch(nameOnId, state.card!.cardholderName))
            return `The name on your ID must match the name on your card (${state.card!.cardholderName}).`;
          const result = await kyc.startCheck({ idType: f.get("idType") as IdType, nameOnId, idPhoto, selfie });
          patch({ kyc: { status: result.status, nameOnId: result.nameOnId } });
          if (result.status !== "verified") return result.reason ?? "We couldn't verify your ID. An admin will review it.";
        })}>
          <h1 className="mb-1 text-2xl font-bold">Confirm it&apos;s you</h1>
          <p className="mb-4 text-mute">A one-time ID check before your first card payment.</p>
          <Field label="ID type">
            <select name="idType" className={input}>
              <option value="national_id">National ID card</option>
              <option value="drivers_licence">Driver&apos;s licence</option>
              <option value="passport">Passport</option>
            </select>
          </Field>
          <Field label="Name on ID"><input name="nameOnId" defaultValue={state.card?.cardholderName} className={input} /></Field>
          <Field label="Photo of your ID"><input name="idPhoto" type="file" accept="image/*" className="py-2 font-normal" /></Field>
          <Field label="Selfie"><input name="selfie" type="file" accept="image/*" className="py-2 font-normal" /></Field>
          <p className="mb-2 rounded-lg bg-paper p-3 text-sm text-mute">Photos go to the verification service, not to Afta 10. In this build they never leave your browser.</p>
          {btn("Check my ID")}
        </form>
      )}

      {step === 4 && (
        <form onSubmit={(e) => run(e, async () => {
          const placed: Order[] = [];
          for (const o of orders) {
            const id = String(1040 + state.orders.length + placed.length + 1);
            const charge = await payments.charge(state.card!.token, o.totalCents, `order-${id}`);
            if (charge.status !== "succeeded") return charge.failureReason ?? "Payment failed.";
            placed.push({
              id,
              vendorId: o.vendorId,
              lines: o.lines,
              fulfilment: state.fulfilment,
              subtotalCents: o.subtotalCents,
              deliveryFeeCents: o.deliveryFeeCents,
              serviceFeeCents: o.serviceFeeCents,
              totalCents: o.totalCents,
              status: "placed",
              handoffCode: String(1000 + Math.floor(Math.random() * 9000)),
              createdAt: new Date().toISOString(),
              chat: [{ from: "system", text: `Chat with ${getVendor(o.vendorId)!.name} about this order. Phone numbers, emails and links are hidden for everyone's safety.`, at: new Date().toISOString() }],
            });
          }
          patch((s) => ({ orders: [...placed, ...s.orders], cart: [] }));
          router.push(`/orders/${placed[0].id}`);
        })}>
          <h1 className="mb-1 text-2xl font-bold">Review and pay</h1>
          <p className="mb-4 text-mute">
            {orders.length} order{orders.length > 1 ? "s" : ""} · {state.fulfilment === "delivery" ? "delivery" : "pickup"} · {state.card!.brand} ending {state.card!.last4} · ID verified
          </p>
          {orders.map((o) => (
            <div key={o.vendorId} className="flex justify-between border-t border-line py-2">
              <span>{getVendor(o.vendorId)!.name}</span>
              <span>{formatEC(o.totalCents)}</span>
            </div>
          ))}
          <div className="mb-2 flex justify-between border-t border-line pt-3 text-lg font-bold">
            <span>Total</span>
            <span>{formatEC(total)}</span>
          </div>
          {btn(`Pay ${formatEC(total)}`)}
        </form>
      )}

      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
