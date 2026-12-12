import { describe, expect, it } from "vitest";
import { filterMessage } from "../chatFilter";
import { getVendor } from "../data";
import { splitAndPrice } from "../fees";
import { atLocalTime, formatMinutes, isOpenAt, statusLabel } from "../hours";
import { formatEC } from "../money";
import { namesMatch } from "../providers";
import { MockPaymentProvider } from "../providers/mock";
import { searchItems, suggest } from "../search";

const at = (h: number, m = 0) => atLocalTime(h * 60 + m, new Date("2026-12-12T16:00:00Z"));

describe("opening hours (St. Vincent time)", () => {
  const kitchen = getVendor("kingstown-late-kitchen")!; // 5 p.m. to 2 a.m.
  it("is open in the evening and after midnight", () => {
    expect(isOpenAt(kitchen, at(23, 40))).toBe(true);
    expect(isOpenAt(kitchen, at(1, 30))).toBe(true);
  });
  it("is closed after closing and before opening", () => {
    expect(isOpenAt(kitchen, at(2, 0))).toBe(false);
    expect(isOpenAt(kitchen, at(12, 0))).toBe(false);
  });
  it("labels hours plainly", () => {
    expect(statusLabel(kitchen, at(23, 40))).toBe("Open · closes 2 a.m.");
    expect(statusLabel(kitchen, at(12, 0))).toBe("Closed · opens 5 p.m.");
    expect(statusLabel(getVendor("top-up-point")!, at(3))).toBe("Open 24 hours");
    expect(formatMinutes(1440)).toBe("midnight");
  });
});

describe("search", () => {
  it("tolerates typos and local words", () => {
    expect(searchItems({ q: "chiken roti", at: at(23) }).length).toBeGreaterThan(0);
    expect(searchItems({ q: "panadol", at: at(23) })[0].name).toMatch(/Pain relief/);
    expect(searchItems({ q: "digicel", at: at(23) })[0].name).toMatch(/Phone credit/);
  });
  it("puts open vendors first and can hide closed ones", () => {
    const all = searchItems({ q: "chicken roti", at: at(23) });
    expect(all.at(-1)!.vendorId).toBe("breakfast-roti-shop"); // closed at 11 p.m.
    const open = searchItems({ q: "chicken roti", openOnly: true, at: at(23) });
    expect(open.some((i) => i.vendorId === "breakfast-roti-shop")).toBe(false);
  });
  it("suggests products, vendors and categories", () => {
    const s = suggest("rot");
    expect(s.products.length).toBeGreaterThan(0);
    expect(s.vendors.map((v) => v.name)).toContain("Roti Corner");
  });
});

describe("chat filter", () => {
  it("hides phone numbers, emails, links and outside apps", () => {
    for (const text of ["call 784 456 1234", "seven eight four five five five", "mail me at a@b.com", "see www.shop.com", "WhatsApp me"]) {
      expect(filterMessage(text).flagged).toBe(true);
    }
    expect(filterMessage("call 784 456 1234").clean).toBe("call [hidden]");
  });
  it("leaves normal order messages alone", () => {
    for (const text of ["I'm outside the green gate", "Order 1041 ready?", "Total was EC$ 20.00, thanks"]) {
      expect(filterMessage(text).flagged).toBe(false);
    }
  });
});

describe("money and fees", () => {
  it("formats EC dollars from cents", () => expect(formatEC(1850)).toBe("EC$ 18.50"));
  it("splits a cart into one order per vendor, in whole cents", () => {
    const orders = splitAndPrice(
      [
        { itemId: "item-1", qty: 2 },
        { itemId: "item-9", qty: 1 },
      ],
      "delivery",
      false,
      at(23),
    );
    expect(orders).toHaveLength(2);
    for (const o of orders) {
      expect(Number.isInteger(o.totalCents)).toBe(true);
      expect(o.totalCents).toBe(o.subtotalCents + o.deliveryFeeCents + o.serviceFeeCents);
    }
  });
  it("adds the after-midnight fee and waives delivery for Plus members", () => {
    const late = splitAndPrice([{ itemId: "item-1", qty: 1 }], "delivery", false, at(1))[0];
    const evening = splitAndPrice([{ itemId: "item-1", qty: 1 }], "delivery", false, at(23))[0];
    expect(late.deliveryFeeCents - evening.deliveryFeeCents).toBe(300);
    expect(splitAndPrice([{ itemId: "item-1", qty: 1 }], "delivery", true, at(1))[0].deliveryFeeCents).toBe(0);
  });
});

describe("ID and card names", () => {
  it("matches names ignoring case and spacing", () => {
    expect(namesMatch("Jordan  Baptiste", "jordan baptiste")).toBe(true);
    expect(namesMatch("Jordan Baptiste", "J Baptiste")).toBe(false);
  });
});

describe("pretend payments (public demo)", () => {
  const card = { cardholderName: "Jordan Baptiste", expiry: "08/30", cvc: "123" };
  it("accepts the test card and keeps only the last 4 digits", async () => {
    const saved = await new MockPaymentProvider().saveCard({ ...card, number: "4242 4242 4242 4242" });
    expect(saved.last4).toBe("4242");
    expect(JSON.stringify(saved)).not.toContain("42424242");
  });
  it("refuses any number that is not a test card", async () => {
    await expect(new MockPaymentProvider().saveCard({ ...card, number: "4111 1111 1111 1111" })).rejects.toThrow(/test card/);
  });
});
