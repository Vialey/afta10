// SAMPLE DATA for the skeleton. Vendors, items and prices are invented.
// This file is replaced by the database (Prisma + PostgreSQL) in a later milestone.
import type { Category, CategorySlug, DayHours, Item, Vendor, WeeklyHours } from "./types";

const h = (hour: number, minute = 0) => hour * 60 + minute;
const everyDay = (open: number, close: number): WeeklyHours =>
  Array.from({ length: 7 }, (): DayHours => ({ open, close }));

export const CATEGORIES: Category[] = [
  {
    slug: "hot-food",
    name: "Hot food",
    blurb: "Roti, BBQ, fried chicken",
    tint: "#FDE7D9",
    slide: {
      eyebrow: "Hot food, late",
      headline: "Roti, BBQ and more, still cooking after midnight",
      text: "Order from kitchens open late across Kingstown, ready in 15 to 25 minutes.",
      bg: "#7C3410",
    },
  },
  {
    slug: "groceries",
    name: "Groceries",
    blurb: "Bread, milk, snacks",
    tint: "#E3F4E9",
    slide: {
      eyebrow: "Groceries",
      headline: "Forgot the bread and milk? We have you.",
      text: "Essentials from late mini-marts, delivered or ready for pickup.",
      bg: "#1E5A3A",
    },
  },
  {
    slug: "drinks",
    name: "Drinks",
    blurb: "Water, juice, soft drinks",
    tint: "#E0ECFB",
    slide: {
      eyebrow: "Cold drinks",
      headline: "Ice-cold water and drinks, any hour",
      text: "Six-packs, juice and soft drinks from shops open past 10.",
      bg: "#1B4A86",
    },
  },
  {
    slug: "pharmacy",
    name: "Pharmacy & care",
    blurb: "Pain relief, baby items",
    tint: "#EFE7FB",
    slide: {
      eyebrow: "Pharmacy and care",
      headline: "Pain relief and baby needs at night",
      text: "Over-the-counter medicine, formula and diapers from late pharmacies.",
      bg: "#4A2C82",
    },
  },
  {
    slug: "phone-topup",
    name: "Phone & top-up",
    blurb: "Credit, chargers",
    tint: "#FFF4D6",
    slide: {
      eyebrow: "Phone and top-up",
      headline: "Out of credit? Top up in seconds",
      text: "Phone credit and chargers, sent instantly or ready to collect.",
      bg: "#6A4800",
    },
  },
  {
    slug: "household",
    name: "Household",
    blurb: "Batteries, bulbs, quick fixes",
    tint: "#ECEAF2",
    slide: {
      eyebrow: "Household",
      headline: "Batteries, bulbs and quick fixes",
      text: "The small things you always run out of at the worst time.",
      bg: "#37324F",
    },
  },
  {
    slug: "services",
    name: "Services",
    blurb: "Late rides and more",
    tint: "#DDF3F2",
    slide: {
      eyebrow: "Late services",
      headline: "Need a ride home after 10?",
      text: "Book late-night rides from ID-verified drivers, paid in the app.",
      bg: "#0E3C47",
    },
  },
];

export const VENDORS: Vendor[] = [
  { id: "kingstown-late-kitchen", name: "Kingstown Late Kitchen", area: "Kingstown", distanceMi: 0.4, rating: 4.7, reviewCount: 212, hours: everyDay(h(17), h(26)), fulfilment: ["delivery", "pickup"] },
  { id: "roti-corner", name: "Roti Corner", area: "Kingstown", distanceMi: 1.1, rating: 4.6, reviewCount: 98, hours: everyDay(h(11), h(25)), fulfilment: ["delivery", "pickup"] },
  { id: "harbour-grill", name: "Harbour Grill", area: "Villa", distanceMi: 2.3, rating: 4.5, reviewCount: 64, hours: everyDay(h(18), h(25)), fulfilment: ["delivery", "pickup"] },
  { id: "night-mart", name: "Night Mart", area: "Arnos Vale", distanceMi: 1.8, rating: 4.6, reviewCount: 141, hours: everyDay(h(7), h(27)), fulfilment: ["delivery", "pickup"] },
  { id: "late-pharmacy", name: "Late Pharmacy", area: "Kingstown", distanceMi: 0.6, rating: 4.8, reviewCount: 77, hours: everyDay(h(8), h(24)), fulfilment: ["delivery", "pickup"] },
  { id: "top-up-point", name: "Top-Up Point", area: "Calliaqua", distanceMi: 3.0, rating: 4.9, reviewCount: 305, hours: "always", fulfilment: ["delivery", "pickup"] },
  { id: "breakfast-roti-shop", name: "Breakfast and Roti Shop", area: "Kingstown", distanceMi: 0.9, rating: 4.8, reviewCount: 330, hours: everyDay(h(6), h(14)), fulfilment: ["pickup"] },
  { id: "night-rides", name: "Night Rides", area: "Kingstown", distanceMi: 0.5, rating: 4.4, reviewCount: 52, hours: everyDay(h(20), h(28)), fulfilment: ["delivery"] },
];

