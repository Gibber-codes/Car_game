import { expect, test, type CDPSession, type Page } from "@playwright/test";

interface Seen {
  controls: { steer: number; throttle: number; brake: number; handbrake: number; clutchKick: boolean; manualGears: boolean };
  snapshot: {
    position: { x: number; y: number }; yaw: number; speed: number; driven: { steer: number; throttle: number };
    engine: { gear: number; rpm: number; clutch: number }; meter: { active: boolean; score: number };
  };
}

/** The game's read-only window for tests: the Player's controls and the latest snapshot. */
const game = (page: Page) =>
  page.evaluate(() => {
    const g = (window as unknown as { driftSim: { controls(): unknown; snapshot(): unknown } }).driftSim;
    return { controls: g.controls(), snapshot: g.snapshot() } as Seen;
  });

/** How far the car has gone from `start` along the way it pointed there, metres (forward +): the same check whichever way the Track's spawn faces. */
const along = (start: Seen["snapshot"], now: Seen["snapshot"]) =>
  (now.position.x - start.position.x) * Math.cos(start.yaw) + (now.position.y - start.position.y) * Math.sin(start.yaw);

/** The Throttle's Mid band, where a press at its middle lands (GAS.mid in src/parts/hud/thumb.ts). */
const MID = 0.65;
/** The Brake's Low and Mid bands (BRAKE in src/parts/hud/thumb.ts). */
const BRAKE_LOW = 0.3;
const BRAKE_MID = 0.6;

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
    /** Moves a finger already down by (dx, dy) px, as one quick move. */
    nudge: async (id: number, dx: number, dy: number) => {
      const p = down.get(id)!;
      down.set(id, { x: p.x + dx, y: p.y + dy });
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

/** Opens the pause menu with a tap on its button, by `touch`'s finger 9 or a fresh hand's. */
const openPause = async (page: Page, touch?: Awaited<ReturnType<typeof fingers>>) => {
  const hand = touch ?? (await fingers(page));
  await hand.press(9, "pause");
  await hand.lift(9);
  await expect(page.getByTestId("pause-menu")).toBeVisible();
};

const openSettings = async (page: Page) => {
  await openPause(page);
  await page.getByTestId("settings").click();
};

/** Closes Settings, back to the pause menu, and goes back to the game. */
const closeSettings = async (page: Page) => {
  await page.getByTestId("close-settings").click();
  await expect(page.getByTestId("pause-menu")).toBeVisible();
  await page.getByTestId("resume").click();
};

/** Turns Brake with the steering off, for the Handbrake above the steering and the Brake with the pedals. */
const brakeWithPedals = async (page: Page) => {
  await openSettings(page);
  await page.getByTestId("brake-hands").uncheck();
  await closeSettings(page);
};

/** Turns Manual gears off, for what the Driver's own gears do. */
const autoGears = async (page: Page) => {
  await openSettings(page);
  await page.getByTestId("manual-gears").uncheck();
  await closeSettings(page);
};

test("the game loads on a phone in landscape with its 3D view and buttons", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  for (const id of ["steer-left", "steer-right", "throttle", "clutch-kick", "brake", "handbrake", "pause"]) await expect(page.getByTestId(id)).toBeVisible();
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
  await expect.poll(async () => Math.sign((await game(page)).controls.steer)).toBe(1);
  await expect.poll(async () => Math.sign((await game(page)).snapshot.driven.steer)).toBe(1);
  await touch.lift(1);
  await touch.press(1, "steer-right");
  await expect.poll(async () => Math.sign((await game(page)).controls.steer)).toBe(-1);
  await touch.lift(1);
  await expect.poll(async () => (await game(page)).snapshot.driven.steer).toBe(0);
});

