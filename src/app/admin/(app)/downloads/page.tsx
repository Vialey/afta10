import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { DOWNLOADS } from "@/lib/exports";

export const metadata = { title: "Download data" };

export default async function DownloadsPage() {
  const me = await requireUser(["master", "admin"], "/admin/login");
  if (me.role !== "master") redirect("/admin");
  return (
    <div className="max-w-2xl">
      <h1 className="mb-1 text-2xl font-extrabold">Download data</h1>
      <p className="mb-4 text-mute">
        Spreadsheet files (CSV) that open in Excel or Google Sheets. Use them to
        keep your own records. Each download is written to the activity log.
        Passwords, codes, shoppers&apos; addresses and unfiltered messages are
        never included.
      </p>
      <ul className="grid gap-3">
        {Object.entries(DOWNLOADS).map(([kind, d]) => (
          <li
            key={kind}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-4"
          >
            <div className="min-w-0 flex-1">
              <h2 className="font-bold">{d.label}</h2>
              <p className="text-sm text-mute">{d.about}</p>
            </div>
            <a
              href={`/admin/download/${kind}`}
              download
              className="inline-flex min-h-11 items-center rounded-lg bg-sun px-4 font-semibold text-night hover:bg-sun-dark"
            >
              Download {d.label.toLowerCase()}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