type Row = [string, string, CategorySlug, number, number, string, string];
const ROWS: Row[] = [
  ["Chicken roti, large", "kingstown-late-kitchen", "hot-food", 1800, 15, "curry wrap", "Curried chicken and potato in a soft dhalpuri skin."],
  ["Fish roti", "kingstown-late-kitchen", "hot-food", 2000, 15, "wrap", "Seasoned fish and potato roti."],
  ["Boneless chicken roti with pumpkin", "roti-corner", "hot-food", 2000, 20, "wrap", "Boneless curry chicken with pumpkin."],
  ["Beef roti", "roti-corner", "hot-food", 2200, 20, "wrap", "Slow-cooked curry beef roti."],
  ["BBQ chicken and fries", "harbour-grill", "hot-food", 2500, 20, "grill", "Quarter BBQ chicken with fries."],
  ["Curry chicken roti and soft drink", "harbour-grill", "hot-food", 2400, 25, "wrap combo", "Roti plus a 20 oz soft drink."],
  ["Bread, eggs and milk bundle", "night-mart", "groceries", 2250, 10, "breakfast", "Sliced bread, 6 eggs and 1 litre of milk."],
  ["Frozen chicken roti, 2 pack", "night-mart", "groceries", 1650, 5, "wrap", "Heat at home in 5 minutes."],
  ["Bottled water, 6 pack", "night-mart", "drinks", 900, 5, "water", "Six 500 ml bottles."],
  ["Soft drinks, 2 litre", "night-mart", "drinks", 750, 5, "soda", "Assorted flavours."],
  ["AA batteries, 4 pack", "night-mart", "household", 1200, 5, "battery", "Alkaline AA batteries."],
  ["LED light bulb", "night-mart", "household", 950, 5, "bulb lamp", "Standard screw fitting, warm white."],
  ["Pain relief tablets, 24 pack", "late-pharmacy", "pharmacy", 975, 5, "paracetamol panadol headache", "Paracetamol 500 mg."],
  ["Baby formula, 400 g", "late-pharmacy", "pharmacy", 3800, 5, "infant milk", "Stage 1 infant formula."],
  ["Diapers, size 3", "late-pharmacy", "pharmacy", 3200, 5, "nappies baby", "Pack of 30."],
  ["Phone credit, EC$ 20", "top-up-point", "phone-topup", 2000, 0, "topup flow digicel airtime", "Sent to your number straight away."],
  ["Phone charger, USB-C", "top-up-point", "phone-topup", 2500, 5, "cable", "1 m cable and wall plug."],
  ["Bake and saltfish", "breakfast-roti-shop", "hot-food", 1200, 10, "breakfast", "Fried bake with saltfish."],
  ["Chicken roti", "breakfast-roti-shop", "hot-food", 1700, 15, "wrap", "Classic chicken roti."],
  ["Late-night ride, up to 5 miles", "night-rides", "services", 3000, 10, "taxi transport", "ID-verified driver, paid in the app."],
];

export const ITEMS: Item[] = ROWS.map(([name, vendorId, category, priceCents, prepMinutes, tags, description], i) => ({
  id: `item-${i + 1}`,
  vendorId,
  category,
  name,
  description,
  priceCents,
  prepMinutes,
  tags: tags.split(" "),
}));

export const getVendor = (id: string) => VENDORS.find((v) => v.id === id);
export const getItem = (id: string) => ITEMS.find((i) => i.id === id);
export const getCategory = (slug: string) => CATEGORIES.find((c) => c.slug === slug);
