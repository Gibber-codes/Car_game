import { expect, test, type Page } from "@playwright/test";

/** What the game says it is drawing: pieces of tyre mark on the ground and puffs of smoke in the air. */
const effects = (page: Page) =>
  page.evaluate(() => (window as unknown as { driftSim: { effects(): { marks: number; smoke: number } } }).driftSim.effects());

test("a Burnout smokes, a Handbrake turn leaves tyre marks, and the smoke clears while the marks stay", async ({ page }) => {
  await page.goto("/");
  expect(await effects(page)).toEqual({ marks: 0, smoke: 0 });

  // Brake and Throttle at a standstill: the Line lock spins the rears.
  await page.keyboard.down("s");
  await page.keyboard.down("w");
  await expect.poll(async () => (await effects(page)).smoke, { timeout: 10000 }).toBeGreaterThan(5);

  // Off the Brake it pulls away; then the Handbrake in a turn slides the rears.
  await page.keyboard.up("s");
  await expect.poll(() => page.evaluate(() => (window as unknown as { driftSim: { snapshot(): { speed: number } } }).driftSim.snapshot().speed), { timeout: 10000 }).toBeGreaterThan(8);
  await page.keyboard.down("a");
  await page.keyboard.down(" ");
  await expect.poll(async () => (await effects(page)).marks, { timeout: 10000 }).toBeGreaterThan(10);

  for (const key of [" ", "a", "w"]) await page.keyboard.up(key);
  await page.keyboard.down("s");
  await expect.poll(async () => (await effects(page)).smoke, { timeout: 10000 }).toBe(0);
  await page.keyboard.up("s");
  expect((await effects(page)).marks).toBeGreaterThan(10);

  // Reset puts the car back; the marks it laid stay on the ground.
  const laid = (await effects(page)).marks;
  await page.keyboard.press("r");
  expect((await effects(page)).marks).toBe(laid);
});
