import { expect, test, type Page } from "@playwright/test";

/** What the game says of itself: pieces of tyre mark on the ground, puffs of smoke in the air, and the car's speed, m/s. */
const seen = (page: Page) =>
  page.evaluate(() => {
    const game = (window as unknown as { driftSim: { effects(): { marks: number; smoke: number }; snapshot(): { speed: number } } }).driftSim;
    return { ...game.effects(), speed: game.snapshot().speed };
  });

/** Waits, up to 10 s, on one of those numbers. */
const until = (page: Page, pick: (now: Awaited<ReturnType<typeof seen>>) => number) => expect.poll(async () => pick(await seen(page)), { timeout: 10000 });

test("a Burnout smokes, a Handbrake turn leaves tyre marks, and the smoke clears while the marks stay", async ({ page }) => {
  // In the Coupé, the drift car, named so this test does not hang on which car the game starts in.
  await page.goto("/?car=coupe");
  expect(await seen(page)).toMatchObject({ marks: 0, smoke: 0 });

  // Brake and Throttle at a standstill: the Line lock spins the rears.
  await page.keyboard.down("s");
  await page.keyboard.down("w");
  await until(page, (now) => now.smoke).toBeGreaterThan(5);

  // Off the Brake it pulls away; then the Handbrake in a turn slides the rears.
  await page.keyboard.up("s");
  await until(page, (now) => now.speed).toBeGreaterThan(8);
  await page.keyboard.down("a");
  await page.keyboard.down(" ");
  await until(page, (now) => now.marks).toBeGreaterThan(10);

  for (const key of [" ", "a", "w"]) await page.keyboard.up(key);
  await page.keyboard.down("s");
  await until(page, (now) => now.smoke).toBe(0);
  await page.keyboard.up("s");
  const laid = (await seen(page)).marks;
  expect(laid).toBeGreaterThan(10);

  // Reset puts the car back; the marks it laid stay on the ground.
  await page.keyboard.press("r");
  expect((await seen(page)).marks).toBe(laid);
});
