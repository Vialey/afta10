import { describe, expect, it } from "vitest";
import { hashPassword, passwordProblem, verifyPassword } from "../auth/password";
import { NO_PERMISSIONS, whyNot, type Actor } from "../auth/permissions";
import { swatch } from "../palette";
import { computeStats, parseRange, previousRange, svDate, type StatOrder } from "../stats";
import { sniffImage } from "../storage";
import { ageOn, checkProduct, checkVendorSignup } from "../validation";

describe("passwords", () => {
  it("hashes and verifies, rejecting wrong passwords", async () => {
    const h = await hashPassword("night-market-2026");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("night-market-2026", h)).toBe(true);
    expect(await verifyPassword("night-market-2027", h)).toBe(false);
  });
  it("asks for a reasonable password", () => {
    expect(passwordProblem("short1")).not.toBeNull();
    expect(passwordProblem("onlyletterslong")).not.toBeNull();
    expect(passwordProblem("letters-and-1-number")).toBeNull();
  });
});

describe("master and admin permissions", () => {
  const master: Actor = { id: "m", role: "master", status: "active" };
  const fullAdmin: Actor = { id: "a1", role: "admin", status: "active", permissions: { blockAccounts: true, removeAccounts: true, manageOperations: true } };
  const blockOnly: Actor = { id: "a2", role: "admin", status: "active", permissions: { ...NO_PERMISSIONS, blockAccounts: true } };
  const vendor = { id: "v", role: "vendor" as const };
  const otherAdmin = { id: "a3", role: "admin" as const };
  const masterTarget = { id: "m", role: "master" as const };

  it("lets the master do everything to vendors and admins", () => {
    for (const action of ["block", "unblock", "remove", "restore"] as const) {
      expect(whyNot(master, action, vendor)).toBeNull();
      expect(whyNot(master, action, otherAdmin)).toBeNull();
    }
    expect(whyNot(master, "approveVendor", vendor)).toBeNull();
  });
  it("never lets anyone block or remove the master, including the master itself", () => {
    expect(whyNot(fullAdmin, "block", masterTarget)).not.toBeNull();
    expect(whyNot(fullAdmin, "remove", masterTarget)).not.toBeNull();
    expect(whyNot(master, "block", masterTarget)).not.toBeNull();
  });
  it("limits admins to the permissions the master gave them", () => {
    expect(whyNot(blockOnly, "block", vendor)).toBeNull();
    expect(whyNot(blockOnly, "remove", vendor)).toMatch(/permission/);
    expect(whyNot(blockOnly, "approveVendor", vendor)).toMatch(/permission/);
  });
  it("stops admins acting on other admins", () => {
    expect(whyNot(fullAdmin, "block", otherAdmin)).toMatch(/Only the master/);
  });
  it("stops blocked staff and vendors from acting", () => {
    expect(whyNot({ ...fullAdmin, status: "blocked" }, "block", vendor)).not.toBeNull();
    expect(whyNot({ id: "v2", role: "vendor", status: "active" }, "block", vendor)).not.toBeNull();
  });
});

describe("vendor sign-up checks", () => {
  const ok = {
    email: "shop@example.com",
    password: "x",
    legalName: "Jordan Baptiste",
    dateOfBirth: "1990-05-01",
    businessName: "Roti Corner",
    addressLine: "12 Middle Street",
    area: "Kingstown",
    agree: true,
  };
  it("accepts a complete form", () => expect(checkVendorSignup(ok, "2026-12-24")).toEqual({}));
  it("requires 18+ and a full legal name", () => {
    expect(checkVendorSignup({ ...ok, dateOfBirth: "2010-01-01" }, "2026-12-24").dateOfBirth).toMatch(/18/);
    expect(checkVendorSignup({ ...ok, legalName: "Jordan" }, "2026-12-24").legalName).toBeTruthy();
    expect(ageOn("2008-12-25", "2026-12-24")).toBe(17);
    expect(ageOn("2008-12-24", "2026-12-24")).toBe(18);
  });
  it("checks product prices in whole cents", () => {
    expect(checkProduct({ name: "Roti", description: "", category: "hot-food", price: "18.5", color: "purple" })).toEqual({ errors: {}, priceCents: 1850 });
    expect(checkProduct({ name: "Roti", description: "", category: "hot-food", price: "abc", color: "" }).errors.price).toBeTruthy();
    expect(checkProduct({ name: "Roti", description: "", category: "cars", price: "5", color: "" }).errors.category).toBeTruthy();
  });
  it("falls back to the brand colour for unknown swatches", () => expect(swatch("nope").key).toBe("night"));
});

describe("uploads", () => {
  it("recognises real image bytes, not file names", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("jpg");
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("png");
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});

describe("sales statistics (St. Vincent days)", () => {
  // 11:30 p.m. on Dec 20 in St. Vincent is 03:30 UTC on Dec 21.
  const o = (iso: string, cents: number, status: StatOrder["status"] = "completed"): StatOrder => ({
    placedAt: new Date(iso),
    status,
    subtotalCents: cents,
    items: [{ name: "Roti", qty: 1, priceCents: cents }],
  });
  const orders = [o("2026-12-21T03:30:00Z", 2000), o("2026-12-21T05:10:00Z", 1500), o("2026-12-22T02:00:00Z", 1000, "cancelled"), o("2026-12-25T03:00:00Z", 900)];

  it("puts late-night orders on the right local day and hour", () => {
    expect(svDate(new Date("2026-12-21T03:30:00Z"))).toBe("2026-12-20");
    const s = computeStats(orders, { from: "2026-12-20", to: "2026-12-21" });
    expect(s.revenueCents).toBe(3500);
    expect(s.orders).toBe(2);
    expect(s.cancelled).toBe(1);
    expect(s.byDay).toEqual([
      { date: "2026-12-20", revenueCents: 2000, orders: 1 },
      { date: "2026-12-21", revenueCents: 1500, orders: 1 },
    ]);
    expect(s.byHour[23].orders).toBe(1);
    expect(s.byHour[1].orders).toBe(1);
    expect(s.averageOrderCents).toBe(1750);
  });
  it("reads ranges safely and compares with the period before", () => {
    expect(parseRange("2026-12-31", "2026-12-01", "2026-12-24")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(parseRange(undefined, "garbage", "2026-12-24")).toEqual({ from: "2026-11-25", to: "2026-12-24" });
    expect(previousRange({ from: "2026-12-11", to: "2026-12-20" })).toEqual({ from: "2026-12-01", to: "2026-12-10" });
    const s = computeStats(orders, { from: "2026-12-20", to: "2026-12-21" }, [o("2026-12-15T03:00:00Z", 1750)]);
    expect(s.changeVsPrevious).toBe(1);
  });
});
