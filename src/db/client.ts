import { mkdirSync } from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { scratchDir } from "@/lib/env";
import * as schema from "./schema";

// Local development uses a file in ./data. In production set DATABASE_URL (and DATABASE_AUTH_TOKEN
// for a hosted libsql/Turso database). On a Vercel preview with no DATABASE_URL, a temporary file in
// /tmp is used and filled with demo data at start-up (see src/instrumentation.ts).
export function databaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const tmp = scratchDir();
  return tmp ? `file:${tmp}/afta10.db` : "file:./data/afta10.db";
}

type Db = ReturnType<typeof drizzle<typeof schema>>;
const globalForDb = globalThis as unknown as { afta10Db?: Db };

function getDb(): Db {
  if (globalForDb.afta10Db) return globalForDb.afta10Db;
  const url = databaseUrl();
  if (url.startsWith("file:")) mkdirSync(path.dirname(url.slice(5)), { recursive: true });
  globalForDb.afta10Db = drizzle(createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN }), { schema });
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
