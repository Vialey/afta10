import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, users } from "@/db";
import { PERMISSION_LABELS, canManageStaff } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { accountAction, updatePermissions } from "../../actions";
import { Notice } from "../Notice";
import { CreateStaffForm } from "./CreateStaffForm";

export const metadata = { title: "Staff & permissions" };

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  const me = await requireUser(["master", "admin"], "/admin/login");
  if (!canManageStaff(me)) redirect("/admin?error=" + encodeURIComponent("Only the master account can manage staff."));
  const sp = await searchParams;
  const admins = await db.select().from(users).where(eq(users.role, "admin")).orderBy(desc(users.createdAt)).all();

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section>
        <Notice done={sp.done} error={sp.error} />
        <h2 className="mb-1 text-2xl font-bold">Staff & permissions</h2>
        <p className="mb-4 text-mute">Only you, the master account, can add staff, choose what each one may do, and block or remove them. Staff can never act on the master account or on each other.</p>
        {admins.length === 0 && <p className="rounded-xl border border-dashed border-line bg-white p-6 text-center text-mute">No staff accounts yet.</p>}
        <div className="flex flex-col gap-4">
          {admins.map((a) => (
            <article key={a.id} className="rounded-xl border border-line bg-white p-5">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold">{a.legalName}</h3>
                  <p className="text-sm text-mute">{a.email}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${a.status === "active" ? "bg-ok-bg text-ok" : "bg-red-50 text-red-700"}`}>
                  {a.status === "active" ? "Active" : a.status === "blocked" ? "Blocked" : "Removed"}
                </span>
              </div>
              <form action={updatePermissions}>
                <input type="hidden" name="targetId" value={a.id} />
                <fieldset className="mb-3 flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-semibold">What this person may do</legend>
                  {Object.entries(PERMISSION_LABELS).map(([key, { label, help }]) => (
                    <label key={key} className="flex items-start gap-3 text-sm">
                      <input type="checkbox" name={key} defaultChecked={!!a.permissions?.[key as keyof typeof PERMISSION_LABELS]} className="mt-0.5 h-5 w-5 accent-night" />
                      <span>
                        <b>{label}</b>
                        <span className="block text-mute">{help}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
                <button className="min-h-11 rounded-lg bg-sun px-4 font-semibold text-night hover:bg-sun-dark">Save permissions</button>
              </form>
              <form action={accountAction} className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                <input type="hidden" name="targetId" value={a.id} />
                <input type="hidden" name="back" value="/admin/staff" />
                {a.status === "active" && (
                  <button name="action" value="block" className="min-h-10 rounded-md border border-red-300 px-3 font-semibold text-red-700 hover:bg-red-50">
                    Block
                  </button>
                )}
                {a.status === "blocked" && (
                  <button name="action" value="unblock" className="min-h-10 rounded-md bg-sun px-3 font-semibold text-night">
                    Unblock
                  </button>
                )}
                {a.status !== "removed" ? (
                  <button name="action" value="remove" className="min-h-10 rounded-md border border-red-300 px-3 font-semibold text-red-700 hover:bg-red-50">
                    Remove
                  </button>
                ) : (
                  <button name="action" value="restore" className="min-h-10 rounded-md bg-sun px-3 font-semibold text-night">
                    Restore
                  </button>
                )}
              </form>
            </article>
          ))}
        </div>
      </section>
      <CreateStaffForm />
    </div>
  );
}
