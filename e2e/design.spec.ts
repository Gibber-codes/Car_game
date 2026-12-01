import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { designSystemDir } from "../designSystem";
import { figureEight } from "../src/parts/map/place";

test("the design page draws every path of the track and the car", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/design.html");
  const plan = page.getByTestId("plan");
  await expect(plan.locator("svg")).toBeVisible();
  for (const path of figureEight.paths) await expect(plan.locator(`[data-road="${path.name}"]`)).toHaveCount(1);
  await expect(page.getByTestId("car-view").locator("canvas")).toBeVisible();
  await expect(page.getByTestId("steer")).toBeVisible();
  await expect(page.getByTestId("roll")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the design page is styled live from the hub's design system when it is there", async ({ page }) => {
  test.skip(!existsSync(designSystemDir() ?? ""), "the hub's design system is not on this machine");
  const css = await page.request.get("/design-system/css/tokens.css");
  expect(css.ok()).toBe(true);
  await page.goto("/design.html");
  await expect(page.locator(".headline-title")).toBeVisible();
  const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(font).toContain("DM Sans");
});
