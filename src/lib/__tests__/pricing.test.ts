import { describe, expect, it } from "vitest";
import { cleanBasket, MAX_QTY, priceBasket, type PricedProduct } from "../pricing";

const p = (id: string, vendorId: string, priceCents: number, available = true, shop: Partial<PricedProduct> = {}): PricedProduct => ({
  id, name: `Item ${id}`, priceCents, vendorId, vendorName: `Shop ${vendorId}`, available, shopOpen: true, shopLabel: "Open 24 hours", offers: ["delivery", "pickup"], ...shop,
});
const catalogue = new Map([p("a", "v1", 1000), p("b", "v1", 250), p("c", "v2", 2000), p("gone", "v2", 500, false)].map((x) => [x.id, x]));
const evening = new Date("2026-12-25T02:00:00Z"); // 10 p.m. in St. Vincent
const lateNight = new Date("2026-12-25T06:00:00Z"); // 2 a.m.

describe("cleanBasket", () => {
  it("merges repeats, drops junk and caps quantities", () => {
    expect(cleanBasket([{ productId: "a", qty: 2 }, { productId: "a", qty: 1 }, { productId: "b", qty: 0 }, { productId: "x y", qty: 1 }, null, "a", { productId: "c", qty: 1.5 }, { productId: "c", qty: 99 }])).toEqual([
      { productId: "a", qty: 3 },
      { productId: "c", qty: MAX_QTY },
    ]);
    expect(cleanBasket("nonsense")).toEqual([]);
  });
});

describe("priceBasket", () => {
  it("makes one order per shop with delivery and a 5% service fee, using the server's prices", () => {
    const q = priceBasket([{ productId: "a", qty: 2 }, { productId: "b", qty: 1 }, { productId: "c", qty: 1 }], catalogue, "delivery", evening);
    expect(q.orders.map((o) => [o.vendorId, o.subtotalCents, o.deliveryFeeCents, o.serviceFeeCents, o.totalCents])).toEqual([
      ["v1", 2250, 500, 113, 2863],
      ["v2", 2000, 500, 100, 2600],
    ]);
    expect(q.totalCents).toBe(5463);
    expect(q.problem).toBeNull();
  });
  it("charges no delivery for pickup and a little more after midnight", () => {
    expect(priceBasket([{ productId: "c", qty: 1 }], catalogue, "pickup", evening).orders[0].deliveryFeeCents).toBe(0);
    expect(priceBasket([{ productId: "c", qty: 1 }], catalogue, "delivery", lateNight).orders[0].deliveryFeeCents).toBe(800);
  });
  it("leaves out products that are gone or unknown", () => {
    const q = priceBasket([{ productId: "gone", qty: 1 }, { productId: "nope", qty: 1 }, { productId: "b", qty: 1 }], catalogue, "pickup", evening);
    expect(q.unavailable).toEqual([{ productId: "gone", choices: [], name: "Item gone" }, { productId: "nope", choices: [], name: null }]);
    expect(q.orders).toHaveLength(1);
  });
  it("refuses more than five shops at once", () => {
    const many = new Map(Array.from({ length: 6 }, (_, i) => p(`p${i}`, `v${i}`, 100)).map((x) => [x.id, x]));
    expect(priceBasket([...many.keys()].map((productId) => ({ productId, qty: 1 })), many, "pickup", evening).problem).toMatch(/up to 5 shops/);
  });
  it("blocks a shop that is closed, or doesn't offer the chosen delivery or pickup", () => {
    const shops = new Map([p("x", "closed", 500, true, { shopOpen: false, shopLabel: "Closed · opens 8 p.m." }), p("y", "pickupOnly", 500, true, { offers: ["pickup"] })].map((x) => [x.id, x]));
    const closed = priceBasket([{ productId: "x", qty: 1 }], shops, "pickup", evening);
    expect(closed.orders[0].problem).toBe("Closed · opens 8 p.m.");
    expect(closed.problem).toBe("Shop closed: Closed · opens 8 p.m.");
    expect(priceBasket([{ productId: "y", qty: 1 }], shops, "delivery", evening).problem).toMatch(/doesn't deliver/);
    expect(priceBasket([{ productId: "y", qty: 1 }], shops, "pickup", evening).problem).toBeNull();
  });
});
