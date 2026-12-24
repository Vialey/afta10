// Runs once when a server starts on Vercel. Makes sure the accounts the site needs exist.
//
// Where data lives:
// - Permanent database (Turso; DATABASE_URL or TURSO_DATABASE_URL set): tables are created or updated
//   during the build (`npm run vercel-build`), so here we only add missing accounts. Nothing is ever
//   overwritten: an account that already exists is left exactly as it is.
// - No permanent database: a temporary file in /tmp that resets whenever Vercel starts a fresh server
//   ("test mode"). Tables are created here first.
//
// Which accounts:
// - Preview links: the demo accounts from the README (public demo passwords).
// - Live site: ONLY the accounts whose passwords are kept privately in Vercel's settings:
//   MASTER_EMAIL / MASTER_NAME / MASTER_PASSWORD, and DEMO_VENDOR_PASSWORD for the sample vendor.
//   Public demo passwords are never used on the live site. The master is created only if no master exists.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (!process.env.VERCEL) return;

  const { isTemporaryDatabase } = await import("./lib/env");
  const temporary = isTemporaryDatabase();
  const label = process.env.VERCEL_ENV === "preview" ? "preview" : temporary ? "live test mode" : "live";
  const log = (line: string) => console.info(`[${label}] ${line}`);

  try {
    await prepare(temporary, log);
  } catch (e) {
    // Never stop the site from starting. Two servers starting at the same moment can both try to add the
    // same account; the database refuses the second copy and the next start finds the account in place.
    log(`Start-up account check did not finish: ${e instanceof Error ? e.message : String(e)}`);
  }
}

async function prepare(temporary: boolean, log: (line: string) => void) {
  const { getDb } = await import("./db/client");
  const { seedDemo } = await import("./db/seed");
  const { passwordProblem } = await import("./lib/auth/password");

  const db = getDb();
  if (temporary) {
    const path = await import("node:path");
    const { migrate } = await import("drizzle-orm/libsql/migrator");
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  }

  if (process.env.VERCEL_ENV === "preview") {
    await seedDemo(db, log);
    return;
  }

  const { MASTER_EMAIL, MASTER_NAME, MASTER_PASSWORD, DEMO_VENDOR_PASSWORD } = process.env;
  let master: { email: string; name: string; password: string } | null = null;
  if (!MASTER_EMAIL || !MASTER_NAME || !MASTER_PASSWORD) {
    log("MASTER_EMAIL, MASTER_NAME and MASTER_PASSWORD are not all set in Vercel, so no master account can be created.");
  } else if (passwordProblem(MASTER_PASSWORD)) {
    log(`MASTER_PASSWORD is too weak (${passwordProblem(MASTER_PASSWORD)}); no master account can be created.`);
  } else {
    master = { email: MASTER_EMAIL.trim().toLowerCase(), name: MASTER_NAME.trim(), password: MASTER_PASSWORD };
  }
  const vendorOk = !!DEMO_VENDOR_PASSWORD && !passwordProblem(DEMO_VENDOR_PASSWORD);
  if (DEMO_VENDOR_PASSWORD && !vendorOk) log("DEMO_VENDOR_PASSWORD is too weak; the sample vendor was left out.");
  await seedDemo(db, log, { master, staff: false, vendorPassword: vendorOk ? DEMO_VENDOR_PASSWORD! : null });
}
