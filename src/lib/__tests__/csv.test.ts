import { describe, expect, it } from "vitest";
import { centsToText, csvCell, svgTime, toCsv } from "@/lib/csv";

describe("data download files", () => {
  it("writes money from cents without floats", () => {
    expect(centsToText(0)).toBe("0.00");
    expect(centsToText(5)).toBe("0.05");
    expect(centsToText(2890)).toBe("28.90");
    expect(centsToText(-150)).toBe("-1.50");
  });

  it("shows times in St. Vincent time", () => {
    expect(svgTime(new Date("2026-12-28T02:05:00Z"))).toBe("2026-12-27 22:05");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell("Roti, chicken")).toBe('"Roti, chicken"');
    expect(csvCell('The "best" roti')).toBe('"The ""best"" roti"');
    expect(csvCell("Line one\nline two")).toBe('"Line one\nline two"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(true)).toBe("yes");
    expect(csvCell(12)).toBe("12");
  });

  it("stops shop-typed text running as a spreadsheet formula", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("+1 784")).toBe("'+1 784");
    expect(csvCell("@shop")).toBe("'@shop");
    expect(csvCell("-5 off")).toBe("'-5 off");
  });

  it("builds a whole file with a header row", () => {
    const file = toCsv(["Name", "Price EC$"], [["Roti", "12.00"], ["Water, 1 L", "2.50"]]);
    expect(file.startsWith("\uFEFF")).toBe(true);
    expect(file.slice(1).split("\r\n")).toEqual(["Name,Price EC$", "Roti,12.00", '"Water, 1 L",2.50', ""]);
  });
});
