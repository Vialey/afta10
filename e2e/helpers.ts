// Shared steps for the browser tests. Demo accounts come from `npm run setup` (local demo data only).
import { expect, type Browser, type Page } from "@playwright/test";

export const SHOP = {
  email: "vendor@afta10.test",
  password: "vendor-demo-2026",
  name: "Jordan's Late Kitchen",
};
export const MASTER = {
  email: "master@afta10.test",
  password: "master-demo-2026",
};

let n = 0;
/** A unique email for this run. */
export const uniqueEmail = (who: string) =>
  `${who}+${Date.now()}-${++n}@example.com`;

/** A fresh, separate browser (own cookies and cart), like a second person on another phone. */
export async function newPerson(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width: 412, height: 915 },
    isMobile: true,
    hasTouch: true,
  });
  return context.newPage();
}

export async function signInShop(page: Page) {
  await page.goto("/vendor-account/login");
  await page.fill("input[name=email]", SHOP.email);
  await page.fill("input[name=password]", SHOP.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => u.pathname === "/vendor-account");
}

export async function signInMaster(page: Page) {
  await page.goto("/admin/login");
  await page.fill("input[name=email]", MASTER.email);
  await page.fill("input[name=password]", MASTER.password);
  await page.getByRole("button", { name: /Sign in/ }).click();
  await page.waitForURL((u) => !u.pathname.includes("login"));
}

/** Types the email code the demo site shows on screen (no real email is sent on a demo site). */
export async function confirmEmailCode(page: Page) {
  await page.getByRole("button", { name: "Send a new code" }).click();
  const box = page.getByText("Your code is");
  await box.waitFor();
  await page.fill(
    "input[name=code]",
    ((await box.locator("b").textContent()) ?? "").trim(),
  );
  await page.getByRole("button", { name: "Confirm email" }).click();
}

export async function signUpShopper(page: Page, name = "Kesha Williams") {
  await page.goto("/account/signup");
  await page.fill("input[name=name]", name);
  await page.fill("input[name=email]", uniqueEmail("shopper"));
  await page.fill("input[name=password]", "shopper-pass-1");
  await page.fill("input[name=confirm]", "shopper-pass-1");
  await page.check("input[name=agree]");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/verify/);
  await confirmEmailCode(page);
  await page.waitForURL(/welcome/);
}

export async function addAddress(page: Page, label: string, area: string) {
  await page.goto("/account");
  const box = page.locator("details", {
    has: page.locator("summary", { hasText: "Add an address" }),
  });
  if ((await box.getAttribute("open")) === null)
    await box.locator("summary").click();
  await box.locator("input[name=label]").fill(label);
  await box.locator("input[name=line]").fill("12 Bay Street");
  await box.locator("select[name=area]").selectOption(area);
  await box.getByRole("button", { name: "Save address" }).click();
  await page.getByText("Address saved.").waitFor({ state: "attached" });
}

/** The demo shop's public page address. */
export async function shopStorePath(page: Page): Promise<string> {
  await signInShop(page);
  const href = await page
    .getByRole("link", { name: "View my store" })
    .getAttribute("href");
  expect(href).toMatch(/^\/store\//);
  return href!;
}

/** Places the cart as one order and opens it. Returns the order number and hand-off code. */
export async function placeOrder(page: Page, how: "Delivery" | "Pickup") {
  await page.goto("/checkout");
  await page.getByRole("button", { name: how, exact: true }).click();
  const place = page.getByRole("button", { name: /Place order/ });
  await expect(place).toBeVisible();
  await place.click();
  await page.waitForURL(/orders\?placed=/);
  await page
    .getByRole("link", { name: /Order #/ })
    .first()
    .click();
  await page.waitForURL(/orders\/.+/);
  const text = await page.locator("main").innerText();
  return {
    url: page.url(),
    no: text.match(/Order #(\w+)/)![1],
    code: text.match(/Hand-off code\s*(\d{4})/)![1],
  };
}
