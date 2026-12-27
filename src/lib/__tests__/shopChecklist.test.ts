import { describe, expect, it } from "vitest";
import { shopChecklist, type ShopFacts } from "../shopChecklist";

const brandNew: ShopFacts = {
  emailConfirmed: true,
  approval: "pending",
  hasLogo: false,
  productsWithPhoto: 0,
  hoursSet: false,
  offersDelivery: true,
  offersPickup: true,
  deliveryChosen: false,
  hasPickupSpot: false,
  phoneAlerts: false,
};
const allDone: ShopFacts = {
  ...brandNew,
  approval: "approved",
  hasLogo: true,
  productsWithPhoto: 5,
  hoursSet: true,
  deliveryChosen: true,
  hasPickupSpot: true,
};

describe("shop checklist", () => {
  it("a new shop has only its email done, and staff see what is missing", () => {
    const l = shopChecklist(brandNew);
    expect([l.done, l.total, l.ready]).toEqual([1, 6, false]);
    expect(l.missing).toEqual([
      "waiting for approval",
      "no logo",
      "0 of 3 products with photos",
      "hours not set",
      "no delivery areas and fees or pickup spot",
    ]);
  });

  it("is ready when everything required is saved; phone alerts are recommended, not required", () => {
    const l = shopChecklist(allDone);
    expect(l.ready).toBe(true);
    expect(l.missing).toEqual([]);
    expect(l.steps.find((s) => s.key === "alerts")).toMatchObject({
      done: false,
      required: false,
    });
    expect(
      shopChecklist({ ...allDone, phoneAlerts: true }).steps.find(
        (s) => s.key === "alerts",
      )?.done,
    ).toBe(true);
  });

  it("needs 3 products with photos", () => {
    const two = shopChecklist({ ...allDone, productsWithPhoto: 2 });
    expect(two.ready).toBe(false);
    expect(two.steps.find((s) => s.key === "products")?.label).toContain(
      "(2 of 3)",
    );
    expect(
      shopChecklist({ ...allDone, productsWithPhoto: 9 }).steps.find(
        (s) => s.key === "products",
      )?.label,
    ).toContain("(3 of 3)");
  });

  it("only asks for what the shop offers: delivery-only needs areas, pickup-only needs a spot", () => {
    const deliveryOnly = {
      ...allDone,
      offersPickup: false,
      hasPickupSpot: false,
    };
    expect(shopChecklist(deliveryOnly).ready).toBe(true);
    expect(
      shopChecklist({ ...deliveryOnly, deliveryChosen: false }).missing,
    ).toEqual(["no delivery areas and fees"]);
    const pickupOnly = {
      ...allDone,
      offersDelivery: false,
      deliveryChosen: false,
    };
    expect(shopChecklist(pickupOnly).ready).toBe(true);
    expect(
      shopChecklist({ ...pickupOnly, hasPickupSpot: false }).missing,
    ).toEqual(["no pickup spot"]);
  });

  it("the delivery and pickup step waits for hours (unsaved hours mean the default 'delivery and pickup')", () => {
    const l = shopChecklist({ ...allDone, hoursSet: false });
    expect(l.steps.find((s) => s.key === "handover")?.done).toBe(false);
    expect(l.missing).toEqual(["hours not set", "hours and options not saved"]);
  });

  it("says clearly when a shop was rejected or the email isn't confirmed", () => {
    expect(shopChecklist({ ...allDone, approval: "rejected" }).missing).toEqual(
      ["rejected"],
    );
    expect(
      shopChecklist({ ...allDone, emailConfirmed: false }).missing,
    ).toEqual(["email not confirmed"]);
  });
});
