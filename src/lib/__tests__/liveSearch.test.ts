// Searching real shops' products against a throwaway database file.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { scoreText } from "../search";

const dir = mkdtempSync(path.join(tmpdir(), "afta10-search-"));
let db: typeof import("@/db");
let search: typeof import("../liveSearch");
let accounts: typeof import("../auth/accounts");

beforeAll(async () => {
  for (const k of ["VERCEL", "VERCEL_ENV", "EMAIL_PROVIDER", "RESEND_API_KEY", "TURSO_DATABASE_URL"]) vi.stubEnv(k, "");
  vi.stubEnv("DATABASE_URL", `file:${dir}/test.db`);
  db = await import("@/db");
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  await migrate(db.getDb(), { migrationsFolder: path.resolve(__dirname, "../../../drizzle") });
  search = await import("../liveSearch");
  accounts = await import("../auth/accounts");
});
afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

let n = 0;
async function shop(name: string, extra: Partial<{ approval: "approved" | "pending"; paused: boolean; blocked: boolean }> = {}) {
  const v = await accounts.createUser({ email: `s${++n}@example.com`, password: "a-password-1", legalName: "Kesha Williams", dateOfBirth: null, role: "vendor", verified: true });
  await db.db.insert(db.vendorProfiles).values({ userId: v.id, businessName: name, addressLine: "1 Private Road", area: "Kingstown", approval: extra.approval ?? "approved", paused: extra.paused ?? false });
  if (extra.blocked) {
    const { eq } = await import("drizzle-orm");
    await db.db.update(db.users).set({ status: "blocked" }).where(eq(db.users.id, v.id));
  }
  return v.id;
}
async function product(vendorId: string, name: string, category: string, extra: Partial<{ inStock: boolean; archived: boolean; description: string; priceCents: number }> = {}) {
  const id = `prod-${++n}`;
  await db.db.insert(db.products).values({ id, vendorId, name, category, priceCents: extra.priceCents ?? 1000, description: extra.description ?? "", inStock: extra.inStock ?? true, archived: extra.archived ?? false });
  return id;
}

describe("matching words", () => {
  it("understands local words, word starts and one typo", () => {
    expect(scoreText(["Flow phone credit EC$20"], "airtime")).toBeGreaterThan(0);
    expect(scoreText(["Chicken roti"], "rot")).toBeGreaterThan(0);
    expect(scoreText(["Chicken roti"], "chiken")).toBeGreaterThan(0);
    expect(scoreText(["Chicken roti"], "chicken pizza")).toBe(0);
  });
  it("tidies search words before saving them", () => {
    expect(search.normaliseQuery("  Fried   BAKES!! ")).toBe("fried bakes");
    expect(search.normaliseQuery("a")).toBeNull();
    expect(search.normaliseQuery("x".repeat(61))).toBeNull();
  });
});

describe("real shop search", () => {
  let open: string, paused: string;
  beforeAll(async () => {
    open = await shop("Mama's Kitchen");
    paused = await shop("Late Roti Hut", { paused: true });
    const pending = await shop("New Roti Place", { approval: "pending" });
    const blocked = await shop("Blocked Roti Bar", { blocked: true });
    await product(paused, "Roti chicken special", "hot-food");
    await product(open, "Chicken roti", "hot-food", { description: "Curry chicken and potato in a soft wrap", priceCents: 2500 });
    await product(open, "Roti skins (sold out)", "hot-food", { inStock: false });
    await product(open, "Old roti", "hot-food", { archived: true });
    await product(open, "Bottled water", "drinks");
    await product(pending, "Pending roti", "hot-food");
    await product(blocked, "Blocked roti", "hot-food");
  });

  it("finds only listed, in-stock products from approved, active shops, open shops first", async () => {
    const res = await search.searchLive({ q: "roti" });
    expect(res.map((r) => r.product.name)).toEqual(["Chicken roti", "Roti chicken special"]);
    expect(res[0].shop.open).toBe(true);
    expect(res[1].shop.open).toBe(false);
  });
  it("matches descriptions, shop names and local words", async () => {
    expect((await search.searchLive({ q: "potato" })).map((r) => r.product.name)).toEqual(["Chicken roti"]);
    expect((await search.searchLive({ q: "mama" })).map((r) => r.product.name).sort()).toEqual(["Bottled water", "Chicken roti"]);
    expect((await search.searchLive({ q: "wrap" })).map((r) => r.product.name)).toContain("Chicken roti");
  });
  it("lists a category's products without a search", async () => {
    expect((await search.searchLive({ category: "drinks" })).map((r) => r.product.name)).toEqual(["Bottled water"]);
  });
  it("suggests product and shop names while typing", async () => {
    const s = await search.suggestLive("roti");
    expect(s.products).toEqual(expect.arrayContaining(["Chicken roti", "Roti chicken special"]));
    expect(s.products).not.toContain("Pending roti");
    expect(s.shops).toEqual([{ id: paused, name: "Late Roti Hut", open: false }]);
    expect(await search.suggestLive("r")).toEqual({ products: [], shops: [] });
  });
  it("counts searches with no results, words and times only", async () => {
    const t = new Date("2030-01-01T03:00:00Z");
    await search.recordMiss("Fried Bakes", t);
    await search.recordMiss("fried   bakes!", new Date(t.getTime() + 60_000));
    await search.recordMiss("x", t);
    const rows = await search.topMisses(90, new Date(t.getTime() + 120_000));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ query: "fried bakes", count: 2 });
    expect(Object.keys(rows[0]).sort()).toEqual(["count", "firstAt", "lastAt", "query"]);
    expect(await search.topMisses(90, new Date(t.getTime() + 91 * 86_400_000))).toHaveLength(0);
  });
});
