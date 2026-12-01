import { expect, test, type Page } from "@playwright/test";

/** The game's read-only window for tests: the Player's controls and the latest snapshot. */
const game = (page: Page) =>
  page.evaluate(() => {
    const g = (window as unknown as { driftSim: { controls(): { steer: number; throttle: number }; snapshot(): { position: { x: number; y: number } } } }).driftSim;
    return { controls: g.controls(), snapshot: g.snapshot() };
  });

const centre = async (page: Page, testId: string) => {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`${testId} is not on screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width };
};

test("the game loads on a phone in landscape with its 3D view and controls", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByTestId("steer")).toBeVisible();
  await expect(page.getByTestId("throttle")).toBeVisible();
  await expect(page.getByTestId("brake")).toBeVisible();
});

test("the first touch takes the game full screen and locks it to landscape", async ({ page }) => {
  // Headless Chrome has no screen to turn, so the lock is watched rather than seen.
  await page.addInitScript(() => {
    const w = window as unknown as { locks: string[] };
    w.locks = [];
    screen.orientation.lock = ((o: string) => (w.locks.push(o), Promise.resolve())) as typeof screen.orientation.lock;
  });
  await page.goto("/");
  const pedal = await centre(page, "brake");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: pedal.x, y: pedal.y, id: 3 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as unknown as { locks: string[] }).locks)).toEqual(["landscape"]);
});

test("pushing the steering area left steers left", async ({ page }) => {
  await page.goto("/");
  const pad = await centre(page, "steer");
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: pad.y, id: 1 }] });
  await touch("touchStart", pad.x);
  await touch("touchMove", pad.x - pad.width / 3);
  await expect.poll(async () => (await game(page)).controls.steer).toBeGreaterThan(0.3);
  await touch("touchEnd", pad.x);
  await expect.poll(async () => (await game(page)).controls.steer).toBe(0);
});

test("a second finger landing on the steering area never takes the steering from the thumb", async ({ page }) => {
  await page.goto("/");
  const pad = await centre(page, "steer");
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", points: { x: number; id: number }[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map((p) => ({ ...p, y: pad.y })) });
  const thumb = { x: pad.x, id: 1 };
  await send("touchStart", [thumb]);
  await send("touchMove", [{ ...thumb, x: pad.x - pad.width / 3 }]);
  await send("touchStart", [{ ...thumb, x: pad.x - pad.width / 3 }, { x: pad.x + 40, id: 2 }]);
  await send("touchMove", [{ ...thumb, x: pad.x - pad.width / 3 }, { x: pad.x + 60, id: 2 }]);
  await expect.poll(async () => (await game(page)).controls.steer).toBeGreaterThan(0.9);
  // The second finger lifts by being left out: Chrome's touchEnd would end every finger.
  await send("touchMove", [{ ...thumb, x: pad.x - pad.width / 6 }]);
  await expect.poll(async () => (await game(page)).controls.steer).toBeGreaterThan(0.3);
  await send("touchEnd", []);
});

test("holding the throttle drives the car forward", async ({ page }) => {
  await page.goto("/");
  const start = (await game(page)).snapshot.position.x;
  const pedal = await centre(page, "throttle");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: pedal.x, y: pedal.y, id: 2 }] });
  await expect.poll(async () => (await game(page)).snapshot.position.x, { timeout: 5000 }).toBeGreaterThan(start + 3);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
});
