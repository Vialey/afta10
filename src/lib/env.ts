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
  // Safety: preview links (unmerged changes) never touch a permanent database unless it is marked as a separate
  // preview database. Otherwise a preview could add the public demo accounts, or run an unmerged table change,
  // on the live site's database. Set PREVIEW_HAS_OWN_DATABASE=true (Preview only) when Preview has its own Turso database.
  if (process.env.VERCEL_ENV === "preview" && process.env.PREVIEW_HAS_OWN_DATABASE !== "true") return null;
  const url = (process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL || "").trim();
  if (!url) return null;
  const authToken = (process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || "").trim() || undefined;
  return { url, authToken };
}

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
  !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) && !!configuredDatabase();

/** The site's address for links in emails: the live domain on production, the preview's own address on previews. */
export function siteUrl(): string {
  if (isVercelProduction() && process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}