test("the Steer buttons are on and off: full lock anywhere on them, split at their middle; on the Brake, by its side of that line", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  const left = (await page.getByTestId("steer-left").boundingBox())!;
  const right = (await page.getByTestId("steer-right").boundingBox())!;
  expect(Math.abs(left.width - right.width)).toBeLessThan(2);
  const steer = async () => (await game(page)).controls.steer;
  const mid = left.x + left.width / 2;
  await touch.press(1, "steer-left");
  await expect.poll(steer).toBe(1);
  // Just left of the line, still full left: a button, not a slider.
  await touch.nudge(1, left.x + left.width - 6 - mid, 0);
  await expect.poll(steer).toBe(1);
  await touch.nudge(1, 12, 0);
  await expect.poll(steer).toBe(-1);
  await touch.lift(1);
  await expect.poll(steer).toBe(0);
  // Brake with the steering: the Brake's left half steers left, its middle straight.
  await openSettings(page);
  await page.getByTestId("brake-hands").check();
  await closeSettings(page);
  await touch.press(1, "brake");
  await expect.poll(steer).toBe(0);
  await touch.nudge(1, left.x + 8 - (left.x + right.x + right.width) / 2, 0);
  await expect.poll(steer).toBe(1);
  await touch.lift(1);
});

test("steering and the pedals work at once, and a second finger never cancels a held button", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "steer-left");
  await touch.press(2, "throttle");
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ throttle: MID });
  expect((await game(page)).controls.steer).toBeGreaterThan(0);
  await touch.press(3, "steer-left");
  await touch.lift(3);
  await touch.press(3, "handbrake");
  await touch.lift(3);
  const after = (await game(page)).controls;
  expect(after).toMatchObject({ throttle: MID, handbrake: 0 });
  expect(after.steer).toBeGreaterThan(0);
});

test("holding Throttle drives the car forward, and Reset puts it back where it started", async ({ page }) => {
  await page.goto("/");
  const start = (await game(page)).snapshot;
  const touch = await fingers(page);
  await touch.press(1, "throttle");
  await expect.poll(async () => along(start, (await game(page)).snapshot), { timeout: 5000 }).toBeGreaterThan(3);
  await touch.lift(1);
  await openPause(page, touch);
  await page.getByTestId("reset").click();
  await expect.poll(async () => (await game(page)).snapshot).toMatchObject({ position: start.position, speed: 0 });
});

test("the Throttle has three bands, Low, Mid and High, and a thumb slid between them changes how far it opens", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  const box = (await page.getByTestId("throttle").boundingBox())!;
  const gas = async () => (await game(page)).controls.throttle;
  const fill = () => page.getByTestId("throttle").evaluate((el) => el.style.getPropertyValue("--gas"));
  await touch.press(1, "throttle");
  await expect.poll(gas).toBe(MID);
  await touch.nudge(1, 0, box.height / 3);
  await expect.poll(gas).toBeLessThan(MID);
  expect(await gas()).toBeGreaterThan(0);
  // Low fills to its line, where it was placed on the HUD page (thirds by default).
  expect(await fill()).toBe(`${await page.getByTestId("throttle").evaluate((el) => el.dataset.low)}%`);
  await touch.nudge(1, 0, -box.height * 0.66);
  await expect.poll(gas).toBe(1);
  expect(await fill()).toBe("100%");
  await touch.lift(1);
  await expect.poll(gas).toBe(0);
});

test("the Throttle's bands run across the Clutch kick and the Handbrake: each sends its band, lit only on that band", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  for (const id of ["clutch-kick", "handbrake"]) {
    const el = page.getByTestId(id);
    const box = (await el.boundingBox())!;
    const gas = async () => (await game(page)).controls.throttle;
    await touch.press(1, id);
    await expect.poll(gas).toBe(MID);
    // Lit only between the Mid band's lines, not the whole button.
    await expect(el).toHaveClass(/(^| )lit-band( |$)/);
    expect(Number.parseFloat(await el.evaluate((e) => e.style.getPropertyValue("--lt")))).toBeGreaterThan(box.height * 0.2);
    await touch.nudge(1, 0, box.height / 3);
    await expect.poll(gas).toBeLessThan(MID);
    expect(await gas()).toBeGreaterThan(0);
    await touch.nudge(1, 0, -box.height * 0.66);
    await expect.poll(gas).toBe(1);
    await touch.lift(1);
    await expect.poll(gas).toBe(0);
    await expect(el).not.toHaveClass(/(^| )lit( |$)/);
  }
});

