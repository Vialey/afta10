// Where is the app running? Used to decide where data lives and whether demo data is allowed.

/** A Vercel preview link (pull requests and branches), never the live site. */
export const isVercelPreview = () => process.env.VERCEL_ENV === "preview";

/** The live site on Vercel. Demo accounts are never created here. */
export const isVercelProduction = () => process.env.VERCEL_ENV === "production";

/**
 * The permanent database, if one is set. Accepts our own names (DATABASE_URL / DATABASE_AUTH_TOKEN) or the
 * ones the Turso integration on Vercel creates (TURSO_DATABASE_URL / TURSO_AUTH_TOKEN).
 * Returns null when none is set: then a local file (your computer) or a temporary file (Vercel) is used.
 */
export function configuredDatabase(): { url: string; authToken?: string } | null {
  // Safety: preview links (unmerged changes) NEVER read the live database's settings (DATABASE_* / TURSO_*), even
  // when Vercel shares them with Preview. Otherwise a preview could add the public demo accounts, or run an unmerged
  // table change, on the live site's database. Previews use only their own test database, connected in Vercel with
  // the prefix PREVIEW_TURSO (PREVIEW_TURSO_DATABASE_URL / PREVIEW_TURSO_AUTH_TOKEN); without it, a temporary one.
  if (process.env.VERCEL_ENV === "preview") return previewDatabase();
  const url = (process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL || "").trim();
  if (!url) return null;
  const authToken = (process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || "").trim() || undefined;
  return { url, authToken };
}

/** The test links' own shared database, or null. Never the live one: a live address here is refused. */
export function previewDatabase(): { url: string; authToken?: string } | null {
  const url = (process.env.PREVIEW_TURSO_DATABASE_URL || "").trim();
  if (!url) return null;
  const live = [process.env.DATABASE_URL, process.env.TURSO_DATABASE_URL].map((v) => (v || "").trim()).filter(Boolean);
  if (live.includes(url)) return null; // the same address as the live database: treat as not set up
  const authToken = (process.env.PREVIEW_TURSO_AUTH_TOKEN || "").trim() || undefined;
  return { url, authToken };
}

/** A preview link with its own shared test database (sign-ins and test data survive across servers). */
export const hasSharedTestDatabase = () => isVercelPreview() && !!previewDatabase();

/**
 * Demo conveniences (showing email codes on screen, auto-loading demo accounts) are on for
 * local development and Vercel previews only.
 */
export const isDemoEnvironment = () => process.env.NODE_ENV !== "production" || isVercelPreview() || isTemporaryDatabase();

/**
 * True on Vercel when no hosted database is configured: data lives in /tmp and resets whenever
 * Vercel starts a fresh server ("test mode"). Email codes are shown on screen because no email
 * service is connected yet.
 */
export const isTemporaryDatabase = () => !!process.env.VERCEL && !configuredDatabase();

/**
 * True once real email is switched on: EMAIL_PROVIDER=resend and RESEND_API_KEY are both set (Vercel, Production).
 * Preview links never send real email, whatever is set (see emailProvider()).
 */
export const realEmailEnabled = () => process.env.EMAIL_PROVIDER?.trim() === "resend" && !!process.env.RESEND_API_KEY?.trim();

/** True when this site really emails codes: real email is on and this is not a preview link. */
export const emailServiceConnected = () => realEmailEnabled() && !isVercelPreview();

/**
 * Show sign-up codes on screen? Yes in development and previews, and on the live site until a real
 * email service is connected (otherwise nobody could finish signing up). Turns off by itself once
 * EMAIL_PROVIDER=resend and RESEND_API_KEY are set.
 */
export const showEmailCodesOnScreen = () => isDemoEnvironment() || !emailServiceConnected();

/** Vercel's servers can only write to /tmp, and only temporarily. */
export const scratchDir = () => (process.env.VERCEL ? "/tmp" : null);

/**
 * True when the live site's permanent photo store (Vercel Blob) is connected. Connecting the store in Vercel adds
 * BLOB_READ_WRITE_TOKEN (or BLOB_STORE_ID). Like the database, it is only used where the permanent database is:
 * preview links never write pictures into the live site's store; their pictures stay temporary.
 */
export const photoStoreConnected = () =>
  !isVercelPreview() && !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) && !!configuredDatabase();

/** The site's address for links in emails: the live domain on production, the preview's own address on previews. */
export function siteUrl(): string {
  if (isVercelProduction() && process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}
