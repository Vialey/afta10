import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/session";
import { loadCustomer } from "@/lib/customer";
import { CheckoutForm } from "./CheckoutForm";

export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const signedIn = await currentUser();
  if (!signedIn || signedIn.role !== "customer") {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-line bg-white p-6">
        <h1 className="mb-2 text-2xl font-extrabold">Sign in to order</h1>
        {signedIn ? (
          <p className="mb-4 text-mute">You&apos;re signed in with a {signedIn.role === "vendor" ? "vendor" : "staff"} account. Orders need a shopper account with a different email address.</p>
        ) : (
          <p className="mb-4 text-mute">Your cart is saved on this device. Sign in or create a free shopper account to place the order.</p>
        )}
        {!signedIn && (
          <div className="flex flex-wrap gap-3">
            <Link href="/account/login?next=/checkout" className="inline-flex min-h-11 items-center rounded-lg bg-sun px-5 font-semibold text-night hover:bg-sun-dark">Sign in</Link>
            <Link href="/account/signup" className="inline-flex min-h-11 items-center rounded-lg border border-line px-5 font-semibold hover:bg-paper">Create an account</Link>
          </div>
        )}
      </div>
    );
  }
  if (!signedIn.emailVerifiedAt) redirect("/account/verify");
  const { addresses } = await loadCustomer();
  return <CheckoutForm addresses={addresses.map(({ id, label, line, area, notes, isDefault }) => ({ id, label, line, area, notes, isDefault }))} />;
}
