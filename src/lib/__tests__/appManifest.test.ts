// The home-screen app: the manifest points at real icons, and the service worker never stores private pages.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "../../app/manifest";

const root = path.resolve(__dirname, "../../..");

describe("home-screen app", () => {
  it("has the details phones need, with icons that exist", () => {
    const m = manifest();
    expect(m).toMatchObject({ short_name: "Afta 10", display: "standalone", start_url: expect.stringMatching(/^\//) });
    const sizes = m.icons!.map((i) => `${i.sizes}:${i.purpose}`);
    expect(sizes).toEqual(expect.arrayContaining(["192x192:any", "512x512:any", "512x512:maskable"]));
    for (const icon of m.icons!) expect(existsSync(path.join(root, "public", icon.src))).toBe(true);
    expect(existsSync(path.join(root, "src/app/apple-icon.png"))).toBe(true);
  });

  it("service worker only stores the offline page", () => {
    const sw = readFileSync(path.join(root, "public/sw.js"), "utf8");
    expect(sw).toMatch(/OFFLINE_FILES = \["\/offline\.html"\]/);
    expect(sw).not.toMatch(/cache\.put|\.put\(/); // nothing else is ever saved
    expect(sw).toMatch(/mode !== "navigate"\) return/);
    expect(existsSync(path.join(root, "public/offline.html"))).toBe(true);
  });
});
