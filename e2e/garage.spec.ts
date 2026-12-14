import { expect, test, type CDPSession, type Page } from "@playwright/test";

// Getting out of the car, walking about and getting into one: the hop button, on a phone-sized screen.
// The walking and the cars themselves are tried by test/world.test.ts; here it is the game wired to them.

interface Seen {
  cars: { id: string; name: string; x: number; y: number; yaw: number; speed: number }[];
  /** The id of the car the Player is in; null on foot. */
  driving: string | null;
  last: string;
  person: { x: number; y: number; z: number; yaw: number; pitch: number; speed: number; side: number } | null;
  /** What the hop button would do now. */
  hop: { can: "out" | "in" | null; car: string | null; why: string | null };
}

/** The game's read-only look at its world, for tests. */
const world = (page: Page) => page.evaluate(() => (window as unknown as { driftSim: { world(): unknown } }).driftSim.world() as Seen);

/** Where a spot is from a car: metres ahead of its middle along its nose, and to its left. */
const from = (car: Seen["cars"][number], p: { x: number; y: number }) => ({
  ahead: (p.x - car.x) * Math.cos(car.yaw) + (p.y - car.y) * Math.sin(car.yaw),
  left: -(p.x - car.x) * Math.sin(car.yaw) + (p.y - car.y) * Math.cos(car.yaw),
});

