import { desc } from "drizzle-orm";
import { auditLog, db, users } from "@/db";
import { requireUser } from "@/lib/auth/session";

export const metadata = { title: "Activity log" };

const WORDS: Record<string, string> = {
  block: "blocked",
  unblock: "unblocked",
  remove: "removed",
  restore: "restored",
  approveVendor: "approved vendor",
  rejectVendor: "rejected vendor",
  admin_created: "created staff account",
  permissions_changed: "changed permissions of",
  signed_in: "signed in",
  password_changed: "changed their password",
  password_reset: "reset their password by email code",
  master_created: "master account created",
  order_cancelled: "cancelled an order of",
  rating_hidden: "hid a rating of",
  rating_shown: "showed again a rating of",
  data_download: "downloaded data",
};

export default async function LogPage() {
  await requireUser(["master", "admin"], "/admin/login");
  const [entries, people] = await Promise.all([
    db.select().from(auditLog).orderBy(desc(auditLog.at)).limit(200).all(),
    db.select({ id: users.id, email: users.email }).from(users).all(),
  ]);
  const who = new Map(people.map((p) => [p.id, p.email]));

  return (
    <div>
      <h2 className="mb-1 text-2xl font-bold">Activity log</h2>
      <p className="mb-4 text-mute">Every staff action is recorded here and can&apos;t be edited or deleted from the app. Latest 200 shown.</p>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-paper text-left text-mute">
            <tr>
              <th className="p-3">When (St. Vincent)</th>
              <th className="p-3">Who</th>
              <th className="p-3">What</th>
              <th className="p-3">Account</th>
              <th className="p-3">Details</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-mute">Nothing yet.</td>
              </tr>
            )}
            {entries.map((e) => (
              <tr key={e.id} className="border-t border-line">
                <td className="p-3 whitespace-nowrap">{e.at.toLocaleString("en-US", { timeZone: "America/St_Vincent", dateStyle: "medium", timeStyle: "short" })}</td>
                <td className="p-3">{who.get(e.actorId) ?? "—"}</td>
                <td className="p-3">{WORDS[e.action] ?? e.action}</td>
                <td className="p-3">{e.targetId && e.targetId !== e.actorId ? who.get(e.targetId) ?? "—" : ""}</td>
                <td className="p-3 text-mute">{e.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
