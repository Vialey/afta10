import { describe, expect, it } from "vitest";
import { safeReason } from "../../instrumentation";

describe("start-up log never contains personal data", () => {
  const leaky = (cause: Error) =>
    new Error('Failed query: insert into "users" ... params: id,owner@example.com,scrypt$16384$secret-hash,Owner Name', { cause });
  it("explains a duplicate account without the query values", () => {
    const msg = safeReason(leaky(Object.assign(new Error("SQLITE_CONSTRAINT_UNIQUE: UNIQUE constraint failed: users.email"), { code: "SQLITE_CONSTRAINT_UNIQUE" })));
    expect(msg).toMatch(/same moment/);
    expect(msg).not.toMatch(/example\.com|scrypt|Owner/);
  });
  it("gives only an error code for anything else", () => {
    const msg = safeReason(leaky(Object.assign(new Error("connection refused for owner@example.com"), { code: "ECONNREFUSED" })));
    expect(msg).toBe("database error ECONNREFUSED.");
  });
  it("withholds everything when there is no code", () => {
    expect(safeReason(new Error("owner@example.com scrypt$x"))).not.toMatch(/example|scrypt/);
  });
});
