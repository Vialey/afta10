import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { PERMISSION_LABELS } from "@/lib/auth/permissions";
import { logoutStaff } from "../actions";

export const metadata = { title: "Administration" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser(["master", "admin"], "/admin/login");
  if (me.mustChangePassword) redirect("/admin/password");
  const isMaster = me.role === "master";
  const allowed = isMaster
    ? ["Full control of every account"]
    : Object.entries(PERMISSION_LABELS)
        .filter(([k]) => me.permissions?.[k as keyof typeof PERMISSION_LABELS])
        .map(([, v]) => v.label);

  const nav: [string, string][] = [
    ["/admin/orders", "Orders"],
    ["/admin", "Accounts"],
    ...(isMaster ? ([["/admin/staff", "Staff & permissions"], ["/admin/downloads", "Download data"]] as [string, string][]) : []),
    ["/admin/log", "Activity log"],
    ["/admin/messages", "Flagged messages"],
    ["/admin/ratings", "Ratings"],
    ["/admin/searches", "Searches with no results"],
    ["/admin/demo", "Demo insights"],
    ["/admin/password", "Change password"],
  ];

  return (
    <div>
      <section className="mb-6 rounded-2xl bg-night p-5 text-cream sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold tracking-wide uppercase ${isMaster ? "bg-sun text-night" : "bg-cream text-night"}`}>
              {isMaster ? "Master account" : "Staff account"}
            </span>
            <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">{me.legalName}</h1>
            <p className="text-sm text-cream/75">
              {me.email} · {allowed.length ? allowed.join(" · ") : "View only (no permissions given yet)"}
            </p>
          </div>
          <form action={logoutStaff}>
            <button className="min-h-11 rounded-lg bg-white/10 px-4 font-semibold hover:bg-white/20">Sign out</button>
          </form>
        </div>
        <nav aria-label="Administration" className="mt-4 flex flex-wrap gap-1.5">
          {nav.map(([href, label]) => (
            <Link key={href} href={href} className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">
              {label}
            </Link>
          ))}
        </nav>
      </section>
      {children}
    </div>
  );
}