test("a light shows under each finger, only on the section or band it holds, and goes when it lifts", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  const lit = () => page.locator(".lit").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.testid ?? `band of ${(el.parentElement as HTMLElement).dataset.testid}`));
  await touch.press(1, "steer-left");
  await touch.press(2, "throttle");
  await expect.poll(lit).toEqual(["steer-left", "band of throttle"]);
  const at = await page.getByTestId("steer-left").evaluate((el) => [getComputedStyle(el).getPropertyValue("--fx"), el.clientWidth]);
  expect(parseFloat(at[0] as string)).toBeCloseTo((at[1] as number) / 2, -1);
  await touch.slide(1, "steer-right");
  await expect.poll(lit).toEqual(["steer-right", "band of throttle"]);
  await touch.lift(1);
  await touch.lift(2);
  await expect.poll(lit).toEqual([]);
});

test("Reset works with Throttle still held by the other thumb", async ({ page }) => {
  await page.goto("/");
  const start = (await game(page)).snapshot;
  const touch = await fingers(page);
  await touch.press(1, "throttle");
  await expect.poll(async () => along(start, (await game(page)).snapshot), { timeout: 5000 }).toBeGreaterThan(3);
  await openPause(page, touch);
  await page.getByTestId("reset").click();
  await expect.poll(async () => along(start, (await game(page)).snapshot)).toBeLessThan(1);
  await touch.lift(1);
});

test("a thumb rolled from ◀ onto ▶ without lifting steers right", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "steer-left");
  await expect.poll(async () => Math.sign((await game(page)).controls.steer)).toBe(1);
  await touch.slide(1, "steer-right");
  await expect.poll(async () => Math.sign((await game(page)).controls.steer)).toBe(-1);
  await touch.slide(1, "steer-left");
  await expect.poll(async () => Math.sign((await game(page)).controls.steer)).toBe(1);
  await touch.lift(1);
  await expect.poll(async () => (await game(page)).controls.steer).toBe(0);
});

test("the Gauges show the speed, the revs and the gear as the car pulls away", async ({ page }) => {
  await page.goto("/");
  await autoGears(page);
  await expect.poll(async () => Number(await page.getByTestId("rpm").getAttribute("data-rpm"))).toBeGreaterThan(700);
  await expect(page.getByTestId("gear")).toHaveText("1");
  const touch = await fingers(page);
  await touch.press(1, "throttle");
  await expect.poll(async () => (await game(page)).snapshot.engine.gear, { timeout: 8000 }).toBe(2);
  await expect(page.getByTestId("gear")).toHaveText("2");
  await expect.poll(async () => Number((await page.getByTestId("speed").textContent())!.replace(/\D/g, ""))).toBeGreaterThan(20);
  await touch.lift(1);
});

test("holding Brake at a standstill shows R on the Gauges", async ({ page }) => {
  await page.goto("/");
  await autoGears(page);
  const touch = await fingers(page);
  await touch.press(1, "brake");
  await expect(page.getByTestId("gear")).toHaveText("R", { timeout: 5000 });
  await touch.lift(1);
});

test("the game still starts when the phone blocks saved settings", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get: () => { throw new Error("blocked"); } });
  });
  await page.goto("/");
  await expect.poll(async () => (await game(page)).controls.manualGears).toBe(true);
});

test("on a fresh phone Manual gears is on, and turned off it stays off after a reload", async ({ page }) => {
  await page.goto("/");
  await openSettings(page);
  await expect(page.getByTestId("manual-gears")).toBeChecked();
  await page.getByTestId("manual-gears").uncheck();
  await closeSettings(page);
  await page.reload();
  await expect.poll(async () => (await game(page)).controls.manualGears).toBe(false);
});

/**
 * A thumb swiped `dy` px from the middle of a button and lifted, sent inside the page at a phone's pace.
 * Each touch sent from the test takes a fifth of a second to arrive, too slow for a flick.
 */
