import "server-only";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

// Local development uses a file in ./data. In production set DATABASE_URL (and
// DATABASE_AUTH_TOKEN for a hosted libsql/Turso database).
const url = process.env.DATABASE_URL ?? "file:./data/afta10.db";

const globalForDb = globalThis as unknown as { afta10Db?: ReturnType<typeof drizzle<typeof schema>> };

export const db =
  globalForDb.afta10Db ??
  drizzle(createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN }), { schema });

if (process.env.NODE_ENV !== "production") globalForDb.afta10Db = db;

export * from "./schema";
