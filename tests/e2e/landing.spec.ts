import { expect, test } from "@playwright/test";

test("landing page explains the product and links to signup", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Find Website Localization Bugs Before Your Customers Do." })).toBeVisible();
  await page.getByRole("link", { name: "Start Free Scan" }).first().click();
  await expect(page).toHaveURL(/\/signup/);
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
});
