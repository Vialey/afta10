// The towns and districts shoppers pick from for a delivery address, and shops pick from for where they deliver.
// A FIRST LIST for the founder to check: add, rename or remove places here. A renamed place keeps working for old
// addresses only if its old name is added to ALIASES.

export const MAINLAND_AREAS = [
  "Arnos Vale",
  "Barrouallie",
  "Belair",
  "Biabou",
  "Brighton",
  "Buccament",
  "Byera",
  "Calliaqua",
  "Campden Park",
  "Cane Garden",
  "Chateaubelair",
  "Clare Valley",
  "Colonarie",
  "Diamond",
  "Dorsetshire Hill",
  "Edinboro",
  "Fair Hall",
  "Fancy",
  "Georgetown",
  "Glen",
  "Gomea",
  "Green Hill",
  "Harmony Hall",
  "Indian Bay",
  "Kingstown",
  "Kingstown Park",
  "Layou",
  "Lowmans Leeward",
  "Lowmans Windward",
  "Mesopotamia",
  "New Montrose",
  "Owia",
  "Questelles",
  "Richland Park",
  "Sandy Bay",
  "Sion Hill",
  "South Rivers",
  "Stubbs",
  "Vermont",
  "Villa",
] as const;

export const GRENADINES_AREAS = ["Bequia", "Canouan", "Mayreau", "Mustique", "Union Island"] as const;

/** Whole parishes on St. Vincent, for addresses whose town isn't listed (the Grenadines islands are listed one by one). */
export const PARISH_AREAS = ["Charlotte", "St. Andrew", "St. David", "St. George", "St. Patrick"] as const;

export const AREAS: readonly string[] = [...MAINLAND_AREAS, ...GRENADINES_AREAS, ...PARISH_AREAS];

/** Other spellings people use, mapped to the name in the list. Keys are lower case. */
const ALIASES: Record<string, string> = {
  "kingstown, st. vincent": "Kingstown",
  "town": "Kingstown",
  "union": "Union Island",
  "marriaqua": "Mesopotamia",
  "mespo": "Mesopotamia",
  "arnos vale, st. vincent": "Arnos Vale",
  "villa beach": "Villa",
  "port elizabeth": "Bequia",
  "clifton": "Union Island",
  "lowmans": "Lowmans Leeward",
  "lowmans hill": "Lowmans Windward",
};

// "St George", "Saint George", "St. George, St. Vincent" and "St. George parish" all mean the parish.
for (const p of PARISH_AREAS) {
  const word = p.replace(/^St\. /, "");
  const forms = p.startsWith("St. ") ? [`st. ${word}`, `st ${word}`, `saint ${word}`] : [word];
  for (const f of forms) for (const tail of ["", ", st. vincent", ", st vincent", " parish"]) ALIASES[(f + tail).toLowerCase()] ??= p;
}

const byLower = new Map(AREAS.map((a) => [a.toLowerCase(), a]));

/** The listed name for what someone typed or chose ("kingstown " → "Kingstown"), or null if it isn't a listed place. */
export function canonicalArea(text: string | null | undefined): string | null {
  const key = (text ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  if (!key) return null;
  return byLower.get(key) ?? ALIASES[key] ?? null;
}

export const isListedArea = (text: string | null | undefined) => canonicalArea(text) !== null;
