// "Reset test data" only ever runs on preview links with their own shared test database.
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { resetTestDatabase, tablesToEmpty } from "../testDatabase";

afterEach(() => vi.unstubAllEnvs());
const clear = () => ["VERCEL", "VERCEL_ENV", "TURSO_DATABASE_URL", "PREVIEW_TURSO_DATABASE_URL"].forEach((k) => vi.stubEnv(k, ""));

describe("reset test data", () => {
  it("keeps the record of table changes and the database's own tables", () => {
    expect(tablesToEmpty(["users", "orders", "__drizzle_migrations", "sqlite_sequence", "_cf_KV"])).toEqual(["users", "orders"]);
  });
  it("refuses on the live site, even if a test database is set", async () => {
    clear();
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("PREVIEW_TURSO_DATABASE_URL", "libsql://afta10-preview.turso.io");
    await expect(resetTestDatabase()).rejects.toThrow(/only for the shared test database/);
  });
  it("refuses on a preview link without its own test database, and on your computer", async () => {
    clear();
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("TURSO_DATABASE_URL", "libsql://afta10-live.turso.io");
    await expect(resetTestDatabase()).rejects.toThrow(/only for the shared test database/);
    clear();
    await expect(resetTestDatabase()).rejects.toThrow(/only for the shared test database/);
  });
});
