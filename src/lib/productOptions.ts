// Product choices ("options"): e.g. Size (pick one), Meat (pick one), Extras (pick any, up to 3). Pure and tested.
// Stored on products.options as JSON. The browser only ever sends the ids of the choices ticked; the server works out
// the price from the shop's own list with resolveChoices, so prices can't be changed in the browser.
import { moneyToCents } from "./delivery";

export const MAX_GROUPS = 3;
export const MAX_CHOICES = 10;
export const MAX_CHOICE_CENTS = 20000; // EC$ 200 extra for one choice
export const NAME_MAX = 40;

export interface OptionChoice {
  id: string;
  name: string;
  /** Added to the product's price, per item. 0 = no extra charge. */
  priceCents: number;
  inStock: boolean;
}

export interface OptionGroup {
  id: string;
  name: string;
  /** "one": pick one (like a size). "many": pick any number up to `max` (like extras). */
  pick: "one" | "many";
  /** The shopper must choose at least one. */
  required: boolean;
  /** Most choices allowed ("many" only; 1 for "one"). */
  max: number;
  choices: OptionChoice[];
}

const ID = /^[a-z0-9]{4,16}$/;

/** Reads stored JSON. Anything malformed is dropped, so a bad row never breaks a page. */
export function parseOptions(json: string | null | undefined): OptionGroup[] {
  if (!json) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const groups: OptionGroup[] = [];
  for (const g of raw.slice(0, MAX_GROUPS)) {
    if (!g || typeof g !== "object") continue;
    const { id, name, pick, required, max, choices } = g as Record<
      string,
      unknown
    >;
    if (
      typeof id !== "string" ||
      !ID.test(id) ||
      typeof name !== "string" ||
      !name ||
      !Array.isArray(choices)
    )
      continue;
    const list: OptionChoice[] = [];
    for (const c of choices.slice(0, MAX_CHOICES)) {
      if (!c || typeof c !== "object") continue;
      const {
        id: cid,
        name: cname,
        priceCents,
        inStock,
      } = c as Record<string, unknown>;
      if (
        typeof cid !== "string" ||
        !ID.test(cid) ||
        typeof cname !== "string" ||
        !cname
      )
        continue;
      if (
        typeof priceCents !== "number" ||
        !Number.isInteger(priceCents) ||
        priceCents < 0 ||
        priceCents > MAX_CHOICE_CENTS
      )
        continue;
      list.push({
        id: cid,
        name: cname.slice(0, NAME_MAX),
        priceCents,
        inStock: inStock !== false,
      });
    }
    if (!list.length) continue;
    const kind = pick === "many" ? "many" : "one";
    const most =
      kind === "one"
        ? 1
        : typeof max === "number" && Number.isInteger(max)
          ? Math.min(Math.max(max, 1), list.length)
          : list.length;
    groups.push({
      id,
      name: name.slice(0, NAME_MAX),
      pick: kind,
      required: required === true,
      max: most,
      choices: list,
    });
  }
  return groups;
}

export type Resolved =
  | { ok: true; choices: string[]; extraCents: number; label: string | null }
  | { ok: false; reason: string };

/** Lower-case first letter for "Choose a size"-style messages. */
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * Checks the choice ids a shopper ticked against the shop's list. Returns them in the shop's order with the extra price
 * per item and a label like "Large, Goat, Cheese"; or why they can't be ordered.
 */
export function resolveChoices(
  groups: OptionGroup[],
  chosen: readonly string[] = [],
): Resolved {
  const picked = new Set(chosen);
  const known = new Set(groups.flatMap((g) => g.choices.map((c) => c.id)));
  if ([...picked].some((id) => !known.has(id)))
    return {
      ok: false,
      reason:
        "The shop changed the choices for this item. Remove it and add it again.",
    };
  const choices: string[] = [];
  const names: string[] = [];
  let extraCents = 0;
  for (const g of groups) {
    const mine = g.choices.filter((c) => picked.has(c.id));
    if (g.required && mine.length === 0)
      return {
        ok: false,
        reason:
          g.pick === "one"
            ? `Choose ${lower(g.name)}.`
            : `Choose at least one: ${lower(g.name)}.`,
      };
    if (mine.length > g.max)
      return {
        ok: false,
        reason:
          g.pick === "one"
            ? `Choose only one ${lower(g.name)}.`
            : `Choose up to ${g.max}: ${lower(g.name)}.`,
      };
    const gone = mine.find((c) => !c.inStock);
    if (gone)
      return {
        ok: false,
        reason: `${gone.name} is sold out. Remove this item and choose again.`,
      };
    for (const c of mine) {
      choices.push(c.id);
      names.push(c.name);
      extraCents += c.priceCents;
    }
  }
  return {
    ok: true,
    choices,
    extraCents,
    label: names.length ? names.join(", ") : null,
  };
}

// ---- Shop's product form ----

export interface RawChoice {
  id?: string;
  name: string;
  price: string;
  inStock: boolean;
}
export interface RawGroup {
  id?: string;
  name: string;
  pick: string;
  required: boolean;
  max: string;
  choices: RawChoice[];
}

