import { describe, expect, it } from "vitest";
import { carsFrom, startCar, startFrom, theCars } from "../src/parts/car/cars";
import { BODY_STYLES, FIRST_LOOK } from "../src/parts/car/look";
import { createSim, footprint, readSim, stepSim, type Controls, type Tuning } from "../src/parts/car/sim";
import { launch } from "../src/parts/car/testDrive";
import { knobsOf, read, withValue } from "../src/drives/knobs";
import { METRO } from "../src/parts/car/metro";
import type { Place } from "../src/parts/map/place";
import list from "../src/cars.json";
import driftCar from "../src/cars/drift-car.json";
import saved from "../src/tuning.json";

const tuning = saved as Tuning;
const drift = driftCar as Tuning;
/** The Road car as the cars file writes it: the first car, with no numbers of its own. */
const road = { id: "road", name: "Road car", look: { body: "coupe", paint: "#e9e7e1" } };
/** The Garage's cars, which lie over the saved drift car: every one but the Road car, whose feel is tuning.json's to change. */
const garageCars = theCars.filter((c) => c.id !== "road");
/** The two drift cars: the Coupé, and the Muscle car, the Coupé's physics on a shorter wheelbase (Gabriel, 2026-12-11). */
const DRIFT_CARS = ["coupe", "muscle"];
/** The two that are ordinary cars: they grip, and slide only when the Player asks. */
const ordinaryCars = garageCars.filter((c) => !DRIFT_CARS.includes(c.id));
/** A drift car with the numbers the Test drives page may save put back to the saved drift car's. */
const untuned = (t: Tuning) => knobsOf(drift).reduce((out, k) => withValue(out, k.path, read(drift, k.path)), t);
/**
 * The Garage's cars as they are driven here. The Test drives page tunes the Muscle car, so it is driven as it was
 * given, the drift car on a shorter wheelbase, and never with the numbers Gabriel has saved since: a Save is his to make
 * and no test's to refuse.
 */
const asGiven = garageCars.map((c) => (c.id === "muscle" ? { ...c, tuning: untuned(c.tuning) } : c));
/** What each car says for itself in the cars file. */
const said = (id: string) => (list.cars as unknown as { id: string; driver?: { helps?: Record<string, number> } }[]).find((c) => c.id === id)!;

/** One car as the cars file writes it, with whatever is said laid over a plain one. */
const entry = (over: Record<string, unknown> = {}) => ({ id: "van", name: "Van", look: { body: "hatch", paint: "#ffffff" }, ...over });
/** The cars after the Road car, each laid over the Tuning. */
const from = (...cars: unknown[]) => carsFrom(tuning, tuning, { cars: [road, ...cars] }).slice(1);

describe("the cars' list", () => {
  it("gives each car the Tuning with its own numbers laid over it, and leaves the rest as it was", () => {
    const [van] = from(entry({ car: { mass: 1500, tyre: { grip: 0.9 }, gearbox: { ratios: [3, 2, 1] } }, driver: { upshiftRpm: 5000, helps: { spinGuard: 0.5 } } }));
    expect(van!.id).toBe("van");
    expect(van!.name).toBe("Van");
    expect(van!.look).toEqual({ body: "hatch", paint: "#ffffff" });
    expect(van!.tuning.car.mass).toBe(1500);
    // What the car does not say stays the Tuning's, however deep: the rest of its tyre, gearbox and helps.
    expect(van!.tuning.car.wheelbase).toBe(tuning.car.wheelbase);
    expect(van!.tuning.car.tyre).toEqual({ ...tuning.car.tyre, grip: 0.9 });
    expect(van!.tuning.car.gearbox).toEqual({ ...tuning.car.gearbox, ratios: [3, 2, 1] });
    expect(van!.tuning.driver).toEqual({ ...tuning.driver, upshiftRpm: 5000, helps: { ...tuning.driver.helps, spinGuard: 0.5 } });
    // The wall, the Drift meter and the engines are every car's alike.
    expect(van!.tuning.wall).toEqual(tuning.wall);
    expect(van!.tuning.meter).toEqual(tuning.meter);
    expect(van!.tuning.engines).toEqual(tuning.engines);
  });

  it("never changes the Tuning it was given", () => {
    const before = JSON.stringify(tuning);
    from(entry({ car: { mass: 1500, tyre: { grip: 0.9 } } }));
    expect(JSON.stringify(tuning)).toBe(before);
  });

  it("refuses a car with no id, name or look, naming which", () => {
    expect(() => from(entry(), entry({ id: undefined }))).toThrow(/Car 3 .*no id/);
    expect(() => from(entry({ name: "" }))).toThrow(/"van".*no name/);
    expect(() => from(entry({ look: undefined }))).toThrow(/"van".*no look/);
    expect(() => carsFrom(tuning, tuning, { cars: [] })).toThrow(/no cars/);
    expect(() => carsFrom(tuning, tuning, [entry()])).toThrow(/no cars/);
  });

  it("refuses two cars with one id", () => {
    expect(() => from(entry(), entry({ name: "Another van" }))).toThrow(/"van".*twice/);
  });

  it("refuses a look whose body is not one it can build, or whose paint or lean is not what it should be", () => {
    expect(() => from(entry({ look: { body: "estate", paint: "#ffffff" } }))).toThrow(/"van".*look\.body.*estate/);
    expect(() => from(entry({ look: { body: "hatch" } }))).toThrow(/"van".*look\.paint/);
    expect(() => from(entry({ look: { body: "hatch", paint: "#ffffff", lean: "soft" } }))).toThrow(/"van".*look\.lean/);
    expect(() => from(entry({ look: { body: "hatch", paint: "#ffffff", colour: "#000000" } }))).toThrow(/"van".*look\.colour/);
    for (const body of BODY_STYLES) expect(from(entry({ look: { body, paint: "#ffffff", lean: 1.2 } }))[0]!.look).toEqual({ body, paint: "#ffffff", lean: 1.2 });
  });

  it("refuses a mistyped knob, wherever it is, never passing it in silence", () => {
    expect(() => from(entry({ car: { mas: 1500 } }))).toThrow(/"van".*car\.mas\b/);
    expect(() => from(entry({ car: { tyre: { gripp: 1 } } }))).toThrow(/"van".*car\.tyre\.gripp/);
    expect(() => from(entry({ driver: { upshiftRevs: 5000 } }))).toThrow(/"van".*driver\.upshiftRevs/);
    expect(() => from(entry({ driver: { helps: { spinGard: 0 } } }))).toThrow(/"van".*driver\.helps\.spinGard/);
    expect(() => from(entry({ drivr: { upshiftRpm: 5000 } }))).toThrow(/"van".*drivr/);
    // A key only on an object's prototype is not a knob.
    expect(() => from(entry({ car: { constructor: 5 } }))).toThrow(/"van".*car\.constructor/);
  });

  it("refuses a value of the wrong kind", () => {
    expect(() => from(entry({ car: { mass: "heavy" } }))).toThrow(/"van".*car\.mass/);
    expect(() => from(entry({ car: { mass: null } }))).toThrow(/"van".*car\.mass/);
    expect(() => from(entry({ car: { tyre: 1 } }))).toThrow(/"van".*car\.tyre/);
    expect(() => from(entry({ car: { engine: 5 } }))).toThrow(/"van".*car\.engine/);
    expect(() => from(entry({ car: { gearbox: { ratios: 3 } } }))).toThrow(/"van".*car\.gearbox\.ratios/);
    expect(() => from(entry({ car: { gearbox: { ratios: [3, "two", 1] } } }))).toThrow(/"van".*car\.gearbox\.ratios/);
    expect(() => from(entry({ driver: { helps: { spinGuard: true } } }))).toThrow(/"van".*driver\.helps\.spinGuard/);
    expect(() => from(entry({ driver: [] }))).toThrow(/"van".*driver/);
  });

  it("refuses an engine the Tuning does not have, a diff the simulation does not know, and a gearbox with no ratios", () => {
    expect(() => from(entry({ car: { engine: "V12" } }))).toThrow(/"van".*car\.engine.*V12/);
    expect(() => from(entry({ car: { diff: "welded" } }))).toThrow(/"van".*car\.diff.*welded/);
    expect(() => from(entry({ car: { gearbox: { ratios: [] } } }))).toThrow(/"van".*car\.gearbox\.ratios/);
    expect(() => from(entry({ car: { gearbox: { ratios: [3, 0, 1] } } }))).toThrow(/"van".*car\.gearbox\.ratios/);
  });
});

