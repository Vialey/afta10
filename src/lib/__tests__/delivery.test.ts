import { describe, expect, it } from "vitest";
import { AREAS, canonicalArea } from "../areas";
import { checkDeliveryForm, DEFAULT_PLAN, deliveryFee, deliversToLabel, feeRangeLabel, moneyToCents, parseDeliveryPlan, type DeliveryPlan } from "../delivery";
import { priceBasket, type PricedProduct } from "../pricing";

const evening = new Date("2026-12-25T02:00:00Z"); // 10 p.m. in St. Vincent
const lateNight = new Date("2026-12-25T06:00:00Z"); // 2 a.m.
const areasPlan: DeliveryPlan = { everywhereCents: null, fees: { Kingstown: 500, "Arnos Vale": 800, Bequia: 2500 }, minOrderCents: 0, lateExtraCents: 200 };

describe("areas", () => {
  it("has no repeats and understands other spellings", () => {
    expect(new Set(AREAS).size).toBe(AREAS.length);
    expect(canonicalArea("  kingstown ")).toBe("Kingstown");
    expect(canonicalArea("ARNOS   VALE")).toBe("Arnos Vale");
    expect(canonicalArea("Port Elizabeth")).toBe("Bequia");
    expect(canonicalArea("Atlantis")).toBeNull();
    expect(canonicalArea("")).toBeNull();
  });

  it("understands parishes, including how existing shops wrote them", () => {
    expect(canonicalArea("St. George, St. Vincent")).toBe("St. George");
    expect(canonicalArea("saint andrew")).toBe("St. Andrew");
    expect(canonicalArea("St Patrick parish")).toBe("St. Patrick");
    expect(canonicalArea("Charlotte")).toBe("Charlotte");
    expect(canonicalArea("Georgetown")).toBe("Georgetown");
  });
});

describe("parseDeliveryPlan", () => {
  it("falls back to the old placeholder when nothing (or nonsense) is saved", () => {
    expect(parseDeliveryPlan(null)).toEqual(DEFAULT_PLAN);
    expect(parseDeliveryPlan("not json")).toEqual(DEFAULT_PLAN);
    expect(parseDeliveryPlan(JSON.stringify({ everywhereCents: null, fees: {} }))).toEqual(DEFAULT_PLAN);
    expect(parseDeliveryPlan(JSON.stringify({ everywhereCents: -5 }))).toEqual(DEFAULT_PLAN);
  });
  it("keeps only listed areas with sensible fees", () => {
    const plan = parseDeliveryPlan(JSON.stringify({ everywhereCents: null, fees: { kingstown: 500, Atlantis: 100, Bequia: 1.5, Villa: 99_999_999 }, minOrderCents: 2000, lateExtraCents: 300 }));
    expect(plan).toEqual({ everywhereCents: null, fees: { Kingstown: 500 }, minOrderCents: 2000, lateExtraCents: 300 });
    expect(parseDeliveryPlan(JSON.stringify(areasPlan))).toEqual(areasPlan);
  });
});