/** Reads the JSON the form's choices editor sends. Bad input gives an empty list. */
export function readRawGroups(json: string): RawGroup[] | null {
  if (!json.trim()) return [];
  try {
    const raw = JSON.parse(json) as unknown;
    if (!Array.isArray(raw)) return null;
    return raw.slice(0, MAX_GROUPS + 1).map((g) => {
      const o = (g ?? {}) as Record<string, unknown>;
      const choices = Array.isArray(o.choices) ? o.choices : [];
      return {
        id: typeof o.id === "string" ? o.id : undefined,
        name: String(o.name ?? ""),
        pick: String(o.pick ?? "one"),
        required: o.required === true,
        max: String(o.max ?? ""),
        choices: choices.slice(0, MAX_CHOICES + 1).map((c) => {
          const x = (c ?? {}) as Record<string, unknown>;
          return {
            id: typeof x.id === "string" ? x.id : undefined,
            name: String(x.name ?? ""),
            price: String(x.price ?? ""),
            inStock: x.inStock !== false,
          };
        }),
      };
    });
  } catch {
    return null;
  }
}

/**
 * Checks the shop's choices. Keeps existing ids (so carts with them keep working) and gives new rows a fresh id.
 * Empty rows are ignored. Returns the groups to save, or the first problem in plain words.
 */
export function checkOptionsForm(
  raw: RawGroup[] | null,
  newId: () => string,
): { groups: OptionGroup[] } | { error: string } {
  if (raw === null)
    return {
      error: "The choices couldn't be read. Reload the page and try again.",
    };
  const used = new Set<string>();
  const keepId = (id: string | undefined) => {
    let out = id && ID.test(id) && !used.has(id) ? id : newId();
    while (used.has(out)) out = newId();
    used.add(out);
    return out;
  };
  const groups: OptionGroup[] = [];
  const filled = raw.filter(
    (g) => g.name.trim() || g.choices.some((c) => c.name.trim()),
  );
  if (filled.length > MAX_GROUPS)
    return { error: `Up to ${MAX_GROUPS} groups of choices per product.` };
  for (const [i, g] of filled.entries()) {
    const name = g.name.trim().replace(/\s+/g, " ");
    const where = name || `Group ${i + 1}`;
    if (!name || name.length > NAME_MAX)
      return {
        error: `${where}: give the group a name, like "Size" or "Extras" (up to ${NAME_MAX} characters).`,
      };
    const rows = g.choices.filter((c) => c.name.trim() || c.price.trim());
    if (rows.length < (g.pick === "many" ? 1 : 2))
      return {
        error:
          g.pick === "many"
            ? `${name}: add at least one choice.`
            : `${name}: add at least two choices to pick from.`,
      };
    if (rows.length > MAX_CHOICES)
      return { error: `${name}: up to ${MAX_CHOICES} choices.` };
    const seen = new Set<string>();
    const choices: OptionChoice[] = [];
    for (const c of rows) {
      const cname = c.name.trim().replace(/\s+/g, " ");
      if (!cname || cname.length > NAME_MAX)
        return {
          error: `${name}: every choice needs a name (up to ${NAME_MAX} characters).`,
        };
      if (seen.has(cname.toLowerCase()))
        return { error: `${name}: "${cname}" is listed twice.` };
      seen.add(cname.toLowerCase());
      const cents = moneyToCents(c.price, MAX_CHOICE_CENTS);
      if (cents === null)
        return {
          error: `${name}, ${cname}: enter the extra price in EC$ (0 or empty for no extra, up to EC$ ${MAX_CHOICE_CENTS / 100}).`,
        };
      choices.push({
        id: keepId(c.id),
        name: cname,
        priceCents: cents,
        inStock: c.inStock,
      });
    }
    const pick = g.pick === "many" ? "many" : "one";
    let max = 1;
    if (pick === "many") {
      max = g.max.trim() ? Number(g.max) : choices.length;
      if (!Number.isInteger(max) || max < 1)
        return {
          error: `${name}: "up to how many" must be a whole number, 1 or more.`,
        };
      max = Math.min(max, choices.length);
    }
    if (g.required && choices.every((c) => !c.inStock))
      return {
        error: `${name}: shoppers must choose one, so at least one choice must be in stock.`,
      };
    groups.push({
      id: keepId(g.id),
      name,
      pick,
      required: g.required,
      max,
      choices,
    });
  }
  return { groups };
}

/** The stored groups as the editor's starting rows. */
export function toRawGroups(groups: OptionGroup[]): RawGroup[] {
  return groups.map((g) => ({
    id: g.id,
    name: g.name,
    pick: g.pick,
    required: g.required,
    max: g.pick === "many" ? String(g.max) : "",
    choices: g.choices.map((c) => ({
      id: c.id,
      name: c.name,
      price: c.priceCents ? (c.priceCents / 100).toFixed(2) : "",
      inStock: c.inStock,
    })),
  }));
}
