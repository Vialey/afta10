// Where is the app running? Used to decide where data lives and whether demo data is allowed.

/** A Vercel preview link (pull requests and branches), never the live site. */
export const isVercelPreview = () => process.env.VERCEL_ENV === "preview";

/** The live site on Vercel. Demo accounts are never created here. */
export const isVercelProduction = () => process.env.VERCEL_ENV === "production";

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
export const isTemporaryDatabase = () => !!process.env.VERCEL && !process.env.DATABASE_URL;

/** Vercel's servers can only write to /tmp, and only temporarily. */
export const scratchDir = () => (process.env.VERCEL ? "/tmp" : null);
