// Password change and "Forgot password?" against a real, throwaway database file.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const dir = mkdtempSync(path.join(tmpdir(), "afta10-pw-"));
let mod: {
  db: typeof import("@/db");
  accounts: typeof import("../auth/accounts");
  pw: typeof import("../auth/passwords");
  password: typeof import("../auth/password");
};

beforeAll(async () => {
  for (const k of ["VERCEL", "VERCEL_ENV", "EMAIL_PROVIDER", "RESEND_API_KEY", "TURSO_DATABASE_URL"]) vi.stubEnv(k, "");
  vi.stubEnv("DATABASE_URL", `file:${dir}/test.db`);
  const db = await import("@/db");
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  await migrate(db.getDb(), { migrationsFolder: path.resolve(__dirname, "../../../drizzle") });
  mod = { db, accounts: await import("../auth/accounts"), pw: await import("../auth/passwords"), password: await import("../auth/password") };
});
afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});
beforeEach(() => {
  vi.spyOn(console, "info").mockImplementation(() => {});
});

let n = 0;
async function account(role: "vendor" | "admin" | "master" | "customer" = "vendor", extra: { temporaryPassword?: boolean } = {}) {
  const { db, accounts } = mod;
  const user = await accounts.createUser({ email: `person${++n}@example.com`, password: "old-password-1", legalName: "Kesha Williams", dateOfBirth: null, role, verified: true, ...extra });
  await db.db.insert(db.sessions).values({ tokenHash: `t-${n}`, userId: user.id, expiresAt: new Date(Date.now() + 86_400_000) });
  return user;
}
const reload = async (id: string) => {
  const { db } = mod;
  const { eq } = await import("drizzle-orm");
  return (await db.db.select().from(db.users).where(eq(db.users.id, id)).get())!;
};
const sessionCount = async (id: string) => {
  const { db } = mod;
  const { eq } = await import("drizzle-orm");
  return (await db.db.select().from(db.sessions).where(eq(db.sessions.userId, id)).all()).length;
};

describe("forgot password", () => {
  it("answers the same way whether or not the account exists", async () => {
    const user = await account();
    const known = await mod.pw.requestPasswordReset(user.email, ["vendor"]);
    const unknown = await mod.pw.requestPasswordReset("nobody@example.com", ["vendor"]);
    expect(known.notice).toBe(unknown.notice);
    expect(unknown.devCode).toBeUndefined();
    expect(known.devCode).toMatch(/^\d{6}$/); // only because codes show on screen in tests, as on previews
  });
  it("doesn't send codes for the wrong kind of account or for blocked accounts", async () => {
    const vendor = await account();
    expect((await mod.pw.requestPasswordReset(vendor.email, ["master", "admin"])).devCode).toBeUndefined();
    const { db } = mod;
    const { eq } = await import("drizzle-orm");
    await db.db.update(db.users).set({ status: "blocked" }).where(eq(db.users.id, vendor.id));
    expect((await mod.pw.requestPasswordReset(vendor.email, ["vendor"])).devCode).toBeUndefined();
  });
  it("sets the new password with the right code, clears lockouts and signs out everywhere", async () => {
    const user = await account();
    const { db } = mod;
    const { eq } = await import("drizzle-orm");
    await db.db.update(db.users).set({ lockedUntil: new Date(Date.now() + 600_000), failedLogins: 3 }).where(eq(db.users.id, user.id));
    const { devCode } = await mod.pw.requestPasswordReset(user.email, ["vendor"]);
    expect(await mod.pw.resetPassword(user.email, ["vendor"], "000000" === devCode ? "111111" : "000000", "new-password-2")).toHaveProperty("error");
    expect(await mod.pw.resetPassword(user.email, ["vendor"], devCode!, "new-password-2")).toHaveProperty("ok", true);
    const after = await reload(user.id);
    expect(await mod.password.verifyPassword("new-password-2", after.passwordHash)).toBe(true);
    expect(after.lockedUntil).toBeNull();
    expect(after.passwordChangedAt).not.toBeNull();
    expect(await sessionCount(user.id)).toBe(0);
    expect(await mod.pw.resetPassword(user.email, ["vendor"], devCode!, "another-password-3")).toHaveProperty("error"); // used up
  });
  it("won't accept a sign-up code as a reset code", async () => {
    const user = await account();
    const sent = await mod.accounts.sendEmailCode(user, "verify");
    if (!("code" in sent) || !sent.code) throw new Error("no code");
    expect(await mod.pw.resetPassword(user.email, ["vendor"], sent.code, "new-password-2")).toHaveProperty("error");
  });
  it("stops after 5 wrong codes", async () => {
    const user = await account();
    const { devCode } = await mod.pw.requestPasswordReset(user.email, ["vendor"]);
    const wrong = devCode === "123456" ? "654321" : "123456";
    for (let i = 0; i < 5; i++) await mod.pw.resetPassword(user.email, ["vendor"], wrong, "new-password-2");
    expect(await mod.pw.resetPassword(user.email, ["vendor"], devCode!, "new-password-2")).toEqual({ error: "Too many wrong codes. Send a new one." });
  });
  it("rejects weak new passwords before using the code", async () => {
    const user = await account();
    const { devCode } = await mod.pw.requestPasswordReset(user.email, ["vendor"]);
    expect(await mod.pw.resetPassword(user.email, ["vendor"], devCode!, "short")).toHaveProperty("error");
    expect(await mod.pw.resetPassword(user.email, ["vendor"], devCode!, "new-password-2")).toHaveProperty("ok", true);
  });
  it("keeps shopper and vendor reset forms apart", async () => {
    const shopper = await account("customer");
    expect((await mod.pw.requestPasswordReset(shopper.email, ["vendor"])).devCode).toBeUndefined();
    const { devCode } = await mod.pw.requestPasswordReset(shopper.email, ["customer"]);
    expect(await mod.pw.resetPassword(shopper.email, ["vendor"], devCode!, "new-password-2")).toHaveProperty("error");
    expect(await mod.pw.resetPassword(shopper.email, ["customer"], devCode!, "new-password-2")).toHaveProperty("ok", true);
  });
  it("works for the master account too", async () => {
    const master = await account("master");
    const { devCode } = await mod.pw.requestPasswordReset(master.email, ["master", "admin"]);
    expect(await mod.pw.resetPassword(master.email, ["master", "admin"], devCode!, "master-new-pw-9")).toHaveProperty("ok", true);
  });
});

