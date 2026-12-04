import { expect, test, type Page } from "@playwright/test";

/** What the Driver is doing with the Player's keys, from the game's own snapshot. */
const driven = (page: Page) =>
  page.evaluate(() => (window as unknown as { driftSim: { snapshot(): { driven: { kickHeld: boolean; handbrake: number; gear: number }; speed: number } } }).driftSim.snapshot());

test("on the keys: Shift is the Clutch kick, as C is, Space the Handbrake, and E and Q change gear", async ({ page }) => {
  await page.goto("/");
  for (const key of ["Shift", "c"]) {
    await page.keyboard.down(key);
    await expect.poll(async () => (await driven(page)).driven.kickHeld, { message: key }).toBe(true);
    await page.keyboard.up(key);
    await expect.poll(async () => (await driven(page)).driven.kickHeld, { message: key }).toBe(false);
  }

  // Shift held changes what a letter key calls itself (W, not w): the pedals and gears still work with it.
  await page.keyboard.down("Shift");
  await page.keyboard.down("W");
  await page.keyboard.up("Shift");
  await expect.poll(async () => (await driven(page)).speed, { timeout: 10000 }).toBeGreaterThan(3);
  await page.keyboard.press("e");
  await expect.poll(async () => (await driven(page)).driven.gear).toBe(2);
  await page.keyboard.press("q");
  await expect.poll(async () => (await driven(page)).driven.gear).toBe(1);
  await page.keyboard.up("w");

  await page.keyboard.down(" ");
  await expect.poll(async () => (await driven(page)).driven.handbrake).toBe(1);
  await page.keyboard.up(" ");
});
