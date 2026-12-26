import { describe, expect, it } from "vitest";
import { acceptDeadline, checkPickupSpot, isExpired, pickupSpotFor, shopperCanCancel, vendorMove } from "../orderFlow";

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

describe("pickup spot", () => {
  it("is required when the shop offers pickup, and optional otherwise", () => {
    expect(checkPickupSpot("   ", true)).toHaveProperty("error");
    expect(checkPickupSpot("", false)).toEqual({ value: null });
    expect(checkPickupSpot("  Front counter,\n Arnos Vale  ", true)).toEqual({ value: "Front counter, Arnos Vale" });
  });
  it("refuses contact details, links, and very short or long text", () => {
    expect(checkPickupSpot("Call me on 784 555 1234", true)).toHaveProperty("error");
    expect(checkPickupSpot("See www.example.com", true)).toHaveProperty("error");
    expect(checkPickupSpot("DM me on Instagram", true)).toHaveProperty("error");
    expect(checkPickupSpot("Here", true)).toHaveProperty("error");
    expect(checkPickupSpot("x".repeat(201), true)).toHaveProperty("error");
  });
  it("is shown only on accepted or ready pickup orders", () => {
    const spot = "Front counter";
    expect(pickupSpotFor({ fulfilment: "pickup", status: "placed" }, spot)).toBeNull();
    expect(pickupSpotFor({ fulfilment: "pickup", status: "accepted" }, spot)).toBe(spot);
    expect(pickupSpotFor({ fulfilment: "pickup", status: "ready" }, spot)).toBe(spot);
    expect(pickupSpotFor({ fulfilment: "pickup", status: "completed" }, spot)).toBeNull();
    expect(pickupSpotFor({ fulfilment: "pickup", status: "cancelled" }, spot)).toBeNull();
    expect(pickupSpotFor({ fulfilment: "delivery", status: "accepted" }, spot)).toBeNull();
    expect(pickupSpotFor({ fulfilment: "pickup", status: "accepted" }, null)).toBeNull();
  });
});
