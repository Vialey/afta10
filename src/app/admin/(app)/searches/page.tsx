// Staff only: what shoppers searched for and found nothing in real shops (words and times only, never who).
import { requireUser } from "@/lib/auth/session";
import { topMisses } from "@/lib/liveSearch";

export const metadata = { title: "Searches with no results" };
export const dynamic = "force-dynamic";

const when = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/St_Vincent", dateStyle: "medium", timeStyle: "short" });

export default async function SearchMissesPage() {
  await requireUser(["master", "admin"], "/admin/login");
  const rows = await topMisses();
  return (
    <div>
      <h2 className="mb-1 text-2xl font-extrabold">Searches with no results</h2>
      <p className="mb-5 text-mute">
        What shoppers searched for in the last 90 days that no real shop sells yet, most often first. Use it to decide which shops to bring on, or tell
        Claude about local words to add (e.g. &quot;bake&quot; for fried bakes). Only the words and times are saved, never who searched.
      </p>
      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-white p-8 text-center text-mute">No searches without results yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper">
              <tr>
                <th className="p-3">Search</th>
                <th className="p-3">Times</th>
                <th className="p-3">First</th>
                <th className="p-3">Last</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.query} className="border-t border-line">
                  <td className="p-3 font-semibold break-words">{r.query}</td>
                  <td className="p-3">{r.count}</td>
                  <td className="p-3 whitespace-nowrap text-mute">{when(r.firstAt)}</td>
                  <td className="p-3 whitespace-nowrap text-mute">{when(r.lastAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
