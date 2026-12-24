import { mkdirSync } from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { configuredDatabase, scratchDir } from "@/lib/env";
import * as schema from "./schema";

// Local development uses a file in ./data. On Vercel the permanent Turso database is used when its
// address is set (DATABASE_URL or TURSO_DATABASE_URL, see configuredDatabase). With none set, a temporary
// file in /tmp is used and filled at start-up (see src/instrumentation.ts).
export function databaseUrl(): string {
  const configured = configuredDatabase();
  if (configured) return configured.url;
  const tmp = scratchDir();
  return tmp ? `file:${tmp}/afta10.db` : "file:./data/afta10.db";
}

type Db = ReturnType<typeof drizzle<typeof schema>>;
const globalForDb = globalThis as unknown as { afta10Db?: Db };

function getDb(): Db {
  if (globalForDb.afta10Db) return globalForDb.afta10Db;
  const url = databaseUrl();
  if (url.startsWith("file:")) mkdirSync(path.dirname(url.slice(5)), { recursive: true });
  globalForDb.afta10Db = drizzle(createClient({ url, authToken: configuredDatabase()?.authToken }), { schema });
  return globalForDb.afta10Db;
}

/** The connection opens on first use, not when this file is imported (so builds don't need a database). */
export const db = new Proxy({} as Db, {
  get(_, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export { getDb };
export * from "./schema";
