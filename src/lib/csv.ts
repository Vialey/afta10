// Spreadsheet (CSV) files for the master's data downloads. Pure, tested.

export type Cell = string | number | boolean | null | undefined | Date;

/** Cents to "12.50" without floats (money is integer cents everywhere). */
export function centsToText(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const c = Math.abs(Math.round(cents));
  return `${sign}${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`;
}

/** "2026-12-27 21:40" in St. Vincent time. */
export function svgTime(d: Date): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/St_Vincent",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

/**
 * One cell. Quotes when needed, and puts a ' before text starting with = + - @ (or a tab/return), so a shop name like
 * "=HYPERLINK(...)" is shown as text instead of run as a formula when the file is opened in Excel or Google Sheets.
 */
export function csvCell(v: Cell): string {
  if (v === null || v === undefined) return "";
  let s =
    v instanceof Date
      ? svgTime(v)
      : typeof v === "boolean"
        ? v
          ? "yes"
          : "no"
        : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** A whole file: header row, then rows. Starts with a byte-order mark so Excel reads EC$ and accents correctly. */
export function toCsv(header: string[], rows: Cell[][]): string {
  return (
    "\uFEFF" +
    [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") +
    "\r\n"
  );
}
