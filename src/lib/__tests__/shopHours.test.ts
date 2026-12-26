import { describe, expect, it } from "vitest";
import { availability, dayFromForm, minutesToTime, offersLabel, parseHours, timeToMinutes } from "../shopHours";

// St. Vincent is UTC-4: 03:00 UTC on a Saturday is 11 p.m. Friday locally.
const friday11pm = new Date("2026-12-26T03:00:00Z");
const saturday2am = new Date("2026-12-26T06:00:00Z");
const saturday4am = new Date("2026-12-26T08:00:00Z");
const lateWeek = Array.from({ length: 7 }, () => ({ open: 20 * 60, close: 27 * 60 })); // 8 p.m. – 3 a.m. every day
const shop = (over = {}) => ({ hours: lateWeek, offersDelivery: true, offersPickup: true, paused: false, ...over });

describe("reading saved hours", () => {
  it("accepts 24 hours or seven days, and treats junk as 24 hours", () => {
    expect(parseHours('"always"')).toBe("always");
    expect(parseHours(JSON.stringify([null, ...lateWeek.slice(1)]))).toEqual([null, ...lateWeek.slice(1)]);
    expect(parseHours("not json")).toBe("always");
    expect(parseHours("[1,2]")).toBe("always");
    expect(parseHours(JSON.stringify(Array(7).fill({ open: 600, close: 500 })))).toEqual(Array(7).fill(null));
  });
});

describe("hours from the form", () => {
  it("reads times, and a closing time before the opening time means after midnight", () => {
    expect(timeToMinutes("21:30")).toBe(1290);
    expect(timeToMinutes("24:00")).toBeNull();
    expect(minutesToTime(27 * 60)).toBe("03:00");
    expect(dayFromForm("20:00", "03:00")).toEqual({ open: 1200, close: 1620 });
    expect(dayFromForm("09:00", "17:00")).toEqual({ open: 540, close: 1020 });
    expect(dayFromForm("06:00", "06:00")).toEqual({ open: 360, close: 1800 });
    expect(dayFromForm("", "03:00")).toHaveProperty("error");
  });
});

describe("can the shop take an order now?", () => {
  it("is open late, including after midnight, and closed after closing time", () => {
    expect(availability(shop(), friday11pm)).toMatchObject({ open: true, label: "Open · closes 3 a.m." });
    expect(availability(shop(), saturday2am).open).toBe(true);
    expect(availability(shop(), saturday4am)).toMatchObject({ open: false, label: "Closed · opens 8 p.m." });
  });
  it("is closed when paused, and lists what it offers", () => {
    expect(availability(shop({ paused: true }), friday11pm)).toMatchObject({ open: false, label: "Not taking orders right now" });
    expect(availability(shop({ hours: "always", offersDelivery: false }), saturday4am)).toEqual({ open: true, label: "Open 24 hours", offers: ["pickup"] });
    expect(offersLabel(["pickup"])).toBe("Pickup only");
    expect(offersLabel(["delivery", "pickup"])).toBe("Delivery and pickup");
  });
});
