// Request limits and error alerts, against a throwaway database file.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const dir = mkdtempSync(path.join(tmpdir(), "afta10-safety-"));
let db: typeof import("@/db");
let limits: typeof import("../rateLimit");
let alerts: typeof import("../errorAlerts");

beforeAll(async () => {
  for (const k of ["VERCEL", "VERCEL_ENV", "EMAIL_PROVIDER", "RESEND_API_KEY", "TURSO_DATABASE_URL"]) vi.stubEnv(k, "");
  vi.stubEnv("DATABASE_URL", `file:${dir}/test.db`);
  db = await import("@/db");
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  await migrate(db.getDb(), { migrationsFolder: path.resolve(__dirname, "../../../drizzle") });
  limits = await import("../rateLimit");
  alerts = await import("../errorAlerts");
});
afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  rmSync(dir, { recursive: true, force: true });
});

describe("request limits", () => {
  it("allows up to the limit in a window, then asks to wait, then allows again in a new window", async () => {
    const t = new Date("2030-01-01T00:00:00Z");
    const { max, windowMs } = limits.LIMITS.signup;
    for (let i = 0; i < max; i++) expect((await limits.hit("signup", "203.0.113.9", t)).ok).toBe(true);
    const refused = await limits.hit("signup", "203.0.113.9", new Date(t.getTime() + 60_000));
    expect(refused).toMatchObject({ ok: false, message: expect.stringMatching(/Too many tries\. Please wait 59 minutes/) });
    expect((await limits.hit("signup", "198.51.100.7", t)).ok).toBe(true); // another connection is unaffected
    expect((await limits.hit("signin", "203.0.113.9", t)).ok).toBe(true); // another limit is unaffected
    expect((await limits.hit("signup", "203.0.113.9", new Date(t.getTime() + windowMs))).ok).toBe(true);
  });
  it("never stores the connection address itself", async () => {
    await limits.hit("reset", "192.0.2.44");
    const rows = await db.db.select().from(db.rateLimits).all();
    expect(JSON.stringify(rows)).not.toContain("192.0.2.44");
    expect(rows.some((r) => r.key === `reset:${limits.hashSubject("192.0.2.44")}`)).toBe(true);
  });
  it("says minute or minutes", () => {
    expect(limits.waitMessage(30_000)).toBe("Too many tries. Please wait 1 minute and try again.");
    expect(limits.waitMessage(5 * 60_000)).toBe("Too many tries. Please wait 5 minutes and try again.");
  });
});

describe("error alerts", () => {
  const ctx = { routePath: "/orders/[id]", routeType: "render" };
  it("keeps only safe parts of an error: never its message", () => {
    const err = Object.assign(new TypeError("cannot read kesha@example.com"), { digest: "12345" });
    const r = alerts.toReport(err, "GET", ctx, new Date("2030-01-01T03:00:00Z"));
    expect(r).toMatchObject({ routePath: "/orders/[id]", errorName: "TypeError", digest: "12345", method: "GET" });
    const { subject, text } = alerts.alertEmail(r);
    expect(subject + text).not.toContain("kesha");
    expect(text).toContain("Reference: 12345");
    expect(alerts.toReport(err, "GET", { routePath: "/search?q=my name" }).routePath).toBe("(unknown page)");
  });
  it("emails support only from the live site, at most once per page and kind every 15 minutes", async () => {
    const sent: { to: string[]; subject: string }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: { body: string }) => (sent.push(JSON.parse(init.body)), new Response("{}"))));
    const t = new Date("2030-02-01T03:00:00Z");
    const report = alerts.toReport(new Error("x"), "POST", ctx, t);
    expect(await alerts.sendErrorAlert(report)).toBe(false); // not the live site
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("EMAIL_PROVIDER", "resend");
    vi.stubEnv("RESEND_API_KEY", "test-key");
    expect(await alerts.sendErrorAlert(report)).toBe(true);
    expect(await alerts.sendErrorAlert({ ...report, at: new Date(t.getTime() + 5 * 60_000) })).toBe(false);
    expect(await alerts.sendErrorAlert({ ...report, at: new Date(t.getTime() + 16 * 60_000) })).toBe(true);
    expect(sent).toHaveLength(2);
    expect(sent[0].to).toEqual(["support@afta10.com"]);
    expect(sent[0].subject).toBe("Afta 10 site error on /orders/[id]");
  });
});
