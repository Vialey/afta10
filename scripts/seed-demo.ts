// npm run db:seed — DEMO accounts and sample sales for trying the app on your own computer.
// All demo passwords are in src/db/seed.ts; never use them for real accounts.
import { seedDemo } from "../src/db/seed";
import { db, runMigrations } from "./db";

async function main() {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") throw new Error("Demo data is for development only.");
  await runMigrations();
  await seedDemo(db);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