const swipe = (page: Page, testId: string, dy: number) =>
  page.evaluate(
    ([testId, dy]) => {
      const el = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!;
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const at = (type: string, step: number) =>
        el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "touch", clientX: x, clientY: y + (dy * step) / 4, bubbles: true }));
      at("pointerdown", 0);
      for (const step of [1, 2, 3, 4]) at("pointermove", step);
      at("pointerup", 4);
    },
    [testId, dy] as const,
  );

test("a Gear flick (a swipe up or down, lifted) on the steering shifts, only with Manual gears on", async ({ page }) => {
  await page.goto("/");
  await autoGears(page);
  await swipe(page, "steer-left", -60);
  await page.waitForTimeout(200);
  expect((await game(page)).snapshot.engine.gear).toBe(1);

  await openSettings(page);
  await page.getByTestId("manual-gears").check();
  await closeSettings(page);
  await expect.poll(async () => (await game(page)).controls.manualGears).toBe(true);
  await swipe(page, "steer-right", -60);
  await expect.poll(async () => (await game(page)).snapshot.engine.gear).toBe(2);
  await swipe(page, "steer-left", 50);
  await expect.poll(async () => (await game(page)).snapshot.engine.gear).toBe(1);
  // The thumb lifted, so nothing is left held.
  expect((await game(page)).controls).toMatchObject({ steer: 0, handbrake: 0 });
});

test("a quick slide up onto the Handbrake, held, pulls it and never shifts", async ({ page }) => {
  await page.goto("/");
  await openSettings(page);
  await page.getByTestId("manual-gears").check();
  await page.getByTestId("brake-hands").uncheck();
  await closeSettings(page);
  const touch = await fingers(page);
  // From ◀'s middle to just inside the Handbrake above it, however tall the layout makes ◀.
  const steer = (await page.getByTestId("steer-left").boundingBox())!;
  await touch.press(1, "steer-left");
  await touch.nudge(1, 0, -(steer.height / 2 + 20));
  await expect.poll(async () => (await game(page)).controls.handbrake).toBe(1);
  await page.waitForTimeout(400);
  await touch.lift(1);
  await page.waitForTimeout(200);
  expect((await game(page)).snapshot.engine.gear).toBe(1);
});

test("a thumb that only crosses the Handbrake on a flick up never pulls it", async ({ page }) => {
  await page.goto("/");
  await brakeWithPedals(page);
  const pulled = await page.evaluate(() => {
    const steer = document.querySelector<HTMLElement>('[data-testid="steer-left"]')!.getBoundingClientRect();
    const hand = document.querySelector<HTMLElement>('[data-testid="handbrake"]')!.getBoundingClientRect();
    const el = document.querySelector<HTMLElement>('[data-testid="steer-left"]')!;
    const x = steer.left + steer.width / 2;
    const at = (type: string, y: number) => el.dispatchEvent(new PointerEvent(type, { pointerId: 8, pointerType: "touch", clientX: x, clientY: y, bubbles: true }));
    at("pointerdown", steer.top + steer.height / 2);
    at("pointermove", hand.top + hand.height / 2);
    const g = (window as unknown as { driftSim: { controls(): { handbrake: number } } }).driftSim;
    const during = g.controls().handbrake;
    at("pointerup", hand.top + hand.height / 2);
    return during;
  });
  expect(pulled).toBe(0);
});

test("one thumb slides from ◀ to ▶ and up onto the Handbrake without lifting", async ({ page }) => {
  await page.goto("/");
  await brakeWithPedals(page);
  const touch = await fingers(page);
  await touch.press(1, "steer-left");
  await expect.poll(async () => Math.sign((await game(page)).controls.steer)).toBe(1);
  await touch.slide(1, "steer-right");
  await expect.poll(async () => Math.sign((await game(page)).controls.steer)).toBe(-1);
  await touch.slide(1, "handbrake");
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ steer: 0, handbrake: 1 });
  await expect(page.getByTestId("handbrake")).toHaveClass(/\bdown\b/);
  await expect(page.getByTestId("steer-right")).not.toHaveClass(/\bdown\b/);
  await touch.lift(1);
  await expect.poll(async () => (await game(page)).controls.handbrake).toBe(0);
});

