import Link from "next/link";
import { InstallApp } from "@/components/AppInstall";
import { PushToggle } from "@/components/PushToggle";
import { OrderAlertBar, OrderAlertProvider, OrdersNavLink } from "@/components/OrderAlert";
import { swatch } from "@/lib/palette";
import { loadVendor } from "@/lib/vendor";
import { logout } from "../actions";

export const metadata = { title: "Vendor account" };

const NAV = [
  ["/vendor-account", "Sales dashboard"],
  ["/vendor-account/products", "Products"],
  ["/vendor-account/hours", "Hours & delivery"],
  ["/vendor-account/ratings", "Ratings"],
  ["/vendor-account/store", "Store look"],
  ["/vendor-account/password", "Password"],
  ["/help/shops", "Guide"],
] as const;

export default async function VendorAccountLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await loadVendor();
  const s = swatch(profile.storeColor);
  const navClass = "rounded-full bg-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/25";
  return (
    <OrderAlertProvider>
      <section className="mb-6 rounded-2xl p-5 text-white sm:p-6" style={{ background: s.accent }}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-block rounded-full bg-sun px-3 py-1 text-xs font-bold tracking-wide text-night uppercase">Vendor account</span>
            <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">{profile.businessName}</h1>
            <p className="text-sm text-white/80">
              {user.legalName} · {user.email} · {profile.area}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/store/${user.id}`} className="inline-flex min-h-11 items-center rounded-lg bg-white/15 px-4 font-semibold hover:bg-white/25">
              View my store
            </Link>
            <form action={logout}>
              <button className="min-h-11 rounded-lg bg-white/15 px-4 font-semibold hover:bg-white/25">Sign out</button>
            </form>
          </div>
        </div>
        <nav aria-label="Vendor account" className="mt-4 flex flex-wrap gap-1.5">
          <OrdersNavLink className={navClass} />
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className={navClass}>
              {label}
            </Link>
          ))}
        </nav>
      </section>
      {profile.approval === "approved" && <OrderAlertBar />}
      {profile.approval === "approved" && <PushToggle forShops className="mb-4" />}
      <InstallApp forShops className="mb-6" />
      {profile.approval !== "approved" && (
        <p role="status" className="mb-6 rounded-xl border border-sun bg-cream p-4">
          {profile.approval === "pending"
            ? "Your store is waiting for approval by the Afta 10 team. You can add products now; customers will see them once you're approved."
            : "Your store was not approved. Contact Afta 10 support for details."}
        </p>
      )}
      {profile.approval === "approved" && !profile.hoursSetAt && (
        <p role="status" className="mb-6 rounded-xl border border-sun bg-cream p-4">
          Your store shows as <b>open 24 hours with delivery and pickup</b> until you set your own.{" "}
          <Link href="/vendor-account/hours" className="font-semibold underline">Set your hours</Link>
        </p>
      )}
      {profile.approval === "approved" && profile.hoursSetAt && profile.offersPickup && !profile.pickupSpot && (
        <p role="status" className="mb-6 rounded-xl border border-sun bg-cream p-4">
          Add a <b>pickup spot</b> so shoppers know where to collect their orders once you accept.{" "}
          <Link href="/vendor-account/hours" className="font-semibold underline">Add pickup spot</Link>
        </p>
      )}
      {profile.approval === "approved" && profile.hoursSetAt && profile.offersDelivery && !profile.deliveryPlan && (
        <p role="status" className="mb-6 rounded-xl border border-sun bg-cream p-4">
          Choose <b>where you deliver and your delivery fee</b>. Until you do, you deliver everywhere for the standard fee.{" "}
          <Link href="/vendor-account/hours" className="font-semibold underline">Choose delivery areas</Link>
        </p>
      )}
      {children}
    </OrderAlertProvider>
  );
}
