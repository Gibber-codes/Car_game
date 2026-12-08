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

test("on the HUD page each frame sits on its button, inside the iPhone's safe area as the game has it", async ({ page }) => {
  await page.goto("/hud.html");
  // A built page can only press, which hides the frames; they are still placed, so show them to measure.
  await page.addStyleTag({ content: ".hud-editor .hud-frames { display: block !important; }" });
  await page.locator("select[data-phone]").selectOption({ label: "iPhone 14 · 844 × 390" });
  const parts = { steerLeft: "steer-left", steerRight: "steer-right", brake: "brake", kick: "clutch-kick", throttle: "throttle", handbrake: "handbrake", pause: "pause" };
  const stage = (await page.getByTestId("hud-stage").boundingBox())!;
  const k = stage.width / 844;
  for (const [part, id] of Object.entries(parts)) {
    const frame = (await page.locator(`[data-part="${part}"]`).boundingBox())!;
    const button = (await page.getByTestId(id).boundingBox())!;
    for (const side of ["x", "y", "width", "height"] as const) expect(Math.abs(frame[side] - button[side]), `${part} ${side}`).toBeLessThan(1);
    // Nothing in the notch's strips (47 px each side) or the home bar's (21 px at the foot).
    expect(button.x, part).toBeGreaterThanOrEqual(stage.x + 47 * k - 1);
    expect(button.x + button.width, part).toBeLessThanOrEqual(stage.x + stage.width - 47 * k + 1);
    expect(button.y + button.height, part).toBeLessThanOrEqual(stage.y + stage.height - 21 * k + 1);
  }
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

test("the Test drives page plays the Launch, and a heavier car is measured slower beside the saved one", async ({ page }) => {
  await page.goto("/drives.html");
  await expect(page.getByTestId("readout")).toContainText("km/h");
  const before = await page.evaluate(() => (window as unknown as { drives: { measures(): { to100: number } } }).drives.measures().to100);
  await expect(page.getByTestId("measures")).not.toContainText("This car");
  const mass = page.locator('input[type="number"][data-knob="car.mass"]');
  // A weight past its limits is refused: the car stays the saved one.
  await mass.fill("0");
  await expect(page.getByTestId("save-status")).toContainText("from 300 to 3000");
  await expect(page.getByTestId("save")).toBeDisabled();
  // As many Gear knobs as the car has gears.
  await expect(page.locator('input[type="number"][data-knob^="car.gearbox.ratios."]')).toHaveCount(6);
  await mass.fill("1800");
  await expect(page.getByTestId("measures")).toContainText("This car");
  const after = await page.evaluate(() => (window as unknown as { drives: { measures(): { to100: number } } }).drives.measures().to100);
  expect(after).toBeGreaterThan(before);
  await expect(page.getByTestId("save")).toBeEnabled();
  // A refused number in another field: Save waits, since it would not save what the page shows.
  const grip = page.locator('input[type="number"][data-knob="car.tyre.grip"]');
  await grip.fill("99");
  await expect(page.getByTestId("save")).toBeDisabled();
  await grip.fill("1.05");
  await expect(page.getByTestId("save")).toBeEnabled();
  await page.getByTestId("put-back").click();
  await expect(page.getByTestId("measures")).not.toContainText("This car");
});
