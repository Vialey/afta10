import { afterEach, describe, expect, it, vi } from "vitest";
import { configuredDatabase, isTemporaryDatabase, showEmailCodesOnScreen } from "../env";

afterEach(() => vi.unstubAllEnvs());
const clear = () => ["DATABASE_URL", "DATABASE_AUTH_TOKEN", "TURSO_DATABASE_URL", "TURSO_AUTH_TOKEN", "VERCEL", "VERCEL_ENV", "EMAIL_PROVIDER"].forEach((k) => vi.stubEnv(k, ""));

describe("permanent database settings", () => {
  it("uses nothing when no address is set (local file or temporary file)", () => {
    clear();
    expect(configuredDatabase()).toBeNull();
  });
  it("accepts the names the Turso integration on Vercel creates", () => {
    clear();
    vi.stubEnv("TURSO_DATABASE_URL", "libsql://afta10-live.turso.io");
    vi.stubEnv("TURSO_AUTH_TOKEN", "t0ken");
    expect(configuredDatabase()).toEqual({ url: "libsql://afta10-live.turso.io", authToken: "t0ken" });
  });
  it("prefers our own DATABASE_URL names when both are set", () => {
    clear();
    vi.stubEnv("TURSO_DATABASE_URL", "libsql://turso.example");
    vi.stubEnv("DATABASE_URL", "libsql://ours.example");
    vi.stubEnv("DATABASE_AUTH_TOKEN", "ours");
    expect(configuredDatabase()).toEqual({ url: "libsql://ours.example", authToken: "ours" });
  });
  it("is test mode on Vercel only while no permanent database is set", () => {
    clear();
    vi.stubEnv("VERCEL", "1");
    expect(isTemporaryDatabase()).toBe(true);
    vi.stubEnv("TURSO_DATABASE_URL", "libsql://afta10-live.turso.io");
    expect(isTemporaryDatabase()).toBe(false);
  });
});

describe("sign-up codes on screen", () => {
  it("stay on the live site with a permanent database until a real email service is connected", () => {
    clear();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("TURSO_DATABASE_URL", "libsql://afta10-live.turso.io");
    expect(showEmailCodesOnScreen()).toBe(true);
    vi.stubEnv("EMAIL_PROVIDER", "resend");
    expect(showEmailCodesOnScreen()).toBe(false);
  });
});
