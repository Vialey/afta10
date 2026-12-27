// The master: approving shops, and downloads only for the master.
import { expect, test } from "@playwright/test";
import {
  confirmEmailCode,
  newPerson,
  signInMaster,
  signUpShopper,
  uniqueEmail,
} from "./helpers";

test("approves a new shop, which then opens to shoppers; both see its getting-started checklist", async ({
  page,
  browser,
}) => {
  const business = `Night Bites ${Date.now() % 100000}`;
  const owner = await newPerson(browser);
  await owner.goto("/vendor-account/signup");
  await owner.fill("input[name=email]", uniqueEmail("shop"));
  await owner.fill("input[name=legalName]", "Marcia Browne");
  await owner.fill("input[name=dateOfBirth]", "1990-05-01");
  await owner.fill("input[name=password]", "shop-pass-2026");
  await owner.fill("input[name=confirm]", "shop-pass-2026");
  await owner.fill("input[name=businessName]", business);
  await owner.fill("input[name=addressLine]", "4 Bay Street");
  await owner.locator("select[name=area]").selectOption("St. George");
  await owner.check("input[name=agree]");
  await owner.getByRole("button", { name: /create|sign up/i }).click();
  await owner.waitForURL(/verify/);
  await confirmEmailCode(owner);
  await owner.waitForURL((u) => !u.pathname.endsWith("/verify"));
  await owner.goto("/vendor-account");
  const checklist = owner.getByRole("region", { name: "Getting started" });
  await expect(checklist).toContainText("1 of 6 done");
  await expect(
    checklist.getByRole("link", { name: /Add at least 3 products/ }),
  ).toHaveAttribute("href", "/vendor-account/products");

  await signInMaster(page);
  await page.goto("/admin");
  const row = page.locator("tr", { hasText: business });
  await expect(row).toContainText("Waiting for approval");
  await expect(row).toContainText("1 of 6");
  await expect(row).toContainText(
    "Missing: waiting for approval, no logo, 0 of 3 products with photos",
  );
  const storePath = await row
    .getByRole("link", { name: "Store" })
    .getAttribute("href");
  const visitor = await newPerson(browser);
  expect((await visitor.goto(storePath!))?.status()).toBe(404);

  await row.getByRole("button", { name: "Approve" }).click();
  await expect(page.locator("tr", { hasText: business })).toContainText(
    "Approved",
  );
  await visitor.goto(storePath!);
  await expect(visitor.getByRole("heading", { name: business })).toBeVisible();
  await expect(visitor.locator("main")).not.toContainText("Marcia Browne");
  await expect(visitor.locator("main")).not.toContainText("4 Bay Street");
  await expect(page.locator("tr", { hasText: business })).toContainText(
    "2 of 6",
  );
  await owner.reload();
  await expect(checklist).toContainText("2 of 6 done");
});

test("only the master can download data, and downloads leave out private details", async ({
  page,
  browser,
}) => {
  const shopper = await newPerson(browser);
  await signUpShopper(shopper);
  expect((await shopper.request.get("/admin/download/orders")).status()).toBe(
    403,
  );
  expect((await page.request.get("/admin/download/orders")).status()).toBe(403);

  await signInMaster(page);
  await page.goto("/admin/downloads");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download orders" }).click(),
  ]);
  expect(file.suggestedFilename()).toMatch(
    /^afta10-orders-\d{4}-\d{2}-\d{2}\.csv$/,
  );
  const res = await page.request.get("/admin/download/orders");
  const csv = await res.text();
  expect(csv).toContain("Order,Placed,Shop,Shopper (first name)");
  expect(csv).not.toContain("Hand-off");
  expect(csv).not.toContain("12 Bay Street");
});
