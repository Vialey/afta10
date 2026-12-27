// Retakes the pictures in the shop guide (/help/shops) from the DEMO shop, Jordan's Late Kitchen.
// Never run against the live site: it signs up a test shopper and places a pretend order.
//
//   rm -rf data/afta10.db* && npm run setup && npm run build && npx next start -p 3311
//   node scripts/guide-screenshots.mjs http://localhost:3311
//
// Needs Playwright with Chromium (npx playwright install chromium). Pictures go to public/guide/ as .webp.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Playwright isn't one of the site's packages: loaded the classic way so a machine-wide copy is found too.
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const sharp = require("sharp");

const B = process.argv[2] || "http://localhost:3311";
if (!/^http:\/\/(localhost|127\.0\.0\.1)/.test(B)) throw new Error("Only run this against your own computer (localhost).");
const OUT = path.join(__dirname, "..", "public", "guide");
// Picture sizes for the guide page (so pictures don't jump around while loading).
const SIZES_FILE = path.join(__dirname, "..", "src", "app", "help", "shops", "shots.json");
const sizes = {};
async function write(png, name) {
  const img = sharp(png);
  const { width, height } = await img.metadata();
  await img.webp({ quality: 82 }).toFile(path.join(OUT, `${name}.webp`));
  sizes[name] = { width: Math.round(width / 2), height: Math.round(height / 2) };
  console.log("saved", name);
}
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

// The site's top bar sticks to the screen while scrolling; in tall pictures it would cover the content.
const unstick = (page) => page.addStyleTag({ content: "header{position:static!important}" });

async function save(page, name, locator, { top = 12, bottom = 12, maxHeight = 900 } = {}) {
  await unstick(page);
  await locator.first().scrollIntoViewIfNeeded();
  const box = await locator.first().boundingBox();
  const scroll = await page.evaluate(() => window.scrollY);
  const y = Math.max(0, box.y + scroll - top);
  const height = Math.min(box.height + top + bottom, maxHeight);
  const png = await page.screenshot({ fullPage: true, clip: { x: 0, y, width: PHONE.viewport.width, height } });
  await write(png, name);
}

/** The block a page heading belongs to. */
const heading = (page, text) => page.locator("main h2", { hasText: text }).first().locator("..");

/** One picture from the top of `first` to the bottom of `last`. */
async function saveBetween(page, name, first, last) {
  await unstick(page);
  await first.first().waitFor();
  await last.first().waitFor();
  const scroll = await page.evaluate(() => window.scrollY);
  const a = await first.first().boundingBox();
  const b = await last.first().boundingBox();
  const y = Math.max(0, a.y + scroll - 12);
  const png = await page.screenshot({ fullPage: true, clip: { x: 0, y, width: PHONE.viewport.width, height: b.y + scroll + b.height + 12 - y } });
  await write(png, name);
}

