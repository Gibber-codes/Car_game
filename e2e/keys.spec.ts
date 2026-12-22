import { devices, expect, test, type Page } from "@playwright/test";

/** What the Driver is doing with the Player's keys, from the game's own snapshot. */
const driven = (page: Page) =>
  page.evaluate(() => (window as unknown as { driftSim: { snapshot(): { driven: { kickHeld: boolean; handbrake: number; gear: number }; speed: number } } }).driftSim.snapshot());

/** What the keys send, before the Driver eases it. */
const sent = (page: Page) =>
  page.evaluate(() => (window as unknown as { driftSim: { controls(): { throttle: number; handbrake: number; clutchKick: boolean } } }).driftSim.controls());

test("on the keys: Shift is the Clutch kick, as C is, Space the Handbrake, and E and Q change gear", async ({ page }) => {
  await page.goto("/");
  for (const key of ["Shift", "c"]) {
    await page.keyboard.down(key);
    await expect.poll(async () => (await driven(page)).driven.kickHeld, { message: key }).toBe(true);
    // The kick has no Throttle of its own: W is its own key, and the Driver revs the kick.
    expect(await sent(page), key).toMatchObject({ clutchKick: true, throttle: 0 });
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
  // Space sends no Throttle with it, unlike the Handbrake button, whose thumb has left the Throttle.
  expect(await sent(page)).toMatchObject({ handbrake: 1, throttle: 0 });
  await page.keyboard.up(" ");
});

/** How high the camera is over the ground the car stands on, metres. */
const cameraUp = (page: Page) =>
  page.evaluate(() => {
    const w = (window as unknown as { driftSim: { camera(): { z: number }; snapshot(): { drawn: { z: number } } } }).driftSim;
    return w.camera().z - w.snapshot().drawn.z;
  });

test("Z cycles the Chase cam's views, behind, bumper, high and round, and does nothing on foot", async ({ page }) => {
  await page.goto("/");
  const picked = (name: string) => expect(page.getByTestId(`view-${name}`)).toHaveAttribute("aria-pressed", "true");
  await picked("behind");
  await expect.poll(() => cameraUp(page)).toBeGreaterThan(2);
  await page.keyboard.press("z");
  await picked("bumper");
  await expect.poll(() => cameraUp(page)).toBeLessThan(1);
  await page.keyboard.press("z");
  await picked("high");
  await expect.poll(() => cameraUp(page)).toBeGreaterThan(5);
  await page.keyboard.press("z");
  await picked("behind");
  await page.keyboard.press("f");
  await expect.poll(() => page.evaluate(() => document.body.classList.contains("on-foot"))).toBe(true);
  await page.keyboard.press("z");
  await picked("behind");
});

test.describe("on a computer", () => {
  // A desktop browser, a mouse and no touch screen, whatever the phone project says.
  const { defaultBrowserType: _, ...desktop } = devices["Desktop Chrome"];
  test.use(desktop);

  test("the Pads are hidden and the keys' guide shown, the keys on foot after F", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("key-guide")).toBeVisible();
    await expect(page.locator(".drive-keys")).toBeVisible();
    for (const id of ["throttle", "brake", "steer-left", "clutch-kick"]) await expect(page.getByTestId(id), id).toBeHidden();
    // Out of the car on F: the guide says how to walk and look.
    await page.keyboard.press("f");
    await expect(page.locator(".foot-keys")).toBeVisible();
    await expect(page.locator(".drive-keys")).toBeHidden();
    await expect(page.getByTestId("stick")).toBeHidden();
  });

  test("a window taller than it is wide still plays: only a phone is asked to turn sideways", async ({ page }) => {
    await page.setViewportSize({ width: 700, height: 900 });
    await page.goto("/");
    await expect(page.getByTestId("turn-phone")).toBeHidden();
    await expect(page.getByTestId("key-guide")).toBeVisible();
  });
});

test("on a phone the keys' guide is not shown, and the Pads are", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("throttle")).toBeAttached();
  await expect(page.getByTestId("key-guide")).toBeHidden();
  expect(await page.evaluate(() => document.body.classList.contains("keys"))).toBe(false);
});
