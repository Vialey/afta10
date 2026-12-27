// The shopper's journey, with the shop on a second phone.
import { expect, test } from "@playwright/test";
import {
  addAddress,
  newPerson,
  placeOrder,
  shopStorePath,
  signUpShopper,
} from "./helpers";

test("orders with choices; the shop accepts, chats and completes; the shopper rates and orders again", async ({
  page,
  browser,
}) => {
  const shop = await newPerson(browser);
  const store = await shopStorePath(shop);

  await signUpShopper(page);
  await page.goto(store);
  await page
    .getByRole("button", { name: "Choose options for Curry goat roti" })
    .click();
  const panel = page.locator("dialog[open]");
  await panel.getByRole("button", { name: /^Add to cart/ }).click();
  await expect(panel.getByRole("alert")).toHaveText("Choose size.");
  await panel.getByLabel("Large").check();
  await panel.getByLabel("Cheese").check();
  await expect(panel.getByRole("button", { name: /^Add to cart/ })).toHaveText(
    "Add to cart · EC$ 31.00",
  );
  await panel.getByRole("button", { name: /^Add to cart/ }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  await page.goto("/cart");
  await expect(page.locator("main")).toContainText("Large, Cheese");
  const order = await placeOrder(page, "Pickup");
  await expect(page.locator("main")).toContainText("Large, Cheese");

  // The shop sees the choices, accepts, and both sides chat.
  await shop.goto("/vendor-account/orders");
  // Each step moves the order card to the next group on the page; wait for it to arrive before the next step.
  const inGroup = (title: string) =>
    shop
      .locator("section", {
        has: shop.getByRole("heading", { name: new RegExp(`^${title}`) }),
      })
      .locator(`article[aria-label="Order ${order.no}"]`);
  let card = shop.locator(`article[aria-label="Order ${order.no}"]`);
  await expect(card).toContainText("→ Large, Cheese");
  await expect(card).not.toContainText("Williams");
  await card.getByRole("button", { name: "Accept order" }).click();
  await expect(inGroup("Preparing")).toBeVisible();
  await page.goto(order.url);
  await page.getByPlaceholder(/^Message /).fill("Extra pepper please");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("Extra pepper please")).toBeVisible();

  await shop.reload();
  card = shop.locator(`article[aria-label="Order ${order.no}"]`);
  await card.getByRole("button", { name: /Chat with/ }).click();
  await expect(card.getByText("Extra pepper please")).toBeVisible();
  await card.getByRole("button", { name: /^Ready/ }).click();
  await expect(inGroup("Ready for hand-off")).toBeVisible();
  card = inGroup("Ready for hand-off");
  await card.locator("input[name=code]").fill(order.code);
  await card.getByRole("button", { name: "Complete order" }).click();
  await expect(
    shop.locator(`article[aria-label="Order ${order.no}"]`),
  ).toContainText("Completed");

  // The shopper rates, then orders the same again.
  await page.goto(order.url);
  await page.getByText("4 stars, Good").click({ force: true });
  await page.getByRole("button", { name: "Send rating" }).click();
  await expect(page.getByText(/Thanks for rating/)).toBeVisible();
  await page.getByRole("button", { name: "Order again" }).click();
  await page.waitForURL(/\/cart/);
  await expect(page.locator("main")).toContainText("Large, Cheese");
  await expect(page.locator("main")).toContainText("EC$ 31.00");
});

test("checkout uses the shop's own delivery areas, and pickup still works where it doesn't deliver", async ({
  page,
  browser,
}) => {
  const store = await shopStorePath(await newPerson(browser));
  await signUpShopper(page, "Andre Joseph");
  await addAddress(page, "Home", "Kingstown");
  await addAddress(page, "Work", "Georgetown");
  await page.goto(store);
  await page
    .getByRole("button", { name: "Add Chicken roti, large to cart" })
    .click();

  await page.goto("/checkout");
  await page.getByRole("button", { name: "Delivery", exact: true }).click();
  await page.getByRole("radio", { name: /Home/ }).check();
  await expect(page.getByRole("button", { name: /Place order/ })).toBeVisible();

  await page.getByRole("radio", { name: /Work/ }).check();
  await expect(
    page.getByText("This shop doesn't deliver to Georgetown").first(),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Place order/ })).toHaveCount(
    0,
  );

  await page.getByRole("button", { name: "Pickup", exact: true }).click();
  await expect(page.getByRole("button", { name: /Place order/ })).toBeVisible();
});
