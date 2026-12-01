import { expect, test, type CDPSession, type Page } from "@playwright/test";

interface Seen {
  controls: { steer: number; throttle: number; brake: number; handbrake: number };
  snapshot: { position: { x: number; y: number }; speed: number; driven: { steer: number } };
}

/** The game's read-only window for tests: the Player's controls and the latest snapshot. */
const game = (page: Page) =>
  page.evaluate(() => {
    const g = (window as unknown as { driftSim: { controls(): unknown; snapshot(): unknown } }).driftSim;
    return { controls: g.controls(), snapshot: g.snapshot() } as Seen;
  });

const centre = async (page: Page, testId: string) => {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`${testId} is not on screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/**
 * Fingers on the phone's screen. Chrome's touchStart and touchMove list every finger down; a
 * touchEnd lifts exactly the fingers it lists (one left out of a touchMove is not lifted).
 */
const fingers = async (page: Page) => {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  const down = new Map<number, { x: number; y: number }>();
  const send = (type: "touchStart" | "touchMove" | "touchEnd", points = down) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: [...points].map(([id, p]) => ({ id, ...p })) });
  return {
    press: async (id: number, testId: string) => {
      down.set(id, await centre(page, testId));
      await send("touchStart");
    },
    slide: async (id: number, testId: string) => {
      down.set(id, await centre(page, testId));
      await send("touchMove");
    },
    lift: async (id: number) => {
      const finger = down.get(id);
      if (!finger) return;
      down.delete(id);
      await send("touchEnd", new Map([[id, finger]]));
    },
  };
};

test("the game loads on a phone in landscape with its 3D view and buttons", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  for (const id of ["steer-left", "steer-right", "throttle", "brake", "handbrake", "reset"]) await expect(page.getByTestId(id)).toBeVisible();
  await expect(page.getByTestId("turn-phone")).toBeHidden();
});

test("the first touch takes the game full screen and locks it to landscape", async ({ page }) => {
  // Headless Chrome has no screen to turn, so the lock is watched rather than seen.
  await page.addInitScript(() => {
    const w = window as unknown as { locks: string[] };
    w.locks = [];
    screen.orientation.lock = ((o: string) => (w.locks.push(o), Promise.resolve())) as typeof screen.orientation.lock;
  });
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "brake");
  await touch.lift(1);
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as unknown as { locks: string[] }).locks)).toEqual(["landscape"]);
});

test("◀ steers left and ▶ steers right, and letting go straightens up", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "steer-left");
  await expect.poll(async () => (await game(page)).controls.steer).toBe(1);
  await expect.poll(async () => (await game(page)).snapshot.driven.steer).toBe(1);
  await touch.lift(1);
  await touch.press(1, "steer-right");
  await expect.poll(async () => (await game(page)).controls.steer).toBe(-1);
  await touch.lift(1);
  await expect.poll(async () => (await game(page)).snapshot.driven.steer).toBe(0);
});

test("steering and the pedals work at once, and a second finger never cancels a held button", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "steer-left");
  await touch.press(2, "throttle");
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ steer: 1, throttle: 1 });
  await touch.press(3, "steer-left");
  await touch.lift(3);
  await touch.press(3, "handbrake");
  await touch.lift(3);
  const after = (await game(page)).controls;
  expect(after).toMatchObject({ steer: 1, throttle: 1, handbrake: 0 });
});

test("holding Throttle drives the car forward, and Reset puts it back where it started", async ({ page }) => {
  await page.goto("/");
  const start = (await game(page)).snapshot.position;
  const touch = await fingers(page);
  await touch.press(1, "throttle");
  await expect.poll(async () => (await game(page)).snapshot.position.x, { timeout: 5000 }).toBeGreaterThan(start.x + 3);
  await touch.lift(1);
  await touch.press(1, "reset");
  await touch.lift(1);
  await expect.poll(async () => (await game(page)).snapshot).toMatchObject({ position: start, speed: 0 });
});

test("Reset works with Throttle still held by the other thumb", async ({ page }) => {
  await page.goto("/");
  const start = (await game(page)).snapshot.position;
  const touch = await fingers(page);
  await touch.press(1, "throttle");
  await expect.poll(async () => (await game(page)).snapshot.position.x, { timeout: 5000 }).toBeGreaterThan(start.x + 3);
  await touch.press(2, "reset");
  await touch.lift(2);
  await expect.poll(async () => (await game(page)).snapshot.position.x).toBeLessThan(start.x + 1);
  await touch.lift(1);
});

test("a thumb rolled from ◀ onto ▶ without lifting steers right", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "steer-left");
  await expect.poll(async () => (await game(page)).controls.steer).toBe(1);
  await touch.slide(1, "steer-right");
  await expect.poll(async () => (await game(page)).controls.steer).toBe(-1);
  await touch.slide(1, "steer-left");
  await expect.poll(async () => (await game(page)).controls.steer).toBe(1);
  await touch.lift(1);
  await expect.poll(async () => (await game(page)).controls.steer).toBe(0);
});

test("held upright, the game asks you to turn your phone", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("/");
  await expect(page.getByTestId("turn-phone")).toBeVisible();
});
