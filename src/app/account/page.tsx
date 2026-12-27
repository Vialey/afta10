import Link from "next/link";
import { redirect } from "next/navigation";
import { PushToggle } from "@/components/PushToggle";
import { currentUser } from "@/lib/auth/session";
import { loadCustomer } from "@/lib/customer";
import { logoutCustomer } from "./actions";
import { AddressBook, DetailsForm, PlusDemo } from "./AccountForms";

export const metadata = { title: "Your account" };

const card = "mb-4 rounded-xl border border-line bg-white p-5";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const signedIn = await currentUser();
  if (!signedIn) redirect("/account/login");
  if (signedIn.role !== "customer") {
    // Vendor and staff accounts have their own areas; a shopper account needs its own email address.
    const home = signedIn.role === "vendor" ? "/vendor-account" : "/admin";
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-line bg-white p-6">
        <h1 className="mb-2 text-2xl font-extrabold">You&apos;re signed in as {signedIn.role === "vendor" ? "a vendor" : "Afta 10 staff"}</h1>
        <p className="mb-4 text-mute">
          Shopper accounts are separate. To shop, sign out and create a shopper account with a different email address.
        </p>
        <Link href={home} className="inline-flex min-h-11 items-center rounded-lg bg-sun px-5 font-semibold text-night">
          Go to your {signedIn.role === "vendor" ? "vendor account" : "administration"}
        </Link>
      </div>
    );
  }

  const { user, profile, addresses } = await loadCustomer();
  const { welcome } = await searchParams;
  const safety: [string, string, boolean][] = [
    ["Email", `${user.email} (confirmed)`, true],
    ["Mobile number", profile?.phone ? `${profile.phone} (not checked by text yet)` : "Not added", !!profile?.phoneVerifiedAt],
    ["ID check", "Needed before card payments (coming later)", false],
    ["Saved card", "None. Payments are pretend while we test", false],
  ];

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-block rounded-full bg-night px-3 py-1 text-xs font-bold tracking-wide text-sun uppercase">Shopper account</span>
          <h1 className="mt-2 text-3xl font-extrabold">Hi, {user.legalName.split(" ")[0]}</h1>
        </div>
        <form action={logoutCustomer}>
          <button className="min-h-11 rounded-lg border border-line bg-white px-4 font-semibold hover:bg-paper">Sign out</button>
        </form>
      </div>
      {welcome && (
        <p role="status" className="mb-4 rounded-xl bg-ok-bg p-4 text-ok">
          Your email is confirmed and your account is ready. <Link href="/" className="font-semibold underline">Start shopping</Link> or{" "}
          <Link href="/cart" className="font-semibold underline">go to your cart</Link>.
        </p>
      )}

      <Link href="/orders" className={`${card} flex min-h-11 items-center justify-between font-semibold hover:border-night`}>
        Your orders <span aria-hidden>→</span>
      </Link>

      <PushToggle className="mb-4" />

      <section className={card}>
        <h2 className="mb-3 text-lg font-bold">Your details</h2>
        <DetailsForm name={user.legalName} phone={profile?.phone ?? null} />
      </section>

      <section className={card}>
        <h2 className="mb-3 text-lg font-bold">Delivery addresses</h2>
        <AddressBook addresses={addresses.map(({ id, label, line, area, notes, isDefault }) => ({ id, label, line, area, notes, isDefault }))} />
      </section>

      <section className={card}>
        <h2 className="mb-3 text-lg font-bold">Sign-in and safety</h2>
        {safety.map(([label, value, ok]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-line py-2.5">
            <span>{label}</span>
            <b className={ok ? "text-ok" : "text-mute"}>{value}</b>
          </div>
        ))}
        <Link href="/account/password" className="mt-3 inline-flex min-h-11 items-center font-semibold underline">Change password</Link>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold">Afta 10 Plus</h2>
        <p className="mt-1 mb-4 text-mute">EC$ 5 a month. No delivery fee on any order. Cancel any time. (Price to be confirmed; not available to buy yet.)</p>
        <PlusDemo />
      </section>
    </div>
  );
}