test("one thumb slides between Brake, Throttle and the Clutch kick", async ({ page }) => {
  await page.goto("/");
  await brakeWithPedals(page);
  const touch = await fingers(page);
  await touch.press(1, "brake");
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ brake: BRAKE_MID, throttle: 0 });
  await touch.slide(1, "throttle");
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ brake: 0, throttle: MID });
  await touch.slide(1, "clutch-kick");
  // The Throttle's bands run across the right pad: on the kick, its middle is Mid (decision 0011's addendum).
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ throttle: MID, clutchKick: true });
  await touch.lift(1);
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ brake: 0, throttle: 0, clutchKick: false });
});

test("a thumb slid onto the other side's buttons never presses them", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "steer-left");
  await touch.slide(1, "throttle");
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ steer: 0, throttle: 0 });
  await touch.lift(1);
});

test("on a fresh phone the Brake is above the steering and the right pad is Handbrake, Clutch kick, Throttle; turned off, they trade, and that is remembered", async ({ page }) => {
  await page.goto("/");
  const half = page.viewportSize()!.width / 2;
  const box = async (id: string) => (await page.getByTestId(id).boundingBox())!;
  expect((await box("brake")).x).toBeLessThan(half);
  expect((await box("handbrake")).x).toBeGreaterThan(half);
  // The right pad's three columns, left to right: Handbrake, Clutch kick, Throttle (decision 0011, 2026-12-03).
  const [handbrake, kick, throttle] = [await box("handbrake"), await box("clutch-kick"), await box("throttle")];
  expect(handbrake.x).toBeLessThan(kick.x);
  expect(kick.x).toBeLessThan(throttle.x);
  for (const b of [handbrake, kick]) expect(Math.abs(b.height - throttle.height)).toBeLessThan(2);

  const touch = await fingers(page);
  await touch.press(1, "steer-left");
  await touch.slide(1, "brake");
  await touch.press(2, "throttle");
  await touch.slide(2, "handbrake");
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ throttle: MID, handbrake: 1 });
  expect((await game(page)).controls.brake).toBeGreaterThan(0);
  await touch.lift(1);
  await touch.lift(2);

  await brakeWithPedals(page);
  expect((await box("handbrake")).x).toBeLessThan(half);
  expect((await box("brake")).x).toBeGreaterThan(half);
  await page.reload();
  expect((await box("brake")).x).toBeGreaterThan(half);
});

test("with Brake with the steering, a thumb slid up onto the Brake keeps steering by which side it is over", async ({ page }) => {
  await page.goto("/");
  await openSettings(page);
  await page.getByTestId("brake-hands").check();
  await closeSettings(page);
  const touch = await fingers(page);
  await touch.press(1, "steer-left");
  await touch.nudge(1, 0, -150);
  await expect.poll(async () => Math.sign((await game(page)).controls.steer)).toBe(1);
  await expect.poll(async () => (await game(page)).controls.brake).toBeGreaterThan(0);
  const across = (await centre(page, "steer-right")).x - (await centre(page, "steer-left")).x;
  await touch.nudge(1, across, 0);
  await expect.poll(async () => Math.sign((await game(page)).controls.steer)).toBe(-1);
  await touch.nudge(1, -across / 2, 0);
  await expect.poll(async () => (await game(page)).controls.steer).toBe(0);
  expect((await game(page)).controls.brake).toBeGreaterThan(0);
  await touch.lift(1);
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ steer: 0, brake: 0 });
});

