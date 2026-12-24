import { defineConfig } from "drizzle-kit";
import { configuredDatabase } from "./src/lib/env";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "turso",
  dbCredentials: {
    url: configuredDatabase()?.url ?? "file:./data/afta10.db",
    authToken: configuredDatabase()?.authToken,
  },
});