(async () => {
  // The "chromium" channel supports notifications, so the shop's notifications box shows as it does on a phone.
  const browser = await chromium.launch({ channel: "chromium" });
  const shop = await (await browser.newContext({ ...PHONE, userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36" })).newPage();
  const shopper = await (await browser.newContext(PHONE)).newPage();

  // 1. Joining
  await shop.goto(B + "/vendor-account/signup");
  await save(shop, "signup", shop.locator("main form"), { maxHeight: 820 });

  await shop.goto(B + "/vendor-account/login");
  await shop.fill("input[name=email]", "vendor@afta10.test");
  await shop.fill("input[name=password]", "vendor-demo-2026");
  await shop.getByRole("button", { name: "Sign in" }).click();
  await shop.waitForURL((u) => u.pathname === "/vendor-account");
  await save(shop, "checklist", shop.locator("section[aria-labelledby=getting-started]"), { maxHeight: 900 });

  // 2. Shop look, 3. products, 4. hours
  await shop.goto(B + "/vendor-account/store");
  await save(shop, "store", heading(shop, "Store look"), { maxHeight: 760 });
  await shop.goto(B + "/vendor-account/products");
  await save(shop, "products", heading(shop, /Your products/).locator(".."), { maxHeight: 700 });
  await shop.goto(B + "/vendor-account/products/new");
  await save(shop, "product-new", heading(shop, "Add a product"), { maxHeight: 900 });
  await shop.goto(B + "/vendor-account/products");
  await shop.locator("article", { hasText: "Curry goat roti" }).getByRole("link", { name: /Edit/ }).click();
  await shop.waitForURL(/products\/.+/);
  await save(shop, "product-choices", shop.locator("fieldset", { hasText: "Choices (optional)" }), { maxHeight: 900 });
  await shop.goto(B + "/vendor-account/hours");
  await save(shop, "hours", heading(shop, /Hours & delivery/), { maxHeight: 900 });
  await save(shop, "delivery-areas", shop.locator("fieldset", { hasText: "Where you deliver" }), { maxHeight: 760 });

  // 5. Never miss an order: the alert and notification boxes at the top of the shop account
  await shop.goto(B + "/vendor-account/orders");
  await saveBetween(shop, "alerts", shop.getByRole("button", { name: /sound alerts/i }).locator(".."), shop.locator('section[aria-label="Phone notifications"]'));

  // 6. An order: the shopper signs up and orders for pickup
  await shopper.goto(B + "/account/signup");
  await shopper.fill("input[name=name]", "Kesha Williams");
  await shopper.fill("input[name=email]", `kesha+${Date.now()}@example.com`);
  await shopper.fill("input[name=password]", "shopper-pass-1");
  await shopper.fill("input[name=confirm]", "shopper-pass-1");
  await shopper.check("input[name=agree]");
  await shopper.getByRole("button", { name: "Create account" }).click();
  await shopper.waitForURL(/verify/);
  await shopper.getByRole("button", { name: "Send a new code" }).click();
  const codeBox = shopper.getByText("Your code is");
  await codeBox.waitFor();
  await shopper.fill("input[name=code]", (await codeBox.locator("b").textContent()).trim());
  await shopper.getByRole("button", { name: "Confirm email" }).click();
  await shopper.waitForURL(/welcome/);
  await shopper.goto(B + "/");
  await shopper.locator("section", { hasText: "From Afta 10 vendors" }).getByRole("button", { name: /^Add .* to cart$/ }).first().click();
  await shopper.goto(B + "/checkout");
  await shopper.getByRole("button", { name: "Pickup", exact: true }).click();
  await shopper.waitForTimeout(700);
  await shopper.getByRole("button", { name: /Place order/ }).click();
  await shopper.waitForURL(/orders\?placed=/);
  await shopper.getByRole("link", { name: /Order #/ }).first().click();
  await shopper.waitForURL(/orders\/.+/);
  const code = (await shopper.locator("section", { hasText: "Hand-off code" }).locator("p").first().textContent()).trim();
  await save(shopper, "handoff-code", shopper.locator("section", { hasText: "Hand-off code" }).first());

  await shop.goto(B + "/vendor-account/orders");
  const card = () => shop.locator("article").filter({ hasText: "Kesha" }).first();
  await save(shop, "order-new", card());
  await shop.getByRole("button", { name: /^Accept/ }).first().click();
  await shop.waitForTimeout(1200);
  await save(shop, "order-accepted", card());
  await shop.getByRole("button", { name: /ready/i }).first().click();
  await shop.waitForTimeout(1200);
  await shop.getByLabel(/hand-off code/i).first().fill(code);
  await save(shop, "order-complete", card());

  // 7. Chat: the shopper asks, the shop answers
  const shopperChat = shopper.locator("textarea").first();
  await shopperChat.fill("Hi! Can you make it extra spicy please?");
  await shopper.getByRole("button", { name: /^Send/ }).click();
  await shopper.waitForTimeout(1200);
  await card().getByRole("button", { name: /Chat with/ }).click();
  await card().locator("textarea").fill("Sure, Kesha! Extra pepper sauce. Ready in 10 minutes.");
  await card().getByRole("button", { name: /^Send/ }).click();
  await shop.waitForTimeout(1500);
  await save(shop, "chat", card().getByRole("button", { name: /Chat with/ }).locator(".."), { maxHeight: 700 });

  // 8. Sales dashboard
  await shop.goto(B + "/vendor-account");
  await saveBetween(shop, "dashboard", shop.locator('section[aria-label="Totals"]'), shop.locator("main h2", { hasText: "Sales by day" }).locator(".."));

  fs.writeFileSync(SIZES_FILE, JSON.stringify(sizes, null, 2) + "\n");
  await browser.close();
})().catch((e) => {
  console.error("FAILED:", e.message);
  process.exit(1);
});