test("with Brake with the steering, the Brake has three levels, harder the higher the thumb, and fills to show it", async ({ page }) => {
  await page.goto("/");
  await openSettings(page);
  await page.getByTestId("brake-hands").check();
  await closeSettings(page);
  const box = (await page.getByTestId("brake").boundingBox())!;
  const touch = await fingers(page);
  await touch.press(1, "brake");
  await expect.poll(async () => (await game(page)).controls.brake).toBe(BRAKE_MID);
  await touch.nudge(1, 0, box.height / 2 - 4);
  await expect.poll(async () => (await game(page)).controls.brake).toBe(BRAKE_LOW);
  // Light fills to its line, where it was placed on the HUD page (thirds by default).
  const light = await page.getByTestId("brake").evaluate((el) => el.dataset.low);
  expect(await page.getByTestId("brake").evaluate((el) => el.style.getPropertyValue("--press"))).toBe(`${light}%`);
  await touch.nudge(1, 0, -(box.height - 8));
  await expect.poll(async () => (await game(page)).controls.brake).toBe(1);
  expect(await page.getByTestId("brake").evaluate((el) => el.style.getPropertyValue("--press"))).toBe("100%");
  await touch.lift(1);
  await expect.poll(async () => (await game(page)).controls.brake).toBe(0);
});

test("Mirror trades the two sides' halves, works the same, and is remembered", async ({ page }) => {
  await page.goto("/");
  const half = page.viewportSize()!.width / 2;
  const x = async (id: string) => (await page.getByTestId(id).boundingBox())!.x;
  await openSettings(page);
  await page.getByTestId("mirror").check();
  await page.getByTestId("brake-hands").uncheck();
  await closeSettings(page);
  for (const id of ["steer-left", "steer-right", "handbrake"]) expect(await x(id), id).toBeGreaterThan(half);
  for (const id of ["throttle", "brake", "clutch-kick"]) expect(await x(id), id).toBeLessThan(half);
  expect(await x("steer-left")).toBeLessThan(await x("steer-right"));

  const touch = await fingers(page);
  await touch.press(1, "steer-left");
  await touch.slide(1, "handbrake");
  await touch.press(2, "throttle");
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ steer: 0, handbrake: 1, throttle: MID });
  await touch.lift(1);
  await touch.lift(2);
  await swipe(page, "steer-right", -60);
  await expect.poll(async () => (await game(page)).snapshot.engine.gear).toBe(2);

  await page.reload();
  expect(await x("throttle")).toBeLessThan(half);
});

test("the Drift meter shows the angle, speed and score during a Drift, and only then", async ({ page }) => {
  await page.goto("/");
  await autoGears(page);
  await expect(page.getByTestId("drift-meter")).toBeHidden();
  const touch = await fingers(page);
  await touch.press(1, "throttle");
  await touch.nudge(1, 0, -(await page.getByTestId("throttle").boundingBox())!.height / 3);
  await expect.poll(async () => (await game(page)).controls.throttle).toBe(1);
  await expect.poll(async () => (await game(page)).snapshot.speed, { timeout: 10000 }).toBeGreaterThan(18);
  await touch.press(2, "steer-left");
  await touch.press(3, "handbrake");
  // Watched every frame inside the page, so a short Drift, and its angle at its widest, is never missed between polls.
  await page.waitForFunction(
    () => {
      const meter = document.querySelector<HTMLElement>('[data-testid="drift-meter"]')!;
      const angle = Number(document.querySelector('[data-testid="drift-angle"]')!.textContent!.replace(/\D/g, ""));
      return !meter.hidden && angle >= 7;
    },
    null,
    { polling: "raf", timeout: 5000 },
  );
  await touch.lift(3);
  await expect(page.getByTestId("drift-meter")).toBeVisible();
  expect(Number((await page.getByTestId("drift-speed").textContent())!.replace(/\D/g, ""))).toBeGreaterThan(10);
  await expect.poll(async () => Number((await page.getByTestId("drift-score").textContent())!.replace(/\D/g, ""))).toBeGreaterThan(0);
  await touch.lift(2);
  await touch.lift(1);
  await expect(page.getByTestId("drift-meter")).toBeHidden({ timeout: 8000 });
});

