import { expect, test } from "@playwright/test";
import { roadNames } from "./roads";

// Each part has a page of its own, opened from This hub's rail.

test("the Map page draws every road of the track", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/map.html");
  const plan = page.getByTestId("plan");
  await expect(plan.locator("svg")).toBeVisible();
  for (const name of roadNames()) await expect(plan.locator(`[data-road="${name}"]`)).toHaveCount(1);
  await expect(page.getByTestId("car-view")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the Car page shows the car to spin, steer and roll", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/car.html");
  await expect(page.getByTestId("car-view").locator("canvas")).toBeVisible();
  await page.getByRole("button", { name: "Full left" }).click();
  await expect(page.getByTestId("steer-out")).toContainText("left");
  await expect(page.getByTestId("plan")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the HUD page shows faked gauges and what each button sends", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/hud.html");
  await page.getByTestId("fake-speed").fill("120");
  await expect(page.getByTestId("speed")).toHaveText("120 km/h");
  await page.getByTestId("fake-gear").fill("-1");
  await expect(page.getByTestId("gear")).toHaveText("R");
  await expect(page.getByTestId("drift-meter")).toBeHidden();
  await page.getByTestId("fake-drift").check();
  await expect(page.getByTestId("drift-meter")).toBeVisible();

  const throttle = page.getByTestId("throttle");
  const box = (await throttle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.getByTestId("sends")).toContainText("throttle 0.65");
  await page.mouse.up();
  await expect(page.getByTestId("sends")).toHaveText("nothing pressed");
  expect(errors).toEqual([]);
});