describe("the cars", () => {
  it("are the Road car, the Coupé, the Hatchback, the Muscle car and the Pickup, in that order, each its own colour", () => {
    expect(theCars.map((c) => [c.id, c.name, c.look.body])).toEqual([
      ["road", "Road car", "coupe"],
      ["coupe", "Coupé", "coupe"],
      ["hatch", "Hatchback", "hatch"],
      ["muscle", "Muscle car", "metro"],
      ["pickup", "Pickup", "pickup"],
    ]);
    expect(new Set(theCars.map((c) => c.look.paint)).size).toBe(5);
  });

  it("the first, the Road car, is tuning.json's car in every number, and may say none of its own", () => {
    expect(theCars[0]!.tuning).toEqual(tuning);
    expect(() => carsFrom(tuning, drift, { cars: [{ ...road, car: { mass: 900 } }] })).toThrow(/"road".*Road car.*car numbers.*tuning\.json/);
    expect(() => carsFrom(tuning, drift, { cars: [{ ...road, driver: { upshiftRpm: 5000 } }] })).toThrow(/"road".*driver numbers.*tuning\.json/);
  });

  it("the Coupé is the saved drift car, untouched: its Tuning is drift-car.json's in every number", () => {
    expect(theCars[1]!.look).toEqual(FIRST_LOOK);
    expect(theCars[1]!.tuning).toEqual(drift);
  });

  it("the Muscle car is the Coupé's physics, locked diff and all, on a wheelbase as short as a Miata's, with tap and hold steering of its own: every other number the drift car's, but for those the Test drives page saves", () => {
    const muscle = byId("muscle");
    expect(muscle.car.wheelbase).toBe(2.3);
    expect(muscle.car.yawInertia).toBeLessThan(drift.car.yawInertia);
    expect(muscle.car.diff).toBe("locked");
    // Tap and hold (decision 0027): only this car has it, until Gabriel has driven it.
    expect(muscle.driver.heldTurn.deg).toBeGreaterThan(0);
    for (const c of theCars) if (c.id !== "muscle") expect(c.tuning.driver.heldTurn.deg, c.id).toBe(0);
    const { steerGripEase } = drift.car, { steerWindPerSecond, heldTurn } = drift.driver;
    expect({
      ...muscle,
      car: { ...muscle.car, wheelbase: drift.car.wheelbase, yawInertia: drift.car.yawInertia, steerGripEase },
      driver: { ...muscle.driver, steerWindPerSecond, heldTurn: { ...muscle.driver.heldTurn, deg: heldTurn.deg, armSeconds: heldTurn.armSeconds } },
    }).toEqual(drift);
    // Its body is built round its wheelbase, 0.8 m past each axle: about a Miata's 3.9 m.
    const box = footprint(muscle.car);
    expect(box.front - box.back).toBeCloseTo(3.9, 6);
  });

  it("the game starts in the Muscle car, which the cars file names; one that names no car is refused", () => {
    expect(startCar).toBe("muscle");
    expect(startFrom(theCars, { cars: [] })).toBe("road");
    expect(() => startFrom(theCars, { start: "mustang", cars: [] })).toThrow(/"mustang".*not one of its cars/);
  });

  it("tuning the Road car shifts no other car: the rest lie over the saved drift car, not over tuning.json", () => {
    const calmer: Tuning = { ...tuning, car: { ...tuning.car, mass: 1400, diff: "open", tyre: { ...tuning.car.tyre, grip: 0.9 } }, driver: { ...tuning.driver, helps: { ...tuning.driver.helps, feintSeconds: 0 } } };
    const [first, ...rest] = carsFrom(calmer, drift, { cars: [road, ...garageCars.map(({ id, name, look }) => ({ id, name, look }))] });
    expect(first!.tuning).toEqual(calmer);
    for (const car of rest) expect(car.tuning, car.id).toEqual(drift);
    // And the game's own: every knob a Garage car leaves unsaid is the drift car's, whatever tuning.json holds.
    // The Coupé and the Muscle car say none; the two ordinary cars say the helps that keep them in line until they are asked, and no others.
    for (const car of garageCars) {
      const own = said(car.id).driver?.helps ?? {};
      for (const [knob, value] of Object.entries(drift.driver.helps))
        if (!(knob in own)) expect(car.tuning.driver.helps[knob as keyof Tuning["driver"]["helps"]], `${car.id} ${knob}`).toBe(value);
      expect(car.tuning.wall, car.id).toEqual(drift.wall);
    }
    expect(said("coupe").driver).toBeUndefined();
  });

  it("each of the others has the engine, gearbox and diff that make it what it is", () => {
    const [, , hatch, muscle, pickup] = theCars.map((c) => c.tuning.car);
    expect([hatch!.engine, hatch!.gearbox.ratios.length, hatch!.diff]).toEqual(["1.6_NA_4cyl", 5, "open"]);
    expect([muscle!.engine, muscle!.gearbox.ratios.length, muscle!.diff]).toEqual(["2.0T_4cyl", 6, "locked"]);
    expect([pickup!.engine, pickup!.gearbox.ratios.length, pickup!.diff]).toEqual(["4.0_I6", 5, "locked"]);
  });

  it("each Driver's revs fit its engine: it changes up under the redline and down above idle, and pulls away where the engine pulls", () => {
    for (const { name, tuning: t } of garageCars) {
      const engine = t.engines[t.car.engine]!;
      expect(t.driver.upshiftRpm, name).toBeLessThan(engine.redlineRpm);
      expect(t.driver.downshiftRpm, name).toBeGreaterThan(engine.idleRpm);
      expect(t.driver.downshiftRpm, name).toBeLessThan(t.driver.upshiftRpm);
      // The Burnout's revs only where there is a Line lock: 0 says the car has none.
      for (const revs of [t.driver.launchRpm, t.driver.biteRpm, t.driver.lowRevCap, ...(t.driver.burnoutRpm > 0 ? [t.driver.burnoutRpm] : [])]) {
        expect(revs, name).toBeGreaterThan(engine.idleRpm);
        expect(revs, name).toBeLessThan(engine.redlineRpm);
      }
    }
  });
});

