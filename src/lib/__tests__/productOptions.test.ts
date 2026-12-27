import { describe, expect, it } from "vitest";
import {
  cleanBasket,
  lineKey,
  priceBasket,
  type PricedProduct,
} from "../pricing";
import {
  checkOptionsForm,
  parseOptions,
  readRawGroups,
  resolveChoices,
  toRawGroups,
  type OptionGroup,
  type RawGroup,
} from "../productOptions";

const roti: OptionGroup[] = [
  {
    id: "gsize",
    name: "Size",
    pick: "one",
    required: true,
    max: 1,
    choices: [
      { id: "small", name: "Small", priceCents: 0, inStock: true },
      { id: "large", name: "Large", priceCents: 500, inStock: true },
    ],
  },
  {
    id: "gmeat",
    name: "Meat",
    pick: "one",
    required: false,
    max: 1,
    choices: [
      { id: "chick", name: "Chicken", priceCents: 0, inStock: true },
      { id: "goat", name: "Goat", priceCents: 300, inStock: false },
    ],
  },
  {
    id: "gxtra",
    name: "Extras",
    pick: "many",
    required: false,
    max: 2,
    choices: [
      { id: "chse", name: "Cheese", priceCents: 200, inStock: true },
      { id: "pepr", name: "Pepper", priceCents: 0, inStock: true },
      { id: "slaw", name: "Slaw", priceCents: 150, inStock: true },
    ],
  },
];

describe("choosing product options", () => {
  it("adds the extra prices and lists the choices in the shop's order", () => {
    expect(resolveChoices(roti, ["chse", "large"])).toEqual({
      ok: true,
      choices: ["large", "chse"],
      extraCents: 700,
      label: "Large, Cheese",
    });
    expect(resolveChoices([], [])).toEqual({
      ok: true,
      choices: [],
      extraCents: 0,
      label: null,
    });
  });

  it("refuses missing, doubled, sold-out, too many or unknown choices", () => {
    expect(resolveChoices(roti, [])).toMatchObject({
      ok: false,
      reason: "Choose size.",
    });
    expect(resolveChoices(roti, ["small", "large"])).toMatchObject({
      ok: false,
      reason: "Choose only one size.",
    });
    expect(resolveChoices(roti, ["small", "goat"])).toMatchObject({
      ok: false,
      reason: "Goat is sold out. Remove this item and choose again.",
    });
    expect(
      resolveChoices(roti, ["small", "chse", "pepr", "slaw"]),
    ).toMatchObject({ ok: false, reason: "Choose up to 2: extras." });
    expect(resolveChoices(roti, ["small", "nope"])).toMatchObject({
      ok: false,
    });
    expect(resolveChoices([], ["large"])).toMatchObject({ ok: false });
  });

  it("reads stored choices safely", () => {
    expect(parseOptions(JSON.stringify(roti))).toEqual(roti);
    expect(parseOptions(null)).toEqual([]);
    expect(parseOptions("not json")).toEqual([]);
    expect(
      parseOptions(
        JSON.stringify([
          {
            id: "g1aa",
            name: "X",
            choices: [{ id: "c1aa", name: "Y", priceCents: -5 }],
          },
        ]),
      ),
    ).toEqual([]);
  });
});

