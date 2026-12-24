// Runs once when a server starts. On a Vercel preview link with no database configured, it creates
// the tables in a temporary database and loads the demo accounts, so the preview can be tried out.
// Everything resets whenever Vercel starts a fresh server. Never runs on the live site.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.VERCEL_ENV !== "preview" || process.env.DATABASE_URL) return;

  const path = await import("node:path");
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  const { getDb } = await import("./db/client");
  const { seedDemo } = await import("./db/seed");

  const db = getDb();
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await seedDemo(db, (line) => console.info(`[preview demo] ${line}`));
}
