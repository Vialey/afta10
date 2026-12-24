// npm run db:migrate: creates or updates the database tables.
//
// On Vercel this runs automatically before every build (`npm run vercel-build`), so the permanent
// Turso database always has the tables the new code needs before the new version goes live. If it
// fails, the build stops and the live site keeps running the previous version.
// With no permanent database set on Vercel there is nothing to do here: the temporary database is
// set up when a server starts (src/instrumentation.ts).
import { configuredDatabase } from "../src/lib/env";

async function main() {
  if (process.env.VERCEL && !configuredDatabase()) {
    console.log("No permanent database set for this Vercel environment; skipping (test mode uses a temporary database).");
    return;
  }
  const { runMigrations } = await import("./db");
  await runMigrations();
  console.log("Database is up to date.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