describe("change password", () => {
  it("needs the current password, and counts wrong guesses towards the lockout", async () => {
    const user = await account();
    for (let i = 0; i < 5; i++) expect(await mod.pw.changePassword(await reload(user.id), "wrong-password-1", "new-password-2")).toHaveProperty("field", "current");
    expect((await reload(user.id)).lockedUntil).not.toBeNull();
    expect(await mod.pw.changePassword(await reload(user.id), "old-password-1", "new-password-2")).toHaveProperty("error");
  });
  it("refuses the same password and weak ones", async () => {
    const user = await account();
    expect(await mod.pw.changePassword(user, "old-password-1", "old-password-1")).toHaveProperty("field", "password");
    expect(await mod.pw.changePassword(user, "old-password-1", "weakweakweak")).toHaveProperty("field", "password");
  });
  it("changes it, signs out other devices and clears the temporary-password flag", async () => {
    const staffer = await account("admin", { temporaryPassword: true });
    expect(staffer.mustChangePassword).toBe(true);
    expect(await mod.pw.changePassword(staffer, "old-password-1", "my-own-pass-4")).toEqual({ ok: true });
    const after = await reload(staffer.id);
    expect(after.mustChangePassword).toBe(false);
    expect(await mod.password.verifyPassword("my-own-pass-4", after.passwordHash)).toBe(true);
    expect(await sessionCount(staffer.id)).toBe(0);
  });
  it("writes the change to the activity log without the password", async () => {
    const user = await account();
    await mod.pw.changePassword(user, "old-password-1", "new-password-5");
    const { db } = mod;
    const { eq } = await import("drizzle-orm");
    const entries = await db.db.select().from(db.auditLog).where(eq(db.auditLog.actorId, user.id)).all();
    expect(entries.map((e) => e.action)).toContain("password_changed");
    expect(JSON.stringify(entries)).not.toContain("new-password-5");
  });
});

describe("emails", () => {
  it("sends a notice after a change and never logs the address on Vercel", async () => {
    vi.stubEnv("VERCEL", "1");
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    const user = await account();
    await mod.pw.changePassword(user, "old-password-1", "new-password-6");
    const written = log.mock.calls.flat().join(" ");
    expect(written).toContain("[email]");
    expect(written).not.toContain(user.email);
    vi.stubEnv("VERCEL", "");
  });
});
