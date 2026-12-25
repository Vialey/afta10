import { describe, expect, it } from "vitest";
import { acceptDeadline, isExpired, shopperCanCancel, vendorMove } from "../orderFlow";

describe("order steps", () => {
  it("follows placed → accepted → ready → completed", () => {
    expect(vendorMove("placed", "accept")).toBe("accepted");
    expect(vendorMove("accepted", "ready")).toBe("ready");
    expect(vendorMove("ready", "complete")).toBe("completed");
    expect(vendorMove("accepted", "complete")).toBe("completed");
  });
  it("refuses steps out of order or on finished orders", () => {
    expect(vendorMove("placed", "ready")).toBeNull();
    expect(vendorMove("placed", "complete")).toBeNull();
    expect(vendorMove("accepted", "decline")).toBeNull();
    for (const a of ["accept", "decline", "ready", "complete", "cancel"] as const) {
      expect(vendorMove("completed", a)).toBeNull();
      expect(vendorMove("cancelled", a)).toBeNull();
    }
  });
  it("lets the shop decline new orders and cancel accepted ones, and the shopper cancel only before acceptance", () => {
    expect(vendorMove("placed", "decline")).toBe("cancelled");
    expect(vendorMove("ready", "cancel")).toBe("cancelled");
    expect(shopperCanCancel("placed")).toBe(true);
    expect(shopperCanCancel("accepted")).toBe(false);
  });
  it("expires new orders after 15 minutes", () => {
    const placed = new Date("2026-12-25T03:00:00Z");
    expect(acceptDeadline(placed).toISOString()).toBe("2026-12-25T03:15:00.000Z");
    expect(isExpired("placed", placed, new Date("2026-12-25T03:14:59Z"))).toBe(false);
    expect(isExpired("placed", placed, new Date("2026-12-25T03:15:00Z"))).toBe(true);
    expect(isExpired("accepted", placed, new Date("2026-12-25T05:00:00Z"))).toBe(false);
  });
});