for (const size of [null, { width: 667, height: 375 }]) {
  test(`the Drift meter never covers the speed or the Settings button (${size ? `${size.width} wide` : "this phone"})`, async ({ page }) => {
    if (size) await page.setViewportSize(size);
    await page.goto("/");
    // The game hides the real meter every frame it isn't drifting, so a copy with wide numbers is measured.
    await page.evaluate(() => {
      const copy = document.querySelector<HTMLElement>('[data-testid="drift-meter"]')!.cloneNode(true) as HTMLElement;
      copy.dataset.testid = "meter-copy";
      copy.hidden = false;
      const parts = copy.querySelectorAll("[data-testid]");
      ["88°", "48210", "172 km/h"].forEach((text, i) => (parts[i]!.textContent = text));
      document.body.append(copy);
    });
    const box = async (id: string) => (await page.getByTestId(id).boundingBox())!;
    const meter = await box("meter-copy");
    for (const other of ["speed", "pause"]) {
      const o = await box(other);
      const apart = meter.x + meter.width <= o.x || o.x + o.width <= meter.x || meter.y + meter.height <= o.y || o.y + o.height <= meter.y;
      expect(apart, other).toBe(true);
    }
    // A tap on the pause button reaches it even while the meter shows.
    const pause = await box("pause");
    const hit = await page.evaluate(([x, y]) => (document.elementFromPoint(x!, y!) as HTMLElement).dataset.testid, [pause.x + pause.width - 4, pause.y + pause.height / 2]);
    expect(hit).toBe("pause");
  });
}

test("held upright, the game asks you to turn your phone", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("/");
  await expect(page.getByTestId("turn-phone")).toBeVisible();
});

/** Counts the AudioContexts the page makes. */
const countAudio = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { audioMade: number; AudioContext: typeof AudioContext };
    w.audioMade = 0;
    const Real = w.AudioContext;
    w.AudioContext = class extends Real {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args);
        w.audioMade++;
      }
    };
  });
const audioMade = (page: Page) => page.evaluate(() => (window as unknown as { audioMade: number }).audioMade);

test("on a fresh phone Sound is off, and tapping about makes no sound", async ({ page }) => {
  await countAudio(page);
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "throttle");
  await touch.lift(1);
  await openPause(page, touch);
  await page.getByTestId("settings").click();
  await expect(page.getByTestId("sound")).not.toBeChecked();
  expect(await audioMade(page)).toBe(0);
});

test("Sound turned on starts on a tap and is remembered after a reload", async ({ page }) => {
  await countAudio(page);
  await page.goto("/");
  const touch = await fingers(page);
  await openPause(page, touch);
  await page.getByTestId("settings").click();
  await page.getByTestId("sound").check();
  await closeSettings(page);
  await touch.press(1, "throttle");
  await touch.lift(1);
  await expect.poll(() => audioMade(page)).toBe(1);
  await page.reload();
  await expect(page.getByTestId("sound")).toBeChecked();
  expect(await audioMade(page)).toBe(0);
});

test("with Sound remembered on, one tap after a reload starts it, as strict as an iPhone", async ({ page }) => {
  // Like iPhone Safari: the AudioContext starts suspended and resumes only inside a lift or a click, never a touch-down.
  await page.addInitScript(() => {
    const w = window as unknown as { audioRunning: boolean; AudioContext: typeof AudioContext };
    w.audioRunning = false;
    const Real = w.AudioContext;
    w.AudioContext = class extends Real {
      override get state() {
        return w.audioRunning ? "running" : "suspended";
      }
      override resume() {
        if (["pointerup", "touchend", "click", "keydown"].includes(window.event?.type ?? "")) w.audioRunning = true;
        return Promise.resolve();
      }
    } as typeof AudioContext;
    localStorage.setItem("drift-sim.sound", "on");
  });
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "throttle");
  await touch.lift(1);
  await expect.poll(() => page.evaluate(() => (window as unknown as { audioRunning: boolean }).audioRunning)).toBe(true);
});