describe("pricing a cart with choices", () => {
  const p: PricedProduct = {
    id: "roti",
    name: "Roti",
    priceCents: 1500,
    vendorId: "v1",
    vendorName: "Shop",
    available: true,
    shopOpen: true,
    shopLabel: "Open",
    offers: ["pickup"],
    options: roti,
  };
  const catalogue = new Map([[p.id, p]]);

  it("keeps the same product with different choices on separate lines, and joins identical ones", () => {
    const lines = cleanBasket([
      { productId: "roti", qty: 1, choices: ["large", "chse"] },
      { productId: "roti", qty: 2, choices: ["chse", "large"] },
      { productId: "roti", qty: 1, choices: ["small"] },
      { productId: "roti", qty: 1, choices: ["BAD ID!"] },
    ]);
    expect(lines).toEqual([
      { productId: "roti", qty: 3, choices: ["chse", "large"] },
      { productId: "roti", qty: 1, choices: ["small"] },
      { productId: "roti", qty: 1 },
    ]);
    expect(lineKey(lines[0])).toBe("roti|chse,large");
  });

  it("charges the choices on the server and sets aside lines whose choices don't work", () => {
    const q = priceBasket(
      cleanBasket([
        { productId: "roti", qty: 2, choices: ["large", "chse"] },
        { productId: "roti", qty: 1 },
      ]),
      catalogue,
      "pickup",
      new Date(),
    );
    expect(q.orders[0].lines).toEqual([
      {
        productId: "roti",
        choices: ["chse", "large"],
        label: "Large, Cheese",
        name: "Roti",
        qty: 2,
        priceCents: 2200,
      },
    ]);
    expect(q.orders[0].subtotalCents).toBe(4400);
    expect(q.unavailable).toEqual([
      { productId: "roti", choices: [], name: "Roti", reason: "Choose size." },
    ]);
  });
});

describe("the shop's choices form", () => {
  let n = 0;
  const newId = () => `new${++n}aa`;
  const group = (patch: Partial<RawGroup> = {}): RawGroup => ({
    name: "Size",
    pick: "one",
    required: true,
    max: "",
    choices: [
      { name: "Small", price: "", inStock: true },
      { name: "Large", price: "5", inStock: true },
    ],
    ...patch,
  });

  it("saves groups, keeps existing ids and ignores empty rows", () => {
    const res = checkOptionsForm(
      [
        group({
          id: "gsize",
          choices: [
            { id: "small", name: " Small ", price: "", inStock: true },
            { name: "Large", price: "EC$5.50", inStock: true },
            { name: "", price: "", inStock: true },
          ],
        }),
        group({ name: "", choices: [{ name: "", price: "", inStock: true }] }),
      ],
      newId,
    );
    expect(res).toEqual({
      groups: [
        {
          id: "gsize",
          name: "Size",
          pick: "one",
          required: true,
          max: 1,
          choices: [
            { id: "small", name: "Small", priceCents: 0, inStock: true },
            { id: "new1aa", name: "Large", priceCents: 550, inStock: true },
          ],
        },
      ],
    });
    expect(checkOptionsForm([], newId)).toEqual({ groups: [] });
  });

  it("explains problems in plain words", () => {
    expect(checkOptionsForm(null, newId)).toHaveProperty("error");
    expect(checkOptionsForm([group({ name: "" })], newId)).toMatchObject({
      error: expect.stringContaining("give the group a name"),
    });
    expect(
      checkOptionsForm(
        [group({ choices: [{ name: "Small", price: "", inStock: true }] })],
        newId,
      ),
    ).toMatchObject({ error: "Size: add at least two choices to pick from." });
    expect(
      checkOptionsForm(
        [
          group({
            choices: [
              { name: "Small", price: "", inStock: true },
              { name: "small", price: "", inStock: true },
            ],
          }),
        ],
        newId,
      ),
    ).toMatchObject({ error: 'Size: "small" is listed twice.' });
    expect(
      checkOptionsForm(
        [
          group({
            choices: [
              { name: "Small", price: "abc", inStock: true },
              { name: "Large", price: "", inStock: true },
            ],
          }),
        ],
        newId,
      ),
    ).toMatchObject({
      error: expect.stringContaining("Size, Small: enter the extra price"),
    });
    expect(
      checkOptionsForm([group({ pick: "many", max: "0" })], newId),
    ).toMatchObject({ error: expect.stringContaining("whole number") });
    expect(
      checkOptionsForm(
        [
          group(),
          group({ name: "B" }),
          group({ name: "C" }),
          group({ name: "D" }),
        ],
        newId,
      ),
    ).toMatchObject({ error: "Up to 3 groups of choices per product." });
  });

  it("round-trips through the editor's rows", () => {
    const back = checkOptionsForm(
      readRawGroups(JSON.stringify(toRawGroups(roti))),
      newId,
    );
    expect(back).toEqual({ groups: roti });
    expect(readRawGroups("{bad")).toBeNull();
  });
});
