// A shop's own jobs: products with choices, sold out, delivery fees.
import { expect, test } from "@playwright/test";
import { shopStorePath } from "./helpers";

test("adds a product with choices, refuses a bad price, and marks it sold out and back", async ({
  page,
}) => {
  const store = await shopStorePath(page);
  const name = `Pholourie ${Date.now() % 100000}`;
  await page.goto("/vendor-account/products/new");
  await page.fill("input[name=name]", name);
  await page.fill("input[name=price]", "8");
  await page.getByRole("button", { name: "+ Add a group of choices" }).click();
  await page.getByPlaceholder("Size, Meat, Extras…").fill("Sauce");
  await page.getByLabel("Sauce: choice 1 name").fill("Tamarind");
  await page.getByLabel("Sauce: choice 2 name").fill("Garlic");
  await page.getByLabel("Garlic: extra price").fill("two");
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Sauce, Garlic: enter the extra price" }),
  ).toBeVisible();

  await page.getByLabel("Garlic: extra price").fill("1.50");
  await page.getByRole("button", { name: "Add product" }).click();
  await page.waitForURL(/saved=1/);

  await page.getByRole("button", { name: `Mark ${name} sold out` }).click();
  await expect(
    page.getByRole("button", { name: `Put ${name} back in stock` }),
  ).toBeVisible();
  await page.goto(store);
  await expect(
    page.getByRole("button", { name: `${name} is out of stock` }),
  ).toBeDisabled();

  await page.goto("/vendor-account/products");
  await page.getByRole("button", { name: `Put ${name} back in stock` }).click();
  await expect(
    page.getByRole("button", { name: `Mark ${name} sold out` }),
  ).toBeVisible();
  await page.goto(store);
  await page
    .getByRole("button", { name: `Choose options for ${name}` })
    .click();
  const panel = page.locator("dialog[open]");
  await panel.getByLabel("Garlic").check();
  await expect(panel.getByRole("button", { name: /^Add to cart/ })).toHaveText(
    "Add to cart · EC$ 9.50",
  );
});

test("changes a delivery fee and the store page shows it", async ({ page }) => {
  const store = await shopStorePath(page);
  await page.goto("/vendor-account/hours");
  await page.getByLabel("Delivery fee to Arnos Vale").fill("8.50");
  await page.getByRole("button", { name: "Save hours and options" }).click();
  await expect(
    page.getByText("Saved. Shoppers now see your hours."),
  ).toBeVisible();

  await page.goto(store);
  const details = page.locator("details", { hasText: "Delivery details" });
  await details.locator("summary").click();
  await expect(details).toContainText("Arnos Vale");
  await expect(details).toContainText("EC$ 8.50");

  // Put it back for the other tests.
  await page.goto("/vendor-account/hours");
  await page.getByLabel("Delivery fee to Arnos Vale").fill("8");
  await page.getByRole("button", { name: "Save hours and options" }).click();
  await expect(
    page.getByText("Saved. Shoppers now see your hours."),
  ).toBeVisible();
});