describe("the body's box", () => {
  it("runs 0.8 m past each axle and out to the track, from the centre of mass", () => {
    // Today's car: 2.5 m between the axles, 52% of its weight on the front, so the centre of mass is
    // 1.2 m behind the front axle and 1.3 m ahead of the rear; 1.5 m across.
    const box = footprint({ wheelbase: 2.5, frontWeight: 0.52, trackWidth: 1.5 });
    expect(box.front).toBeCloseTo(2.0, 9);
    expect(box.back).toBeCloseTo(-2.1, 9);
    expect(box.half).toBeCloseTo(0.75, 9);
  });

  it("is as wide as the Metro the Muscle car wears, to 2 cm, so it hits a wall where its side is seen", () => {
    const { car } = byId("muscle");
    expect(Math.abs((METRO.halfWidth * car.wheelbase) / METRO.wheelbase - footprint(car).half)).toBeLessThan(0.02);
  });

  it("is the box that hits the wall: a car stood with its nose just in the wall touches it, one just clear does not", () => {
    const yard: Place = { paths: [], grassGrip: 0.55, cones: [], spawn: { x: 0, y: 0, yaw: 0 }, wall: { x: 0, y: 0, rx: 60, ry: 40 } };
    const still: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };
    for (const { name, tuning: t } of garageCars) {
      const { front, half } = footprint(t.car);
      // Where the wall's face is at the nose's corners, half the body's width off the middle.
      const face = 60 * Math.sqrt(1 - (half / 40) ** 2);
      const stood = (nose: number) => readSim(stepSim(createSim(t, yard, { x: nose - front, y: 0, yaw: 0 }), still, 1 / 120));
      expect(stood(face + 0.05).wall.touching, name).toBe(true);
      expect(stood(face - 0.2).wall.touching, name).toBe(false);
    }
  });
});

/** A straight of flat tarmac three kilometres long, room for half a minute flat out, and an open pad of it to turn on. */
const straight: Place = {
  paths: [{ name: "the straight", points: [[-1500, 0], [1500, 0]], closed: false, width: 20, curb: 0, grass: 0 }],
  grassGrip: 0.55,
  cones: [],
  spawn: { x: -1450, y: 0, yaw: 0 },
};
const pad: Place = {
  paths: [{ name: "the pad", points: [[-200, 0], [200, 0]], closed: false, width: 300, curb: 0, grass: 0 }],
  grassGrip: 0.55,
  cones: [],
  spawn: { x: 0, y: 0, yaw: 0 },
};
/** Open tarmac four kilometres each way, for a drive that would run off the pad: a bend held on the Throttle, a weave at speed. */
const lot: Place = {
  paths: [{ name: "the lot", points: [[-2000, 0], [2000, 0]], closed: false, width: 4000, curb: 0, grass: 0 }],
  grassGrip: 0.55,
  cones: [],
  spawn: { x: 0, y: 0, yaw: 0 },
};

const idle: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };
const KMH = 3.6;
const G = 9.81;
const DEG = 180 / Math.PI;

type Snap = ReturnType<typeof readSim>;
/** The angle between where the car points and where it is going, degrees: 0 in line, 90 sideways. */
const driftAngle = (s: Snap) => Math.abs(Math.atan2(s.velocity.left, s.velocity.forward)) * DEG;
/**
 * How far the rear axle slides across itself, degrees: a few on grip, tens in a slide. What test/roadCar.test.ts
 * goes by for the Road car, and what tells a slide from a slow tight turn, where the body points 20° and more
 * inside its path by geometry alone, the rears gripping.
 */
