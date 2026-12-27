import Link from "next/link";
import { desc, eq, like, or } from "drizzle-orm";
import { db, users, vendorProfiles } from "@/db";
import { can, type StaffAction } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { hasSharedTestDatabase } from "@/lib/env";
import { shopChecklist } from "@/lib/shopChecklist";
import { shopFacts } from "@/lib/shopReadiness";
import { resetTestData } from "./testData";
import { accountAction } from "../actions";
import { Notice } from "./Notice";

export const metadata = { title: "Accounts" };

const FILTERS = [
  ["all", "All"],
  ["pending", "Waiting for approval"],
  ["active", "Active"],
  ["blocked", "Blocked"],
  ["removed", "Removed"],
  ["staff", "Staff"],
  ["customers", "Shoppers"],
] as const;

const BUTTONS: {
  action: StaffAction;
  label: string;
  show: (status: string, approval: string | null) => boolean;
  danger?: boolean;
}[] = [
  {
    action: "approveVendor",
    label: "Approve",
    show: (s, a) => s === "active" && a !== "approved",
  },
  {
    action: "rejectVendor",
    label: "Reject",
    show: (s, a) => s === "active" && a === "pending",
  },
  {
    action: "block",
    label: "Block",
    show: (s) => s === "active",
    danger: true,
  },
  { action: "unblock", label: "Unblock", show: (s) => s === "blocked" },
  {
    action: "remove",
    label: "Remove",
    show: (s) => s !== "removed",
    danger: true,
  },
  { action: "restore", label: "Restore", show: (s) => s === "removed" },
];