const centre = async (page: Page, testId: string) => {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`${testId} is not on screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Fingers on the phone's screen, as in phone.spec.ts: a touchEnd lifts exactly the fingers it lists. */
const fingers = async (page: Page) => {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  const down = new Map<number, { x: number; y: number }>();
  const send = (type: "touchStart" | "touchMove" | "touchEnd", points = down) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: [...points].map(([id, p]) => ({ id, ...p })) });
  const press = async (id: number, testId: string) => {
    down.set(id, await centre(page, testId));
    await send("touchStart");
  };
  const lift = async (id: number) => {
    const finger = down.get(id);
    if (!finger) return;
    down.delete(id);
    await send("touchEnd", new Map([[id, finger]]));
  };
  /** A finger put down `dx`, `dy` px from the middle of a part of the screen, or moved there. */
  const pressAt = async (id: number, testId: string, dx: number, dy: number) => {
    const c = await centre(page, testId);
    down.set(id, { x: c.x + dx, y: c.y + dy });
    await send("touchStart");
  };
  const moveBy = async (id: number, dx: number, dy: number, steps = 6) => {
    const at = down.get(id)!;
    for (let i = 1; i <= steps; i++) {
      down.set(id, { x: at.x + (dx * i) / steps, y: at.y + (dy * i) / steps });
      await send("touchMove");
    }
  };
  return {
    press,
    pressAt,
    moveBy,
    lift,
    /** A tap: down and straight up again. */
    tap: async (testId: string) => {
      await press(9, testId);
      await lift(9);
    },
  };
};

/** What is shown of the car: the speed, the gear, the revs and the pedals' guide. */
const GAUGES = ["speed", "gear", "rpm", "pedals"];

/** Gets the Player out of the car at the start with a tap on the hop button, and gives back the world then. */
const getOut = async (page: Page, touch: Awaited<ReturnType<typeof fingers>>) => {
  await touch.tap("hop");
  await expect.poll(async () => (await world(page)).driving).toBeNull();
  return world(page);
};

test("at the start the hop button says Get out; tapped, the Player is on foot beside the car, the Gauges go, and the button offers the same car again", async ({ page }) => {
  await page.goto("/");
  const hop = page.getByTestId("hop");
  await expect(hop).toBeVisible();
  await expect(hop).toHaveText("Get out");
  for (const id of GAUGES) await expect(page.getByTestId(id)).toBeVisible();
  const start = await world(page);
  expect(start).toMatchObject({ driving: "muscle", last: "muscle", person: null, hop: { can: "out", car: "muscle" } });
  // The game's five cars: the one driven out on the 8, the others far off in the Garage's bays.
  expect(start.cars.map((c) => c.id)).toEqual(["muscle", "road", "coupe", "hatch", "pickup"]);

  const out = await getOut(page, await fingers(page));
  // Beside the driver's door: on the car's left, about level with its middle, facing the way it faces.
  const beside = from(out.cars[0]!, out.person!);
  expect(beside.left).toBeGreaterThan(1);
  expect(beside.left).toBeLessThan(2.5);
  expect(Math.abs(beside.ahead)).toBeLessThan(1);
  expect(out.person!.yaw).toBeCloseTo(out.cars[0]!.yaw, 3);
  // The car is left where it stood.
  expect(out.cars[0]).toMatchObject({ x: start.cars[0]!.x, y: start.cars[0]!.y });
  for (const id of GAUGES) await expect(page.getByTestId(id)).toBeHidden();
  await expect(page.getByTestId("drift-meter")).toBeHidden();
  // First person: the car's Pads go, and the joystick and the look pad come.
  for (const id of ["steer-left", "steer-right", "throttle", "brake", "clutch-kick", "handbrake"]) await expect(page.getByTestId(id)).toBeHidden();
  for (const id of ["stick", "stick-zone", "look-zone", "pause"]) await expect(page.getByTestId(id)).toBeVisible();
  await expect(hop).toContainText("Get in");
  await expect(hop).toContainText("Muscle car");
  expect(out.hop).toEqual({ can: "in", car: "muscle", why: null });
});

test("on foot the joystick pushed up walks the Player forward; walked away the button goes, and pulled back to beside the car, Get in puts them in it", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  const hop = page.getByTestId("hop");
  const out = await getOut(page, touch);
  const car = out.cars[0]!;
  const ahead = async () => from(car, (await world(page)).person!).ahead;

  // A thumb down on the joystick's half and pushed up: forward the way they face, along the car, until it is out of reach behind them.
  await touch.pressAt(1, "stick-zone", 0, 60);
  await touch.moveBy(1, 0, -80);
  await expect.poll(ahead, { timeout: 10000 }).toBeGreaterThan(7);
  await touch.lift(1);
  await expect(hop).toBeHidden();
  const away = await world(page);
  expect(away.hop).toEqual({ can: null, car: null, why: "no car near" });
  // Nothing drove the car: it stands where it was left.
  expect(away.cars[0]).toMatchObject({ x: car.x, y: car.y, speed: 0 });
  // Let go, they stop.
  await expect.poll(async () => (await world(page)).person!.speed).toBe(0);

  // Pulled down, backwards to beside the car again: the button comes back and offers it.
  await touch.pressAt(1, "stick-zone", 0, 0);
  await touch.moveBy(1, 0, 80);
  await expect(hop).toBeVisible({ timeout: 15000 });
  await expect.poll(ahead, { timeout: 15000 }).toBeLessThan(1);
  await touch.lift(1);
  await expect(hop).toContainText("Muscle car");
  await touch.tap("hop");
  await expect.poll(async () => (await world(page)).driving).toBe("muscle");
  expect((await world(page)).person).toBeNull();
  for (const id of GAUGES) await expect(page.getByTestId(id)).toBeVisible();
  for (const id of ["steer-left", "throttle"]) await expect(page.getByTestId(id)).toBeVisible();
  await expect(page.getByTestId("stick")).toBeHidden();
  await expect(hop).toHaveText("Get out");
});

test("on foot the joystick pushed sideways steps the Player to that side, facing the same way", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  const out = await getOut(page, touch);
  const moved = async () => from({ ...out.cars[0]!, ...out.person! }, (await world(page)).person!);
  await touch.pressAt(1, "stick-zone", 0, 60);
  await touch.moveBy(1, -80, 0);
  await expect.poll(async () => (await moved()).left, { timeout: 10000 }).toBeGreaterThan(2);
  await touch.lift(1);
  expect(Math.abs((await moved()).ahead)).toBeLessThan(0.5);
  expect((await world(page)).person!.yaw).toBeCloseTo(out.person!.yaw, 6);
});

test("on foot a finger dragged on the right half looks about: to the right turns them right, up looks up, without a step", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  const out = await getOut(page, touch);
  await touch.pressAt(2, "look-zone", 0, 0);
  await touch.moveBy(2, 120, -60);
  await touch.lift(2);
  const now = (await world(page)).person!;
  expect(now.yaw).toBeLessThan(out.person!.yaw - 0.3);
  expect(now.pitch).toBeGreaterThan(0.1);
  expect(now).toMatchObject({ x: out.person!.x, y: out.person!.y });
  // The other way and down: back round, and level again past it.
  await touch.pressAt(2, "look-zone", 0, 0);
  await touch.moveBy(2, -240, 120);
  await touch.lift(2);
  const back = (await world(page)).person!;
  expect(back.yaw).toBeGreaterThan(out.person!.yaw + 0.3);
  expect(back.pitch).toBeLessThan(0);
});

test("on foot a thumb on each side at once walks and looks together", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  const out = await getOut(page, touch);
  await touch.pressAt(1, "stick-zone", 0, 60);
  await touch.moveBy(1, 0, -80);
  await touch.pressAt(2, "look-zone", 0, 0);
  await touch.moveBy(2, -150, 0, 30);
  await expect.poll(async () => Math.hypot((await world(page)).person!.x - out.person!.x, (await world(page)).person!.y - out.person!.y), { timeout: 10000 }).toBeGreaterThan(3);
  await touch.lift(2);
  await touch.lift(1);
  expect((await world(page)).person!.yaw).toBeGreaterThan(out.person!.yaw + 0.3);
});

test("F gets out and in as the tap does, once a press, and not while the game is paused", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("f");
  await expect.poll(async () => (await world(page)).driving).toBeNull();
  await expect(page.getByTestId("speed")).toBeHidden();
  await page.keyboard.press("f");
  await expect.poll(async () => (await world(page)).driving).toBe("muscle");
  await expect(page.getByTestId("speed")).toBeVisible();

  // Held down, the key's repeats do nothing more: out, and still out.
  await page.keyboard.down("f");
  await expect.poll(async () => (await world(page)).driving).toBeNull();
  // A second down with no up between is how a held key's repeat arrives.
  await page.keyboard.down("f");
  await page.keyboard.down("f");
  await page.waitForTimeout(300);
  expect((await world(page)).driving).toBeNull();
  await page.keyboard.up("f");
  await page.keyboard.press("f");
  await expect.poll(async () => (await world(page)).driving).toBe("muscle");

  // Paused, nothing happens until Resume.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("pause-menu")).toBeVisible();
  await page.keyboard.press("f");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("pause-menu")).toBeHidden();
  await page.waitForTimeout(200);
  expect((await world(page)).driving).toBe("muscle");
});

test("going faster than a walk the button is dimmed and says to stop, and a tap on it does nothing", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  const hop = page.getByTestId("hop");
  await touch.press(1, "throttle");
  await expect.poll(async () => (await world(page)).cars[0]!.speed, { timeout: 10000 }).toBeGreaterThan(4);
  await expect(hop).toHaveText("Stop to get out");
  await expect(hop).toHaveClass(/dim/);
  expect((await world(page)).hop).toEqual({ can: null, car: "muscle", why: "too fast" });
  // Tapped with the other thumb while the Throttle is held: still in the car.
  await touch.tap("hop");
  await page.waitForTimeout(200);
  expect((await world(page)).driving).toBe("muscle");
  await touch.lift(1);
});

test("Reset car while on foot puts the Player back in the car at the spawn", async ({ page }) => {
  await page.goto("/");
  const touch = await fingers(page);
  const start = await world(page);
  const out = await getOut(page, touch);
  await touch.pressAt(1, "stick-zone", 0, 60);
  await touch.moveBy(1, 0, -80);
  await expect.poll(async () => from(out.cars[0]!, (await world(page)).person!).ahead, { timeout: 10000 }).toBeGreaterThan(3);
  await touch.lift(1);
  await touch.tap("pause");
  await expect(page.getByTestId("pause-menu")).toBeVisible();
  await page.getByTestId("reset").click();
  await expect.poll(async () => (await world(page)).driving).toBe("muscle");
  const back = await world(page);
  expect(back.person).toBeNull();
  expect(back.cars).toEqual(start.cars);
  for (const id of GAUGES) await expect(page.getByTestId(id)).toBeVisible();
  await expect(page.getByTestId("hop")).toHaveText("Get out");
});

test("the hop button is a thumb's size, between the Pads, clear of the pause button, the Gauges and the pedals' guide, with Mirror on too", async ({ page }) => {
  await page.goto("/");
  const box = async (id: string) => (await page.getByTestId(id).boundingBox())!;
  const apart = (a: Awaited<ReturnType<typeof box>>, b: Awaited<ReturnType<typeof box>>) =>
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
  const clear = async (why: string) => {
    const hop = await box("hop");
    expect(hop.width, why).toBeGreaterThanOrEqual(44);
    // As tall as the pause button beside it.
    expect(hop.height, why).toBeGreaterThanOrEqual(36);
    expect(hop.height, why).toBeCloseTo((await box("pause")).height, 0);
    for (const id of ["pause", "speed", "gear", "pedals", "steer-left", "steer-right", "brake", "clutch-kick", "throttle", "handbrake"])
      expect(apart(hop, await box(id)), `${why}: the hop button and ${id}`).toBe(true);
  };
  await clear("as placed");
  // Its two lines of words fit inside it.
  await page.keyboard.press("f");
  await expect(page.getByTestId("hop")).toContainText("Muscle car");
  expect(await page.getByTestId("hop").evaluate((el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.keyboard.press("f");
  await page.evaluate(() => document.body.classList.add("mirror"));
  await clear("mirrored");
});

test("How to play says where the Garage is, how to get out and in, and how each of the five cars drives", async ({ page }) => {
  await page.goto("/");
  await (await fingers(page)).tap("pause");
  await page.getByTestId("how-to-play").click();
  const sheet = page.getByTestId("how-to-play-sheet");
  await expect(sheet).toContainText("Cars and the Garage");
  await expect(sheet).toContainText("behind you and to the left");
  for (const words of ["Get out", "Get in", "Road car", "Coupé", "Hatchback", "Muscle car", "Pickup"]) await expect(sheet).toContainText(words);
});

test("the tyre marks a car laid stay on the ground when the Player gets out of it", async ({ page }) => {
  await page.goto("/");
  const seen = () => page.evaluate(() => (window as unknown as { driftSim: { effects(): { marks: number; smoke: number } } }).driftSim.effects());
  const speed = async () => (await world(page)).cars[0]!.speed;
  // The Handbrake in a turn at speed locks the rears, which leave marks.
  await page.keyboard.down("w");
  await expect.poll(speed, { timeout: 10000 }).toBeGreaterThan(8);
  await page.keyboard.down("a");
  await page.keyboard.down(" ");
  await expect.poll(async () => (await seen()).marks, { timeout: 10000 }).toBeGreaterThan(4);
  for (const key of ["w", "a"]) await page.keyboard.up(key);
  await expect.poll(speed, { timeout: 10000 }).toBe(0);
  await page.keyboard.up(" ");
  const laid = (await seen()).marks;
  await page.keyboard.press("f");
  await expect.poll(async () => (await world(page)).driving).toBeNull();
  // Walking lays none and wipes none, and the smoke clears.
  await page.keyboard.down("w");
  await page.waitForTimeout(1500);
  await page.keyboard.up("w");
  await expect.poll(async () => (await seen()).smoke).toBe(0);
  expect((await seen()).marks).toBe(laid);
});
