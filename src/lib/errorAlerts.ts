import "server-only";
// Emails support@afta10.com when the live site hits a server error, so problems are noticed before shoppers complain.
// The alert holds only the page's pattern (e.g. /orders/[id], never the real address with its ids or search words), the
// kind of error, the time and Vercel's reference number: never the error's message, which can contain personal details.
import { isVercelPreview, realEmailEnabled } from "@/lib/env";
import { emailProvider } from "@/lib/providers/email";
import { hit } from "@/lib/rateLimit";
import { SUPPORT_EMAIL } from "@/lib/site";

export interface ErrorReport {
  /** The route pattern, e.g. "/orders/[id]". */
  routePath: string;
  /** "render", "route", "action", "middleware" or "proxy". */
  routeType: string;
  method: string;
  /** Vercel / Next.js reference for finding the full error in Vercel's logs. */
  digest?: string;
  /** Only the error's class name, e.g. "TypeError". */
  errorName: string;
  at: Date;
}

/** Only the parts of an error that are safe to send: never the message or stack. */
export function toReport(err: unknown, method: string, context: { routePath?: string; routeType?: string }, at = new Date()): ErrorReport {
  const e = err as { name?: unknown; digest?: unknown };
  const name = typeof e?.name === "string" && /^[A-Za-z]{1,40}$/.test(e.name) ? e.name : "Error";
  const digest = typeof e?.digest === "string" && /^[\w-]{1,64}$/.test(e.digest) ? e.digest : undefined;
  const routePath = typeof context.routePath === "string" && /^\/[\w\-./[\]()@]*$/.test(context.routePath) ? context.routePath.slice(0, 120) : "(unknown page)";
  return { routePath, routeType: String(context.routeType ?? "unknown").slice(0, 20), method: /^[A-Z]{3,7}$/.test(method) ? method : "?", digest, errorName: name, at };
}

const svTime = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/St_Vincent", dateStyle: "medium", timeStyle: "short" });

export function alertEmail(r: ErrorReport) {
  const subject = `Afta 10 site error on ${r.routePath}`;
  const text = [
    "The live Afta 10 site hit an error.",
    "",
    `Page: ${r.routePath} (${r.routeType}, ${r.method})`,
    `Kind of error: ${r.errorName}`,
    `When: ${svTime(r.at)} (St. Vincent time)`,
    `Reference: ${r.digest ?? "none"}`,
    "",
    "What to do: if it keeps happening, tell Claude the page and reference number. The full details are in Vercel's",
    "project logs (Logs tab), searchable by the reference. You'll get at most one alert per page every 15 minutes.",
  ].join("\n");
  return { subject, text };
}

/** Sends an alert, only from the live site with real email on, at most once per page and kind every 15 minutes. */
export async function sendErrorAlert(r: ErrorReport) {
  if (process.env.VERCEL_ENV !== "production" || isVercelPreview() || !realEmailEnabled()) return false;
  if (r.digest?.startsWith("NEXT_")) return false; // redirects and "not found" are not errors
  if (!(await hit("alert", `${r.routePath}|${r.errorName}`, r.at)).ok) return false;
  if (!(await hit("alertAll", "all", r.at)).ok) return false;
  try {
    await emailProvider().send({ to: SUPPORT_EMAIL, ...alertEmail(r) });
    return true;
  } catch {
    return false;
  }
}
