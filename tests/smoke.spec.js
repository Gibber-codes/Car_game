const { test, expect } = require('@playwright/test');

test('homepage has title', async ({ page }) => {
  await page.goto('http://localhost:3000');
  await expect(page).toHaveTitle(/Your App Title/);
});

test('homepage has a navigation bar', async ({ page }) => {
  await page.goto('http://localhost:3000');
  const navBar = await page.locator('nav');
  await expect(navBar).toBeVisible();
});