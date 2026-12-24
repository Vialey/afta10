// Runs once when a server starts.
//
// On Vercel with no hosted database (no DATABASE_URL), the app uses a temporary database in /tmp
// that resets whenever Vercel starts a fresh server. This sets it up:
// - Preview links: tables + the demo accounts from the README.
// - Live site ("test mode"): tables + ONLY the accounts whose passwords are kept privately in Vercel's
//   settings: MASTER_EMAIL / MASTER_NAME / MASTER_PASSWORD, and DEMO_VENDOR_PASSWORD for the sample
//   vendor. Public demo passwords are never used on the live site.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (!process.env.VERCEL || process.env.DATABASE_URL) return;

  const path = await import("node:path");
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  const { getDb } = await import("./db/client");
  const { seedDemo } = await import("./db/seed");
  const { passwordProblem } = await import("./lib/auth/password");

  const db = getDb();
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });

  if (process.env.VERCEL_ENV === "preview") {
    await seedDemo(db, (line) => console.info(`[preview demo] ${line}`));
    return;
  }

  const log = (line: string) => console.info(`[live test mode] ${line}`);
  const { MASTER_EMAIL, MASTER_NAME, MASTER_PASSWORD, DEMO_VENDOR_PASSWORD } = process.env;
  if (!MASTER_EMAIL || !MASTER_NAME || !MASTER_PASSWORD) {
    log("MASTER_EMAIL, MASTER_NAME and MASTER_PASSWORD are not all set in Vercel, so no master account was created.");
    return;
  }
  const weak = passwordProblem(MASTER_PASSWORD);
  if (weak) {
    log(`MASTER_PASSWORD is too weak (${weak}); no master account was created.`);
    return;
  }
  const vendorOk = DEMO_VENDOR_PASSWORD && !passwordProblem(DEMO_VENDOR_PASSWORD);
  if (DEMO_VENDOR_PASSWORD && !vendorOk) log("DEMO_VENDOR_PASSWORD is too weak; the sample vendor was left out.");
  await seedDemo(db, log, {
    master: { email: MASTER_EMAIL.trim().toLowerCase(), name: MASTER_NAME.trim(), password: MASTER_PASSWORD },
    staff: false,
    vendorPassword: vendorOk ? DEMO_VENDOR_PASSWORD! : null,
  });
}
