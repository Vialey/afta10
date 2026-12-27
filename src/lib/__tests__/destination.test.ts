// After sign-in, each account goes to its own place whichever public sign-in page it used.
import { describe, expect, it } from "vitest";
import { afterSignIn, safeNext } from "../auth/destination";

const verified = new Date();
describe("where people go after signing in", () => {
  it("shops go to the shop account, even from the shopper page", () => {
    expect(afterSignIn({ role: "vendor", emailVerifiedAt: verified }, "/checkout")).toBe("/vendor-account");
    expect(afterSignIn({ role: "vendor", emailVerifiedAt: null })).toBe("/vendor-account/verify");
  });
  it("shoppers go to their account or back where they were, even from the shop page", () => {
    expect(afterSignIn({ role: "customer", emailVerifiedAt: verified })).toBe("/account");
    expect(afterSignIn({ role: "customer", emailVerifiedAt: verified }, "/checkout")).toBe("/checkout");
    expect(afterSignIn({ role: "customer", emailVerifiedAt: null }, "/checkout")).toBe("/account/verify");
  });
  it("never sends anyone to another website", () => {
    for (const bad of ["//evil.example", "/\\evil.example", "https://evil.example", "evil"]) expect(safeNext(bad, "/account")).toBe("/account");
  });
});