test("the Clutch kick button: held, it dips the clutch and revs; slid down onto Throttle, it snaps in and Throttle stays held", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "clutch-kick");
  // Pressed at its middle, the kick sends the Mid band, and the engine revs to its ceiling, about 5,500.
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ clutchKick: true, throttle: MID });
  await expect.poll(async () => (await game(page)).snapshot.engine.clutch).toBe(0);
  await expect.poll(async () => (await game(page)).snapshot.engine.rpm, { timeout: 5000 }).toBeGreaterThan(5000);
  await touch.slide(1, "throttle");
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ clutchKick: false, throttle: MID });
  await expect.poll(async () => (await game(page)).snapshot.engine.clutch).toBeGreaterThan(0.5);
  await touch.lift(1);
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ clutchKick: false, throttle: 0 });
});

test("a finger slid from the Clutch kick keeps Throttle looking pressed when another finger lifts off Throttle", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "clutch-kick");
  await touch.slide(1, "throttle");
  await touch.press(2, "throttle");
  await touch.lift(2);
  await expect.poll(async () => (await game(page)).controls.throttle).toBe(MID);
  await expect(page.getByTestId("throttle")).toHaveClass(/\bdown\b/);
  await touch.lift(1);
  await expect(page.getByTestId("throttle")).not.toHaveClass(/\bdown\b/);
});

test("lifted off the Clutch kick button without the slide, the kick ends and no Throttle is held", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "clutch-kick");
  await expect.poll(async () => (await game(page)).controls.clutchKick).toBe(true);
  await touch.lift(1);
  await expect.poll(async () => (await game(page)).controls).toMatchObject({ clutchKick: false, throttle: 0 });
});

test("on a keyboard, C is the Clutch kick", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.down("c");
  await expect.poll(async () => (await game(page)).controls.clutchKick).toBe(true);
  await page.keyboard.up("c");
  await expect.poll(async () => (await game(page)).controls.clutchKick).toBe(false);
});

test("the pause button freezes the game until Resume, and Esc does the same", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  await touch.press(1, "throttle");
  await expect.poll(async () => (await game(page)).snapshot.speed, { timeout: 5000 }).toBeGreaterThan(2);
  await openPause(page, touch);
  const frozen = (await game(page)).snapshot;
  await page.waitForTimeout(400);
  expect((await game(page)).snapshot.position).toEqual(frozen.position);
  await page.getByTestId("resume").click();
  await expect(page.getByTestId("pause-menu")).toBeHidden();
  await expect.poll(async () => (await game(page)).snapshot.position).not.toEqual(frozen.position);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("pause-menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("pause-menu")).toBeHidden();
  await touch.lift(1);
});

test("Reset car, Record and Settings are in the pause menu, not on the screen", async ({ page }) => {
  await page.goto("/");
  for (const id of ["reset", "record", "settings"]) await expect(page.getByTestId(id)).toBeHidden();
  await openPause(page);
  await page.getByTestId("record").click();
  await expect(page.getByTestId("pause-menu")).toBeHidden();
  await openPause(page);
  await expect(page.getByTestId("record")).toHaveText("● Stop");
  await page.getByTestId("settings").click();
  await expect(page.getByTestId("settings-sheet")).toBeVisible();
  await expect(page.getByTestId("pause-menu")).toBeHidden();
  await closeSettings(page);
  await expect(page.getByTestId("settings-sheet")).toBeHidden();
});

test("the pedals at the bottom show the Gas and the Handbrake as they are pressed, and the clutch out at a standstill", async ({ page }) => {
  await page.goto("/");
  const down = (pedal: string) => page.locator(`[data-pedal="${pedal}"]`).getAttribute("data-down").then(Number);
  await expect.poll(() => down("clutch")).toBeGreaterThan(0.5);
  const touch = await fingers(page);
  await touch.press(1, "throttle");
  await expect.poll(() => down("gas")).toBeGreaterThan(0.3);
  await touch.press(2, "steer-left");
  await touch.lift(1);
  await touch.press(1, "handbrake");
  await expect.poll(() => down("handbrake")).toBe(1);
  await touch.lift(1);
  await touch.lift(2);
  await expect.poll(() => down("gas")).toBe(0);
});