describe("deliveryFee", () => {
  it("charges the area's fee, plus the late extra after midnight", () => {
    expect(deliveryFee(areasPlan, "Arnos Vale", 1000, evening)).toEqual({ ok: true, feeCents: 800 });
    expect(deliveryFee(areasPlan, "arnos vale", 1000, lateNight)).toEqual({ ok: true, feeCents: 1000 });
    expect(deliveryFee(DEFAULT_PLAN, "Anywhere at all", 1000, lateNight)).toEqual({ ok: true, feeCents: 800 });
  });
  it("refuses areas the shop didn't choose, unlisted areas, and orders under the minimum", () => {
    expect(deliveryFee(areasPlan, "Villa", 1000, evening)).toEqual({ ok: false, reason: expect.stringMatching(/doesn't deliver to Villa/) });
    expect(deliveryFee(areasPlan, "Atlantis", 1000, evening)).toEqual({ ok: false, reason: expect.stringMatching(/isn't on the list/) });
    expect(deliveryFee({ ...areasPlan, minOrderCents: 2000 }, "Kingstown", 1999, evening)).toEqual({ ok: false, reason: expect.stringMatching(/at least EC\$ ?20\.00/) });
    expect(deliveryFee({ ...areasPlan, minOrderCents: 2000 }, "Kingstown", 2000, evening)).toEqual({ ok: true, feeCents: 500 });
  });
  it("shows the lowest fee before an address is chosen", () => {
    expect(deliveryFee(areasPlan, undefined, 1000, evening)).toEqual({ ok: true, feeCents: 500 });
  });
});

describe("labels", () => {
  it("describes where a shop delivers", () => {
    expect(deliversToLabel(DEFAULT_PLAN)).toBe("Delivers everywhere");
    expect(deliversToLabel(areasPlan)).toBe("Delivers to Arnos Vale, Kingstown and Bequia");
    const many = { ...areasPlan, fees: Object.fromEntries(AREAS.slice(0, 6).map((a) => [a, 500])) };
    expect(deliversToLabel(many)).toBe(`Delivers to ${AREAS.slice(0, 3).join(", ")} and 3 more`);
    expect(feeRangeLabel(areasPlan)).toMatch(/5\.00.*25\.00/);
  });
});

describe("checkDeliveryForm", () => {
  it("reads money boxes", () => {
    expect(moneyToCents("5", 20_000)).toBe(500);
    expect(moneyToCents("EC$ 7.5", 20_000)).toBe(750);
    expect(moneyToCents("", 20_000)).toBe(0);
    expect(moneyToCents("", 20_000, false)).toBeNull();
    expect(moneyToCents("five", 20_000)).toBeNull();
    expect(moneyToCents("-2", 20_000)).toBeNull();
    expect(moneyToCents("300", 20_000)).toBeNull();
  });
  it("accepts one fee everywhere, or ticked areas with fees", () => {
    expect(checkDeliveryForm({ mode: "everywhere", everywhere: "6", areas: {}, minOrder: "", lateExtra: "2" })).toEqual({
      plan: { everywhereCents: 600, fees: {}, minOrderCents: 0, lateExtraCents: 200 },
    });
    expect(checkDeliveryForm({ mode: "areas", everywhere: "", areas: { Kingstown: "5", Bequia: "0", Atlantis: "3" }, minOrder: "20", lateExtra: "" })).toEqual({
      plan: { everywhereCents: null, fees: { Kingstown: 500, Bequia: 0 }, minOrderCents: 2000, lateExtraCents: 0 },
    });
  });
  it("explains what's wrong", () => {
    expect(checkDeliveryForm({ mode: "areas", everywhere: "", areas: {}, minOrder: "", lateExtra: "" })).toEqual({ errors: { areas: expect.any(String) } });
    const bad = checkDeliveryForm({ mode: "areas", everywhere: "", areas: { Kingstown: "" }, minOrder: "lots", lateExtra: "99" });
    expect("errors" in bad && Object.keys(bad.errors).sort()).toEqual(["fee-Kingstown", "lateExtra", "minOrder"]);
    expect(checkDeliveryForm({ mode: "everywhere", everywhere: "", areas: {}, minOrder: "", lateExtra: "" })).toEqual({ errors: { everywhere: expect.any(String) } });
  });
});

describe("priceBasket with delivery areas", () => {
  const p = (id: string, vendorId: string, priceCents: number, delivery?: DeliveryPlan): PricedProduct => ({
    id, name: `Item ${id}`, priceCents, vendorId, vendorName: `Shop ${vendorId}`, available: true, shopOpen: true, shopLabel: "Open 24 hours", offers: ["delivery", "pickup"], delivery,
  });
  const catalogue = new Map([p("a", "v1", 1000, areasPlan), p("b", "v2", 1000)].map((x) => [x.id, x]));
  const lines = [{ productId: "a", qty: 1 }, { productId: "b", qty: 1 }];

  it("uses each shop's own fee for the address's area", () => {
    const q = priceBasket(lines, catalogue, "delivery", evening, "Arnos Vale");
    expect(q.orders.map((o) => [o.vendorId, o.deliveryFeeCents, o.deliveryFeeFrom])).toEqual([["v1", 800, false], ["v2", 500, false]]);
    expect(q.problem).toBeNull();
  });
  it("shows 'from' fees before an address is chosen", () => {
    const q = priceBasket(lines, catalogue, "delivery", evening);
    expect(q.orders.map((o) => [o.deliveryFeeCents, o.deliveryFeeFrom])).toEqual([[500, true], [500, false]]);
  });
  it("blocks delivery to an area the shop doesn't serve, but not pickup", () => {
    const villa = priceBasket(lines, catalogue, "delivery", evening, "Villa");
    expect(villa.problem).toMatch(/Shop v1: This shop doesn't deliver to Villa/);
    expect(villa.orders.map((o) => o.deliveryRefused)).toEqual([true, false]);
    expect(priceBasket(lines, catalogue, "pickup", evening, "Villa").problem).toBeNull();
  });
});