const pill = (text: string, tone: "ok" | "warn" | "bad" | "plain") => (
  <span
    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
      {
        ok: "bg-ok-bg text-ok",
        warn: "bg-cream text-[#7A5300]",
        bad: "bg-red-50 text-red-700",
        plain: "bg-paper text-mute",
      }[tone]
    }`}
  >
    {text}
  </span>
);

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    f?: string;
    done?: string;
    error?: string;
  }>;
}) {
  const me = await requireUser(["master", "admin"], "/admin/login");
  const sp = await searchParams;
  const filter = FILTERS.some(([k]) => k === sp.f) ? sp.f! : "all";
  const q = (sp.q ?? "").trim().slice(0, 80);

  const rows = await db
    .select({ user: users, profile: vendorProfiles })
    .from(users)
    .leftJoin(vendorProfiles, eq(vendorProfiles.userId, users.id))
    .where(
      q
        ? or(
            like(users.email, `%${q}%`),
            like(users.legalName, `%${q}%`),
            like(vendorProfiles.businessName, `%${q}%`),
          )
        : undefined,
    )
    .orderBy(desc(users.createdAt))
    .all();

  const list = rows.filter(({ user, profile }) => {
    if (filter === "staff")
      return user.role === "master" || user.role === "admin";
    if (filter === "customers") return user.role === "customer";
    if (filter === "pending")
      return profile?.approval === "pending" && user.status === "active";
    if (filter === "all") return true;
    return user.status === filter;
  });
  // "Ready?" for shops: the same checklist the shop sees at the top of its account.
  const facts = await shopFacts(
    list.filter((r) => r.profile).map((r) => r.user.id),
  );
  const back = `/admin?f=${filter}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const pendingCount = rows.filter(
    (r) => r.profile?.approval === "pending" && r.user.status === "active",
  ).length;

  return (
    <div>
      <Notice done={sp.done} error={sp.error} />
      <form method="get" className="mb-4 flex flex-wrap items-center gap-2">
        <input type="hidden" name="f" value={filter} />
        <label htmlFor="q" className="sr-only">
          Search accounts
        </label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Search name, business or email"
          className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 text-base sm:max-w-sm"
        />
        <button className="min-h-11 rounded-lg bg-night px-4 font-semibold text-cream">
          Search
        </button>
      </form>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {FILTERS.map(([k, label]) => (
          <Link
            key={k}
            href={`/admin?f=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`rounded-full px-3 py-2 text-sm font-semibold ${filter === k ? "bg-night text-cream" : "bg-white hover:bg-line/60"}`}
          >
            {label}
            {k === "pending" && pendingCount > 0 ? ` (${pendingCount})` : ""}
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[880px] text-sm">
          <thead className="bg-paper text-left text-mute">
            <tr>
              <th className="p-3">Account</th>
              <th className="p-3">Type</th>
              <th className="p-3">Status</th>
              <th className="p-3">Ready?</th>
              <th className="p-3">Joined</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-mute">
                  No accounts match.
                </td>
              </tr>
            )}
            {list.map(({ user, profile }) => {
              const target = { id: user.id, role: user.role };
              const buttons = BUTTONS.filter(
                (b) =>
                  b.show(user.status, profile?.approval ?? null) &&
                  (user.role === "vendor" || !b.action.endsWith("Vendor")) &&
                  can(me, b.action, target),
              );
              return (
                <tr key={user.id} className="border-t border-line align-top">
                  <td className="p-3">
                    <b>{profile?.businessName ?? user.legalName}</b>
                    <span className="block text-mute">
                      {profile ? `${user.legalName} · ` : ""}
                      {user.email}
                    </span>
                    {profile && (
                      <span className="block text-mute">
                        {profile.addressLine}, {profile.area}
                      </span>
                    )}
                    {user.statusReason && (
                      <span className="block text-xs text-red-700">
                        Reason: {user.statusReason}
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    {user.role === "master"
                      ? pill("Master", "warn")
                      : user.role === "admin"
                        ? pill("Staff", "plain")
                        : user.role === "customer"
                          ? pill("Shopper", "plain")
                          : pill("Vendor", "plain")}
                    {profile && (
                      <span className="mt-1 block">
                        {pill(
                          profile.approval === "approved"
                            ? "Approved"
                            : profile.approval === "pending"
                              ? "Waiting for approval"
                              : "Rejected",
                          profile.approval === "approved"
                            ? "ok"
                            : profile.approval === "pending"
                              ? "warn"
                              : "bad",
                        )}
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    {pill(
                      user.status === "active"
                        ? "Active"
                        : user.status === "blocked"
                          ? "Blocked"
                          : "Removed",
                      user.status === "active" ? "ok" : "bad",
                    )}
                    {!user.emailVerifiedAt && (
                      <span className="mt-1 block text-xs text-mute">
                        Email not confirmed
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    <ReadyCell shopId={user.id} facts={facts} />
                  </td>
                  <td className="p-3 whitespace-nowrap text-mute">
                    {user.createdAt.toLocaleDateString("en-US", {
                      timeZone: "America/St_Vincent",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </td>
                  <td className="p-3">
                    {user.role === "master" ? (
                      <span className="text-mute">
                        Protected: nobody can change this account
                      </span>
                    ) : buttons.length === 0 ? (
                      <span className="text-mute">
                        {user.id === me.id
                          ? "Your account"
                          : "No actions you're allowed"}
                      </span>
                    ) : (
                      <form
                        action={accountAction}
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        <input type="hidden" name="targetId" value={user.id} />
                        <input type="hidden" name="back" value={back} />
                        <label className="sr-only" htmlFor={`r-${user.id}`}>
                          Reason (optional)
                        </label>
                        <input
                          id={`r-${user.id}`}
                          name="reason"
                          placeholder="Reason (optional)"
                          className="h-10 w-40 rounded-md border border-line px-2"
                        />
                        {buttons.map((b) => (
                          <button
                            key={b.action}
                            name="action"
                            value={b.action}
                            className={`min-h-10 rounded-md px-3 font-semibold ${b.danger ? "border border-red-300 text-red-700 hover:bg-red-50" : "bg-sun text-night hover:bg-sun-dark"}`}
                          >
                            {b.label}
                          </button>
                        ))}
                        {profile && (
                          <Link
                            href={`/store/${user.id}`}
                            className="px-2 py-2 font-semibold underline"
                          >
                            Store
                          </Link>
                        )}
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-mute">
        Blocking or removing an account signs it out everywhere straight away.
        Removed accounts keep their sales records; the master can restore them.
      </p>
      {me.role === "master" && hasSharedTestDatabase() && (
        <section className="mt-8 rounded-xl border border-red-200 bg-white p-5">
          <h2 className="text-lg font-bold">Reset test data</h2>
          <p className="mt-1 text-sm text-mute">
            Test links only (this never appears on the live site). Deletes every
            test account, shop, order, message and rating in the shared test
            database, then loads the demo accounts again. Everyone is signed
            out.
          </p>
          <form
            action={resetTestData}
            className="mt-3 flex flex-wrap items-end gap-2"
          >
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Type RESET to confirm
              <input
                name="confirm"
                autoComplete="off"
                className="h-11 w-40 rounded-lg border border-line bg-white px-3 text-base"
              />
            </label>
            <button className="min-h-11 rounded-lg border border-red-300 px-4 font-semibold text-red-700 hover:bg-red-50">
              Reset test data
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

function ReadyCell({
  shopId,
  facts,
}: {
  shopId: string;
  facts: Awaited<ReturnType<typeof shopFacts>>;
}) {
  const f = facts.get(shopId);
  if (!f) return <span className="text-mute">—</span>;
  const list = shopChecklist(f);
  return (
    <div className="min-w-32">
      {list.ready
        ? pill("Ready", "ok")
        : pill(`${list.done} of ${list.total}`, "warn")}
      {!list.ready && (
        <span className="mt-1 block text-xs text-mute">
          Missing: {list.missing.join(", ")}
        </span>
      )}
      {!f.phoneAlerts && (
        <span className="mt-1 block text-xs text-mute">
          No phone notifications
        </span>
      )}
    </div>
  );
}
