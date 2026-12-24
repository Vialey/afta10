// Shared database connection for command-line scripts (outside Next.js).
import { mkdirSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "../src/db/schema";
import { configuredDatabase } from "../src/lib/env";

const configured = configuredDatabase();
const url = configured?.url ?? "file:./data/afta10.db";
if (url.startsWith("file:")) mkdirSync("data", { recursive: true });

export const db = drizzle(createClient({ url, authToken: configured?.authToken }), { schema });
export { schema };

export async function runMigrations() {
  await migrate(db, { migrationsFolder: "./drizzle" });
}
