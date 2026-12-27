// "Reset test data" for preview links that share one test database (see previewDatabase in src/lib/env.ts).
// Empties every table and loads the demo accounts again. Refuses to run anywhere else: never on the live site,
// never on a temporary or local database.
import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { seedDemo } from "@/db/seed";
import { hasSharedTestDatabase, isVercelProduction } from "./env";

/** Tables that are kept: the record of which table changes (migrations) have run. */
const KEEP = new Set(["__drizzle_migrations"]);
export const tablesToEmpty = (names: string[]) => names.filter((n) => !n.startsWith("sqlite_") && !n.startsWith("_cf_") && !KEEP.has(n));

export async function resetTestDatabase(): Promise<{ tables: number }> {
  if (isVercelProduction() || !hasSharedTestDatabase()) throw new Error("Reset is only for the shared test database on preview links.");
  const db = getDb();
  const rows = await db.all<{ name: string }>(sql`select name from sqlite_master where type = 'table'`);
  let left = tablesToEmpty(rows.map((r) => r.name));
  const total = left.length;
  // Tables refer to each other (an order belongs to a user...), so some can only be emptied after others.
  // Keep going round until all are empty; every round empties at least one table or we stop.
  for (let round = 0; left.length && round < total + 1; round++) {
    const failed: string[] = [];
    for (const name of left) {
      try {
        await db.run(sql.raw(`delete from "${name.replace(/"/g, "")}"`));
      } catch {
        failed.push(name);
      }
    }
    if (failed.length === left.length) break;
    left = failed;
  }
  if (left.length) throw new Error(`Could not empty ${left.length} table(s).`);
  await seedDemo(db, () => {});
  return { tables: total };
}
