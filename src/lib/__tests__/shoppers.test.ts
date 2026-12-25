import { describe, expect, it } from "vitest";
import { NO_PERMISSIONS, whyNot, type Actor } from "../auth/permissions";
import { checkAddress, checkCustomerSignup, normalisePhone } from "../validation";

describe("shopper sign-up", () => {
  it("needs a real email, a first and last name, and agreement to the terms", () => {
    expect(checkCustomerSignup({ email: "kesha@example.com", name: "Kesha Williams", agree: true })).toEqual({});
    const e = checkCustomerSignup({ email: "kesha@", name: "Kesha", agree: false });
    expect(Object.keys(e).sort()).toEqual(["agree", "email", "name"]);
  });
});

describe("phone numbers", () => {
  it("tidies local St. Vincent numbers however they're typed", () => {
    for (const typed of ["4561234", "784 456 1234", "(784) 456-1234", "+1 784 456 1234", "1-784-456-1234"]) {
      expect(normalisePhone(typed)).toBe("+1 784 456 1234");
    }
  });
  it("keeps other international numbers and rejects nonsense", () => {
    expect(normalisePhone("+44 20 7946 0958")).toBe("+442079460958");
    expect(normalisePhone("call me")).toBeNull();
    expect(normalisePhone("12345")).toBeNull();
    expect(normalisePhone("")).toBeNull();
  });
});

describe("addresses", () => {
  it("needs a street and a town, and keeps directions short", () => {
    expect(checkAddress({ label: "Home", line: "12 Bay Street", area: "Kingstown", notes: "" })).toEqual({});
    expect(Object.keys(checkAddress({ label: "", line: "12", area: "", notes: "x".repeat(201) })).sort()).toEqual(["area", "line", "notes"]);
  });
});

describe("staff and shoppers", () => {
  const shopper = { id: "c", role: "customer" as const };
  it("lets the master and permitted staff block shoppers", () => {
    const master: Actor = { id: "m", role: "master", status: "active" };
    const blocker: Actor = { id: "a", role: "admin", status: "active", permissions: { ...NO_PERMISSIONS, blockAccounts: true } };
    expect(whyNot(master, "block", shopper)).toBeNull();
    expect(whyNot(blocker, "block", shopper)).toBeNull();
    expect(whyNot({ ...blocker, permissions: NO_PERMISSIONS }, "block", shopper)).not.toBeNull();
  });
  it("never lets shoppers manage accounts, and never 'approves' a shopper", () => {
    const actor: Actor = { id: "c2", role: "customer", status: "active" };
    expect(whyNot(actor, "block", { id: "v", role: "vendor" })).not.toBeNull();
    expect(whyNot({ id: "m", role: "master", status: "active" }, "approveVendor", shopper)).not.toBeNull();
  });
});
