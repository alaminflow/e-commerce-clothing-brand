import { expect, test } from "@playwright/test";

/**
 * The journeys that matter most: browse, add to bag, log in, and reach admin.
 * If any of these break, the shop is not taking orders.
 */

test("every content page loads without a 404", async ({ page }) => {
  const paths = [
    "/about",
    "/materials",
    "/journal",
    "/repairs",
    "/stockists",
    "/stores",
    "/shipping",
    "/returns",
    "/size-guide",
    "/contact",
    "/faq",
    "/care",
    "/privacy",
    "/terms",
  ];

  for (const path of paths) {
    const response = await page.goto(path);
    expect(response?.status(), `${path} should return 200`).toBe(200);
    await expect(page.locator("h1")).not.toBeEmpty();
  }
});

test("every footer content link resolves to its own page", async ({ page }) => {
  await page.goto("/");
  const footerLinks = page.locator(".footer-column a");
  const count = await footerLinks.count();
  expect(count).toBeGreaterThan(10);

  // Links that are meant to be the shop are fine; what must not happen is a
  // content page (shipping, returns, about, ...) quietly pointing at /shop.
  const shopLabels = new Set(["All pieces", "Outerwear", "Knitwear", "Accessories"]);

  for (let i = 0; i < count; i += 1) {
    const link = footerLinks.nth(i);
    const href = await link.getAttribute("href");
    const label = (await link.innerText()).trim();

    if (href?.startsWith("mailto:")) {
      expect(href).toBe("mailto:care@rime.studio");
      continue;
    }
    if (shopLabels.has(label)) continue;

    expect(href, `${label} should link to its own page`).not.toBe("/shop");

    const response = await page.request.get(href!);
    expect(response.status(), `${label} (${href}) should return 200`).toBe(200);
  }
});

test("browse the shop and open a product", async ({ page }) => {
  await page.goto("/shop");
  const cards = page.locator(".product-card");
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeGreaterThan(4);

  await cards.first().locator(".product-info h3 a").click();
  await expect(page.locator(".pdp-title")).toBeVisible();
  await expect(page.locator(".pdp-price")).toBeVisible();
});

test("search narrows the shop to matching pieces", async ({ page }) => {
  await page.goto("/shop");
  const before = await page.locator(".product-card").count();

  await page.goto("/shop?q=zzzz-nothing-matches");
  await expect(page.locator(".empty-state")).toBeVisible();

  await page.goto("/shop?q=parka");
  const matched = await page.locator(".product-card").count();
  expect(matched).toBeGreaterThan(0);
  expect(matched).toBeLessThan(before);
});

test("quick add puts an item in the bag", async ({ page }) => {
  await page.goto("/shop");
  const card = page.locator(".product-card").first();
  await card.hover();
  await card.locator(".quickadd-button").click();

  // A sized product asks for a size first; a one-size product adds directly.
  const sizePicker = card.locator(".quickadd-sizes");
  if (await sizePicker.isVisible()) {
    await sizePicker.locator("button:not([disabled])").first().click();
  }

  await expect(page.locator(".cart-sheet")).toBeVisible();
  await expect(page.locator(".bag-count")).not.toHaveText("0");
});

test("guest can start a checkout", async ({ page }) => {
  await page.goto("/shop");
  const card = page.locator(".product-card").first();
  await card.hover();
  await card.locator(".quickadd-button").click();
  const sizePicker = card.locator(".quickadd-sizes");
  if (await sizePicker.isVisible()) {
    await sizePicker.locator("button:not([disabled])").first().click();
  }

  await expect(page.locator(".cart-sheet")).toBeVisible();
  // With no Stripe key the API runs in demo mode and the bag reports it.
  await page.locator(".cart-foot .button-solid").click();
  await expect(page).toHaveURL(/checkout\/success|checkout/, { timeout: 15_000 });
});

test("admin can sign in and see the dashboard", async ({ page }) => {
  const email = process.env.ADMIN_EMAIL ?? "admin@rime.studio";
  const password = process.env.ADMIN_PASSWORD ?? "change-me-in-production-1";

  await page.goto("/login?next=/admin");
  await page.locator(".auth-form").getByLabel("Email").fill(email);
  await page.locator(".auth-form").getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/admin$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Revenue today")).toBeVisible();
});

test("admin product list and order list render", async ({ page }) => {
  const email = process.env.ADMIN_EMAIL ?? "admin@rime.studio";
  const password = process.env.ADMIN_PASSWORD ?? "change-me-in-production-1";

  await page.goto("/login?next=/admin");
  await page.locator(".auth-form").getByLabel("Email").fill(email);
  await page.locator(".auth-form").getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/, { timeout: 20_000 });

  await page.goto("/admin/products");
  await expect(page.getByRole("heading", { name: "Products" })).toBeVisible();

  await page.goto("/admin/orders");
  await expect(page.getByRole("heading", { name: "Orders" })).toBeVisible();
});

test("an anonymous visitor cannot reach the admin panel", async ({ page }) => {
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
});