const rearSlip = (t: Tuning, s: Snap) => Math.abs(Math.atan2(s.velocity.left - s.yawRate * t.car.wheelbase * t.car.frontWeight, Math.max(1, Math.abs(s.velocity.forward)))) * DEG;
const most = (frames: Snap[], of: (s: Snap) => number) => frames.reduce((m, s) => Math.max(m, of(s)), 0);
const least = (frames: Snap[], of: (s: Snap) => number) => frames.reduce((m, s) => Math.min(m, of(s)), Number.POSITIVE_INFINITY);
/** How far the back is out in a left turn, degrees: + with the car pointing left of where it goes. As test/roadCar.test.ts measures the Road car's slide. */
const tailOut = (s: Snap) => -Math.atan2(s.velocity.left, Math.max(1, Math.abs(s.velocity.forward))) * DEG;
/** Which way the car is going over the ground, degrees, + to the left: where it points, and how far its travel is off that. Read only short of sideways. */
const course = (s: Snap) => (s.yaw + Math.atan2(s.velocity.left, s.velocity.forward)) * DEG;
/** The most `of` ever falls back below the highest it has been: 0 for something that only ever rises. */
const fallsBack = (frames: Snap[], of: (s: Snap) => number) => {
  let peak = Number.NEGATIVE_INFINITY, back = 0;
  for (const s of frames) {
    peak = Math.max(peak, of(s));
    back = Math.max(back, peak - of(s));
  }
  return back;
};
/** The longest that `is` holds on end, seconds. */
const longest = (frames: Snap[], is: (s: Snap) => boolean) => {
  let best = 0, run = 0;
  for (const s of frames) {
    run = is(s) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best / 60;
};
const topGear = (t: Tuning) => t.car.gearbox.ratios.length;
const byId = (id: string) => [theCars[0]!, ...asGiven].find((c) => c.id === id)!.tuning;

/** Every frame of a drive on the pad from `speed`, the controls chosen each frame from the time and the car then. */
const driven = (t: Tuning, place: Place, speed: number, seconds: number, press: (at: number, s: Snap) => Partial<Controls>) => {
  let sim = createSim(t, place, { ...place.spawn, speed });
  const frames: Snap[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    sim = stepSim(sim, { ...idle, ...press(i / 60, readSim(sim)) }, 1 / 60);
    frames.push(readSim(sim));
  }
  return frames;
};

/** Full Throttle from rest for half a minute, the Driver changing gear: what the car did. */
const flatOut = (t: Tuning) => {
  const engine = t.engines[t.car.engine]!;
  const frames = driven(t, straight, 0, 30, () => ({ throttle: 1 }));
  const reached = (kmh: number) => (frames.findIndex((s) => s.speed * KMH >= kmh) + 1) / 60;
  return {
    after2s: frames[119]!.speed,
    gears: [...new Set(frames.map((s) => s.engine.gear))],
    to100: reached(100),
    lowestRpm: Math.min(...frames.map((s) => s.engine.rpm)),
    // On the limiter: within a hundredth of the redline, where the engine is cut.
    secondsOnLimiter: frames.filter((s) => s.engine.rpm >= engine.redlineRpm * 0.99).length / 60,
    endKmh: frames.at(-1)!.speed * KMH,
  };
};

describe("each car pulling away", () => {
  const runs = new Map(asGiven.map((c) => [c.id, flatOut(c.tuning)]));

  it("gets going on full Throttle, and the Driver changes up through every one of its gears and no further", () => {
    for (const { id, name, tuning: t } of asGiven) {
      const run = runs.get(id)!;
      // Three metres a second in two seconds is a brisk walk turned into a car: none creeps.
      expect(run.after2s, name).toBeGreaterThan(3);
      expect(run.gears, name).toEqual(Array.from({ length: topGear(t) }, (_, i) => i + 1));
    }
  });

  it("never stalls and never sits on its limiter", () => {
    for (const { id, name, tuning: t } of asGiven) {
      const run = runs.get(id)!;
      expect(run.lowestRpm, name).toBeGreaterThanOrEqual(t.engines[t.car.engine]!.idleRpm * 0.95);
      expect(run.secondsOnLimiter, name).toBe(0);
    }
  });

  it("the two drift cars, on one engine, are at 100 km/h soonest, the Pickup next and the Hatchback last, each by a clear margin", () => {
    const to100 = (id: string) => runs.get(id)!.to100;
    for (const id of ["coupe", "hatch", "muscle", "pickup"]) expect(to100(id), id).toBeGreaterThan(0);
    expect(Math.abs(to100("muscle") - to100("coupe"))).toBeLessThan(0.5);
    for (const fast of DRIFT_CARS) expect(to100("pickup") - to100(fast), fast).toBeGreaterThan(0.25);
    for (const other of ["coupe", "muscle", "pickup"]) expect(to100("hatch") - to100(other), other).toBeGreaterThan(1.5);
  });

  it("the Player's own Launch, flicking up near the redline, puts them in the same order", () => {
    const [coupe, hatch, muscle, pickup] = asGiven.map((c) => launch(c.tuning).measures.to100!);
    for (const fast of [coupe!, muscle!]) expect(fast).toBeLessThan(pickup!);
    expect(pickup).toBeLessThan(hatch!);
  });
});

describe("each car's gearbox", () => {
  it("in Manual gears a flick up stops at its top gear: no sixth in the Hatchback or the Pickup", () => {
    for (const { name, tuning: t } of asGiven) {
      // Ten flicks, each a frame pressed and a frame let go, at a speed any gear will pull from.
      const frames = driven(t, straight, 25, 1, (at) => ({ manualGears: true, throttle: 0.6, shiftUp: Math.round(at * 60) % 2 === 0 && at < 20 / 60 }));
      expect(Math.max(...frames.map((s) => s.engine.gear)), name).toBe(topGear(t));
      expect(frames.at(-1)!.engine.gear, name).toBe(topGear(t));
    }
    expect(asGiven.map((c) => topGear(c.tuning))).toEqual([6, 5, 6, 5]);
  });

  it("a car put down going faster than its gears reach starts in its top gear, not one it does not have", () => {
    for (const { name, tuning: t } of asGiven) expect(readSim(createSim(t, straight, { x: 0, y: 0, yaw: 0, speed: 95 })).engine.gear, name).toBe(topGear(t));
  });
});

describe("each car in a bend", () => {
  /** Full lock, the Throttle worked to hold `speed`: the last four seconds of ten, once it has settled. */
  const held = (t: Tuning, speed: number) => driven(t, pad, speed, 10, (_, s) => ({ steer: 1, throttle: s.speed < speed ? Math.min(1, (speed - s.speed) * 0.8 + 0.25) : 0.1 })).slice(6 * 60);

  it("held on full lock at a steady 15 m/s corners at between 0.6 g and 1.05 g, the back in line", () => {
    for (const { name, tuning } of asGiven) {
      // On grip alone: the Muscle car's Held turn, which a button held is at this speed, is test/heldTurn.test.ts's.
      const t: Tuning = { ...tuning, driver: { ...tuning.driver, heldTurn: { ...tuning.driver.heldTurn, deg: 0 } } };
      const frames = held(t, 15);
      // Round a circle the pull to its middle is the speed times how fast the car turns.
      const g = frames.reduce((sum, s) => sum + s.speed * Math.abs(s.yawRate), 0) / frames.length / G;
      expect(g, name).toBeGreaterThan(0.6);
      expect(g, name).toBeLessThan(1.05);
      for (const s of frames) expect(Math.abs(s.speed - 15), name).toBeLessThan(1);
      expect(Math.max(...frames.map(driftAngle)), name).toBeLessThan(8);
    }
  });

  /** Round the bend at 12 m/s for three seconds, then full Throttle for four: the widest the Drift angle got. */
  const powerOut = (t: Tuning) =>
    Math.max(...driven(t, pad, 12, 7, (at, s) => ({ steer: 1, throttle: at < 3 ? (s.speed < 12 ? Math.min(1, (12 - s.speed) * 0.8 + 0.25) : 0.1) : 1 })).slice(3 * 60).map(driftAngle));

  it("on full Throttle out of it the Hatchback and the Pickup both stay in line: the Pickup's tail no longer swings out", () => {
    for (const { name, tuning: t } of ordinaryCars) expect(powerOut(t), name).toBeLessThan(8);
  });
});

describe("each car on the Handbrake", () => {
  /** At 20 m/s, turned in for half a second, then the Handbrake pulled for a second with the wheel still over, then hands off. */
  const pulled = (t: Tuning) => driven(t, pad, 20, 6, (at) => (at < 0.5 ? { steer: 1, throttle: 1 } : at < 1.5 ? { steer: 1, handbrake: 1 } : {}));

  it("it is a Handbrake in every one: at speed the rear wheels stop turning, and the car is still moving", () => {
    for (const { name, tuning: t } of asGiven) {
      const held = pulled(t).slice(30, 90);
      const r = t.car.wheelRadius;
      // Locked: the rear tyres' rubber hardly moving round while the car still does 12 m/s and more.
      expect(Math.min(...held.map((s) => Math.max(Math.abs(s.wheels.rearLeft.spin), Math.abs(s.wheels.rearRight.spin)) * r)), name).toBeLessThan(1);
      expect(held.at(-1)!.speed, name).toBeGreaterThan(12);
      expect(held.every((s) => s.driven.freed > 0), name).toBe(true);
    }
  });

  it("the Coupé's and the Muscle car's swings it right round: past sideways, and still not in line five seconds on", () => {
    for (const id of DRIFT_CARS) {
      const frames = pulled(byId(id));
      expect(most(frames, driftAngle), id).toBeGreaterThan(90);
      expect(driftAngle(frames.at(-1)!), id).toBeGreaterThan(45);
    }
  });

  it("the Hatchback's and the Pickup's swings the back well out, and let go it comes back in line by itself: never round to sideways, never backwards", () => {
    for (const { name, tuning: t } of ordinaryCars) {
      const frames = pulled(t);
      // A slide the Player asked for, where the helps used to hold it under 30°; and short of sideways, no spin.
      expect(most(frames, driftAngle), name).toBeGreaterThan(45);
      expect(most(frames, driftAngle), name).toBeLessThan(90);
      // Let go at 1.5 s: by 4 s it points where it goes again, and it runs on straight, forwards the whole way.
      expect(most(frames.slice(4 * 60), driftAngle), name).toBeLessThan(2);
      expect(Math.abs(frames.at(-1)!.yawRate) * DEG, name).toBeLessThan(0.5);
      expect(least(frames, (s) => s.velocity.forward), name).toBeGreaterThan(1);
      expect(frames.at(-1)!.driven.freed, name).toBe(0);
    }
  });
});

describe("the Hatchback and the Pickup slide when the Player asks, the way steered (Gabriel, 2026-12-10: \"I didn't want drifting to be completely removed\")", () => {
  const SPEEDS = [40, 55, 80];
  const GEARS = [false, true];
  const gearsSaid = (manualGears: boolean) => (manualGears ? "Manual gears" : "the Driver's gears");
  /** The frame the Handbrake is first pulled on, a second in: the frame before it is the car as the pull begins. */
  const PULL = 60;
  /**
   * Gabriel's Recording of 2026-12-10, his own thumbs: Steer left and the Throttle held from the start, the
   * Handbrake pulled a second in for `pull` seconds, then both still held for two seconds more.
   */
  const asked = (t: Tuning, kmh: number, manualGears: boolean, pull: number, handbrake = 1) =>
    driven(t, lot, kmh / KMH, 1 + pull + 2, (at) => ({ manualGears, steer: 1, throttle: 1, handbrake: at >= 1 && at < 1 + pull ? handbrake : 0 }));
  /** How far round it has turned since the pull began, degrees, + the way steered. */
  const turned = (frames: Snap[]) => (frames.at(-1)!.yaw - frames[PULL - 1]!.yaw) * DEG;
  /** The same pull, and at its end every thumb lifted (as he lifted them, within a few frames of each other). */
  const letGo = (t: Tuning, kmh: number, manualGears: boolean, pull: number) =>
    driven(t, lot, kmh / KMH, 8, (at) => (at < 1 + pull ? { manualGears, steer: 1, throttle: 1, handbrake: at >= 1 ? 1 : 0 } : { manualGears }));
  /** In line: the rears gripping and the car no longer turning. */
  const inLine = (t: Tuning, s: Snap) => rearSlip(t, s) < 2 && Math.abs(s.yawRate) * DEG < 1;
  /** The Drift angle while it is still going somewhere: at a standstill it has none to speak of. */
  const widest = (frames: Snap[]) => most(frames.filter((s) => s.speed > 1), driftAngle);

  it.each(ordinaryCars)("$name: Steer and the Throttle held, a Handbrake pull turns it further the way steered, the back well out, and the wheel and the Throttle stay the Player's (his recording: \"I'm holding down left and when I try to slide I go the other way\")", ({ tuning: t }) => {
    for (const kmh of SPEEDS)
      for (const manualGears of GEARS) {
        const at = `from ${kmh} km/h, ${gearsSaid(manualGears)}`;
        const frames = asked(t, kmh, manualGears, 1);
        const since = frames.slice(PULL);
        // Further round than the same held turn with no Handbrake, by half as much again, and never the other way while it is pulled.
        const plain = turned(asked(t, kmh, manualGears, 1, 0));
        expect(plain, at).toBeGreaterThan(0);
        expect(turned(frames), at).toBeGreaterThan(plain * 1.5);
        expect(least(frames.slice(PULL, PULL + 60), (s) => s.yawRate), at).toBeGreaterThan(0);
        // A slide: the back 30° out and more.
        expect(most(since, tailOut), at).toBeGreaterThan(30);
        // The Driver never winds the wheel against the button the Player holds...
        expect(least(since, (s) => s.driven.steer), at).toBeGreaterThanOrEqual(0);
        // ...and while the rears are loose no guard shuts the Throttle they hold. Read in Manual gears, his own
        // setting, where no gear change of the Driver's blips it.
        if (manualGears) expect(least(since.filter((s) => s.driven.freed > 0), (s) => s.driven.throttle), at).toBeGreaterThan(0.5);
        // Half a second of Handbrake is a slide too.
        const dab = asked(t, kmh, manualGears, 0.5);
        expect(turned(dab), `a dab ${at}`).toBeGreaterThan(turned(asked(t, kmh, manualGears, 0.5, 0)));
        expect(most(dab.slice(PULL), tailOut), `a dab ${at}`).toBeGreaterThan(20);
        expect(least(dab.slice(PULL), (s) => s.driven.steer), `a dab ${at}`).toBeGreaterThanOrEqual(0);
      }
  });

  it.each(ordinaryCars)("$name: Steer held and no Throttle, a Handbrake pull at speed takes it round to sideways and past, and the wheel is still never wound against the held button: the stability help stays away until the slide is over, and then is back", ({ tuning: t }) => {
    // Two sceptics, 2026-12-10. Side on, a car goes forwards slower than the Driver counts as sliding (driver.ts's
    // `held`: forwards faster than the tyres' clampSpeed), so the hold runs down however fast it is going sideways.
    // At one second's hold the help was back with the Hatchback doing 40 km/h side on, and wound its wheel to full
    // right lock for half a second against the left button; the Pickup's too, and the Muscle car's from 120 km/h.
    // At two (helps.tractionHoldSeconds) the car is back short of sideways, or has all but stopped, before it runs out.
    for (const kmh of [80, 100, 110, 130])
      for (const pull of [1, 1.5])
        for (const lead of [0, 1]) {
          const at = `a ${pull} s pull from ${kmh} km/h, ${lead ? "a second into the turn" : "Steer and Handbrake together"}`;
          const frames = driven(t, lot, kmh / KMH, lead + pull + 6, (time) => ({ steer: 1, handbrake: time >= lead && time < lead + pull ? 1 : 0 }));
          expect(widest(frames), at).toBeGreaterThan(60);
          expect(least(frames, (s) => s.driven.steer), at).toBeGreaterThanOrEqual(0);
          expect(frames.at(-1)!.driven.freed, at).toBe(0);
        }
  });

  it.each(ordinaryCars)("$name: asked, it goes the way steered: from a dab to a pull that takes it round to sideways its course never once turns back, whatever its nose does as the slide ends", ({ tuning: t }) => {
    // Two sceptics, 2026-12-10, went by which way the nose was turning, and found it turning back against the held
    // button: a degree or two after a dab at 110 km/h, and tens of degrees after a long pull. That bound is tighter
    // than a car is. The nose coming back is the slide ending: the back swings in behind the front again, as
    // the let-go tests below ask of these three, and all the while the car goes on bending the way steered. What
    // Gabriel's recording had was the car itself going the other way, the wheel wound against his thumb: so this
    // goes by the course, which way it travels over the ground, and by the wheel.
    // Round past sideways and tail first a car's own tyres swing its nose back, the Coupé's and the Road car's as
    // these three's: no helps in that, so the course is read only until the Drift angle first reaches 80°.
    for (const kmh of [55, 80, 100, 110])
      for (const throttle of [0, 1]) {
        const pulled = (pull: number, handbrake = 1) => driven(t, lot, kmh / KMH, 1 + pull + 3, (time) => ({ steer: 1, throttle, handbrake: time >= 1 && time < 1 + pull ? handbrake : 0 }));
        for (const pull of [0.2, 0.5, 1, 1.5]) {
          const at = `a ${pull} s pull from ${kmh} km/h, Throttle ${throttle}`;
          const since = pulled(pull).slice(PULL);
          const sideways = since.findIndex((s) => driftAngle(s) >= 80 || s.speed * KMH < 15);
          expect(fallsBack(sideways < 0 ? since : since.slice(0, sideways), course), at).toBeLessThan(0.5);
          expect(least(since, (s) => s.driven.steer), at).toBeGreaterThanOrEqual(0);
        }
        // The sceptics' dab, a fifth of a second: the back steps out and in again, the nose wobbles back a few
        // degrees at most (1.4° at 110 km/h on the Throttle), and it ends further round than with no Handbrake.
        const dab = pulled(0.2);
        expect(fallsBack(dab.slice(PULL), (s) => s.yaw * DEG), `a dab from ${kmh} km/h, Throttle ${throttle}`).toBeLessThan(6);
        expect(turned(dab), `a dab from ${kmh} km/h, Throttle ${throttle}`).toBeGreaterThan(turned(pulled(0.2, 0)));
      }
  });

  // After a long Handbrake turn the clutch comes in on an open diff and the inner rear spins up. Until 2026-12-11
  // the wheelspin limit came back whole in one frame as the rears gripped and shut a held Throttle for up to 1.3 s;
  // the sim now eases it back in as `loose` runs out (driver.ts's wheelspinCap, the physics chat's). What is left is
  // the engine shedding revs with the clutch in while that inner rear spins down: up to about 0.6 s. Braking the
  // spinning wheel (a brake-based diff) would end it; not built.
  it("the Hatchback: the slide over, a Throttle still held is never shut for more than about half a second", () => {
    const hatch = byId("hatch");
    for (const kmh of [30, 50, 80])
      for (const pull of [1, 1.5]) {
        const frames = driven(hatch, lot, kmh / KMH, pull + 10, (time) => ({ steer: 1, throttle: 1, handbrake: time < pull ? 1 : 0 }));
        expect(longest(frames.slice(pull * 60), (s) => s.driven.shiftLeft === 0 && s.driven.throttle < 0.05), `a ${pull} s pull from ${kmh} km/h`).toBeLessThanOrEqual(0.65);
      }
  });

  it.each(ordinaryCars)("$name: let go of everything mid-slide, it gathers itself up or slides to a stop: never round past 120°, never backwards, and the stability help is at work again", ({ tuning: t }) => {
    for (const kmh of SPEEDS)
      for (const pull of [0.5, 1])
        for (const manualGears of GEARS) {
          const at = `${pull} s pull from ${kmh} km/h, ${gearsSaid(manualGears)}`;
          const frames = letGo(t, kmh, manualGears, pull);
          // It was a slide...
          expect(most(frames, tailOut), at).toBeGreaterThan(15);
          // ...that never became a spin, and it never rolled backwards.
          expect(widest(frames), at).toBeLessThan(120);
          expect(least(frames, (s) => s.velocity.forward), at).toBeGreaterThan(-0.1);
          const end = frames.at(-1)!;
          expect(end.speed < 0.5 || inLine(t, end), at).toBe(true);
          expect(end.driven.freed, at).toBe(0);
          expect(end.driven.rearGrip, at).toBe(t.driver.helps.roadRearGrip);
        }
    // The Coupé, let go the same way, goes right round.
    expect(widest(letGo(byId("coupe"), 55, false, 1))).toBeGreaterThan(120);
  });

  it.each(ordinaryCars)("$name: the other Steer button held mid-slide catches it: it comes back in line and drives on, never round past 120°, never backwards", ({ tuning: t }) => {
    for (const kmh of SPEEDS)
      for (const manualGears of GEARS) {
        const at = `from ${kmh} km/h, ${gearsSaid(manualGears)}`;
        // The pull over, the Throttle still down: Steer right for a second and a half, then let go.
        const frames = driven(t, lot, kmh / KMH, 8, (time) => ({ manualGears, steer: time < 2 ? 1 : time < 3.5 ? -1 : 0, throttle: 1, handbrake: time >= 1 && time < 2 ? 1 : 0 }));
        expect(most(frames, tailOut), at).toBeGreaterThan(30);
        expect(widest(frames), at).toBeLessThan(120);
        expect(least(frames, (s) => s.velocity.forward), at).toBeGreaterThan(0);
        const end = frames.at(-1)!;
        expect(inLine(t, end), at).toBe(true);
        expect(end.velocity.forward * KMH, at).toBeGreaterThan(30);
        expect(end.driven.freed, at).toBe(0);
      }
  });

  // Two sceptics, 2026-12-10, held each of the three ordinary cars of then to "a Clutch kick makes it slide" at every speed from 30 to
  // 110 km/h, and none does: the Hatchback never (rear slip 3° to 6°), the Pickup at a crawl and near 40 km/h, the
  // Muscle car (a grip car then, with a V8) up to about 40 km/h. The two tests below stand as they were, and say the opposite of that bound
  // from 50 km/h (a jolt, where it spins the Coupé) and for the Hatchback from 35. A kick here is the clutch's
  // shock through whatever gear the car is in, and the loss of road grip. The shock breaks both rears loose only
  // in a low gear with torque to spare, and never through an open diff, which sends it to the inner wheel. And
  // these rears, once let loose, still hold 1.4 to 1.5 times the fronts: what brings the car back when a
  // Handbrake slide is let go (the let-go and catch tests above), and what a kick cannot beat. At 1.15 to 1.2 the
  // Hatchback's kick steps its back 20° to 40° out from 35 to 80 km/h, and it no longer comes back from a
  // one-second Handbrake pull. One or the other, with these numbers: Gabriel's to choose, or the sim's to part.
  /** Full lock and full Throttle in a bend, the Clutch kick held from 1 s to 1.5 s. */
  const kicked = (t: Tuning, kmh: number, clutchKick = true) => driven(t, lot, kmh / KMH, 7, (at) => ({ steer: 1, throttle: 1, clutchKick: clutchKick && at >= 1 && at < 1.5 }));

  it("the Pickup's six breaks its rears loose with a kick only from a crawl, and the Hatchback's 1.6 has not the torque: from 35 km/h a kick is a jolt it drives through, in line", () => {
    const pickup = byId("pickup"), hatch = byId("hatch");
    expect(most(kicked(pickup, 15).slice(PULL), tailOut)).toBeGreaterThan(25);
    expect(least(kicked(pickup, 15).slice(PULL), (s) => s.driven.steer)).toBeGreaterThanOrEqual(0);
    for (const kmh of [35, 50, 65]) {
      const frames = kicked(hatch, kmh);
      expect(most(frames, (s) => rearSlip(hatch, s)), `from ${kmh} km/h`).toBeLessThan(8);
      expect(frames.at(-1)!.velocity.forward * KMH, `from ${kmh} km/h`).toBeGreaterThan(kmh);
    }
    // At a crawl in first even the 1.6 steps its back out a little, and no more.
    expect(most(kicked(hatch, 15).slice(PULL), tailOut)).toBeLessThan(20);
  });

  it("from 50 km/h a Clutch kick in a bend is a jolt each of the two drives through, where it spins the Coupé", () => {
    for (const { name, tuning: t } of ordinaryCars) {
      const frames = kicked(t, 50.4);
      expect(most(frames, (s) => rearSlip(t, s)), name).toBeLessThan(12);
      expect(frames.at(-1)!.velocity.forward * KMH, name).toBeGreaterThan(40);
    }
    expect(most(kicked(byId("coupe"), 50.4), driftAngle)).toBeGreaterThan(90);
  });

  it("each slides its own way: the Hatchback's back is out sooner than the Pickup's; on the Throttle its little engine cannot hold a slide; and let go, the Pickup is the later back in line", () => {
    const [hatch, pickup] = ordinaryCars.map((c) => c.tuning) as [Tuning, Tuning];
    // How far the back is out a second into a pull, Steer and the Throttle held.
    const out = (t: Tuning, kmh: number) => tailOut(asked(t, kmh, false, 1)[PULL + 59]!);
    for (const kmh of SPEEDS) expect(out(hatch, kmh), `at ${kmh} km/h`).toBeGreaterThan(out(pickup, kmh) + 3);
    // After a half-second pull, both thumbs still down: how many of the next six seconds the rears slide.
    const sliding = (t: Tuning, kmh: number) =>
      driven(t, lot, kmh / KMH, 7.5, (at) => ({ steer: 1, throttle: 1, handbrake: at >= 1 && at < 1.5 ? 1 : 0 })).slice(PULL + 30).filter((s) => rearSlip(t, s) > 6).length / 60;
    for (const kmh of [40, 55]) expect(sliding(hatch, kmh), `at ${kmh} km/h`).toBeLessThan(3);
    // Let go after a one-second pull: how long until it is in line again.
    const back = (t: Tuning, kmh: number) => (letGo(t, kmh, false, 1).findLastIndex((s) => s.speed > 0.5 && !inLine(t, s)) + 1) / 60 - 2;
    for (const kmh of [55, 80]) expect(back(pickup, kmh), `at ${kmh} km/h`).toBeGreaterThan(back(hatch, kmh) + 0.1);
  });
});

describe("the Hatchback and the Pickup are ordinary cars: they never slide by themselves, where the Coupé does", () => {
  /** At 90 km/h on the Throttle: the Steer buttons left, right, left, 0.4 s each, the last then held or let go. In the Coupé, a Feint. */
  const flicked = (t: Tuning, last: number) => driven(t, lot, 25, 6, (at) => ({ steer: at < 0.4 ? 1 : at < 0.8 ? -1 : at < 1.2 ? 1 : last, throttle: 1 }));

  it("a quick left, right, left at 90 km/h on the Throttle is no Feint: the rears are never let loose and the back stays in line", () => {
    for (const { name, tuning: t } of ordinaryCars)
      for (const last of [0, 1]) {
        const frames = flicked(t, last);
        expect(most(frames, (s) => s.driven.freed), `${name}, last ${last}`).toBe(0);
        expect(most(frames, (s) => s.driven.loose), `${name}, last ${last}`).toBe(0);
        expect(most(frames, driftAngle), `${name}, last ${last}`).toBeLessThan(6);
        // The Road car's own bound for the same thumbs (test/roadCar.test.ts).
        expect(most(frames, (s) => rearSlip(t, s)), `${name}, last ${last}`).toBeLessThan(7);
      }
    // The same thumbs let the Coupé's rears loose and send it round past sideways.
    const coupe = flicked(byId("coupe"), 1);
    expect(most(coupe, (s) => s.driven.freed)).toBeGreaterThan(0);
    expect(most(coupe, driftAngle)).toBeGreaterThan(90);
  });

  it("a weave of the Steer buttons, eight swings on the Throttle at 100 and 120 km/h, never builds into a slide", () => {
    const weave = (t: Tuning, speed: number, side: number) => most(driven(t, lot, speed, side * 8, (at) => ({ steer: Math.floor(at / side) % 2 ? -1 : 1, throttle: 1 })), (s) => rearSlip(t, s));
    for (const { name, tuning: t } of ordinaryCars)
      for (const [speed, side] of [[28, 0.6], [28, 0.8], [33, 0.7]] as const) expect(weave(t, speed, side), `${name} at ${speed} m/s, ${side} s a side`).toBeLessThan(12);
    expect(weave(byId("coupe"), 28, 0.8)).toBeGreaterThan(20);
  });

  it("nor faster, nor longer: a weave from 100 to 160 km/h, eight swings or sixteen, on the Throttle or off it, and a left, right, left at 150 km/h, with the Light Brake too", () => {
    // Two sceptics, 2026-12-10. With the rears holding 1.5 times the fronts on grip the Hatchback's weave built from
    // 115 km/h, each swing wider than the last, to 20° of rear slip at 120 km/h and 32° at 140, and a flick at
    // 150 km/h put its back 16° out; at 1.6 the Muscle car's and the Pickup's built from 145 km/h, or over sixteen
    // swings from 140 (26° and 16°). The stability help caught every one, at full opposite lock with the Throttle
    // shut: a slide all the same, and nobody asked. On grip all three now hold twice the fronts, as the Road car
    // does (tyre.rearGrip times helps.roadRearGrip), and none passes 6° here.
    const swung = (t: Tuning, kmh: number, side: number, swings: number, throttle: number, manualGears = false) =>
      driven(t, lot, kmh / KMH, side * swings, (at) => ({ manualGears, steer: Math.floor(at / side) % 2 ? -1 : 1, throttle }));
    // 0.5 s a side, the last then held or let go; the Light Brake, if any, from the second swing.
    const flick = (t: Tuning, throttle: number, brake: number, manualGears: boolean, last: number) =>
      driven(t, lot, 150 / KMH, 6, (at) => ({ manualGears, steer: at < 0.5 ? 1 : at < 1 ? -1 : at < 1.5 ? 1 : last, throttle, brake: at >= 0.5 ? brake : 0 }));
    for (const { name, tuning: t } of ordinaryCars) {
      const drives: [string, Snap[]][] = [
        ["eight swings, 0.6 s a side, from 120 km/h on the Throttle", swung(t, 120, 0.6, 8, 1)],
        ["eight swings, 0.7 s a side, from 140 km/h off it, Manual gears", swung(t, 140, 0.7, 8, 0, true)],
        ["eight swings, 0.7 s a side, from 160 km/h on the Throttle", swung(t, 160, 0.7, 8, 1)],
        ["eight swings, 0.75 s a side, from 160 km/h on the Throttle", swung(t, 160, 0.75, 8, 1)],
        ["sixteen swings, 0.6 s a side, from 100 km/h on the Throttle", swung(t, 100, 0.6, 16, 1)],
        ["sixteen swings, 0.7 s a side, from 140 km/h on the Throttle", swung(t, 140, 0.7, 16, 1)],
        ...[0, 1].flatMap((last): [string, Snap[]][] => [
          [`a flick at 150 km/h off the Throttle, last ${last}`, flick(t, 0, 0, false, last)],
          [`a flick at 150 km/h on the Throttle, the Light Brake from the second swing, Manual gears, last ${last}`, flick(t, 1, 0.3, true, last)],
        ]),
      ];
      for (const [what, frames] of drives) {
        expect(most(frames, (s) => rearSlip(t, s)), `${name}, ${what}`).toBeLessThan(8);
        // The body's own angle only while it is still going fast: held full over as it slows, a tight turn has its own.
        expect(most(frames.filter((s) => s.speed * KMH > 60), driftAngle), `${name}, ${what}`).toBeLessThan(8);
        expect(most(frames, (s) => s.driven.freed), `${name}, ${what}`).toBe(0);
      }
    }
  });

  /** Full lock and full Throttle from a standstill, six seconds. */
  const tight = (t: Tuning) => driven(t, lot, 0, 6, () => ({ steer: 1, throttle: 1 }));

  it("a slow tight turn on full Throttle pulls round and away, the rears gripping: never a donut", () => {
    for (const { name, tuning: t } of ordinaryCars) {
      const frames = tight(t);
      expect(most(frames, (s) => rearSlip(t, s)), name).toBeLessThan(8);
      // What the body points inside its path here is the turn's own geometry, most at a crawl: well short of sideways.
      expect(most(frames.filter((s) => s.speed > 3), driftAngle), name).toBeLessThan(30);
      // Away: the Pickup's locked diff is not held at a crawl by the wheelspin limit.
      expect(frames.at(-1)!.speed * KMH, name).toBeGreaterThan(35);
    }
    // The Coupé spins its rears into a donut and goes nowhere.
    const coupe = tight(byId("coupe"));
    expect(most(coupe.filter((s) => s.speed > 3), driftAngle)).toBeGreaterThan(90);
    expect(coupe.at(-1)!.speed * KMH).toBeLessThan(25);
  });

  it("lifting off in the middle of a fast bend, or braking in it, does not spin it", () => {
    for (const { name, tuning: t } of ordinaryCars)
      for (const speed of [20, 28]) {
        const lifted = driven(t, lot, speed, 9, (at) => ({ steer: 1, throttle: at < 2 ? 1 : 0 }));
        expect(most(lifted, (s) => rearSlip(t, s)), `${name} lifting off at ${speed} m/s`).toBeLessThan(8);
        // In Manual gears, so the Driver does not back up once it has stopped.
        const braked = driven(t, lot, speed, 9, (at) => ({ manualGears: true, steer: 1, throttle: at < 2 ? 1 : 0, brake: at < 2 ? 0 : 1 }));
        expect(most(braked, (s) => rearSlip(t, s)), `${name} braking at ${speed} m/s`).toBeLessThan(8);
      }
  });

  it("Brake and Throttle together at a standstill is no Burnout: none has a Line lock, and it stands still at idle", () => {
    const both = (t: Tuning, manualGears: boolean) => driven(t, lot, 0, 3, () => ({ manualGears, brake: 1, throttle: 1 }));
    for (const { name, tuning: t } of ordinaryCars)
      for (const manualGears of [true, false]) {
        const frames = both(t, manualGears);
        expect(frames.some((s) => s.engine.lineLock), name).toBe(false);
        expect(most(frames, (s) => s.speed), name).toBeLessThan(0.05);
        expect(most(frames, (s) => Math.max(Math.abs(s.wheels.rearLeft.spin), Math.abs(s.wheels.rearRight.spin))), name).toBeLessThan(0.5);
        expect(most(frames, (s) => s.engine.rpm), name).toBeLessThan(t.engines[t.car.engine]!.idleRpm + 300);
      }
    // The Coupé keeps its Burnout: the rears spin up against the front brakes.
    const coupe = both(byId("coupe"), true);
    expect(coupe.some((s) => s.engine.lineLock)).toBe(true);
    expect(most(coupe, (s) => s.wheels.rearLeft.spin)).toBeGreaterThan(20);
  });

  it("the Light Brake stops it though the Throttle thumb is still down, as far as with it lifted", () => {
    const stopped = (t: Tuning, throttle: number) => {
      const at = driven(t, lot, 25, 30, () => ({ manualGears: true, brake: 0.3, throttle })).find((s) => s.speed < 0.05);
      return at ? Math.hypot(at.position.x, at.position.y) : Number.POSITIVE_INFINITY;
    };
    for (const { name, tuning: t } of ordinaryCars) expect(stopped(t, 1), name).toBeLessThan(stopped(t, 0) + 2);
    // The Coupé's override shuts only a share of the Throttle: it drives on against the Brake.
    expect(stopped(byId("coupe"), 1)).toBe(Number.POSITIVE_INFINITY);
  });
});
