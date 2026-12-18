import { describe, expect, it } from "vitest";
import { theCars } from "../src/parts/car/cars";
import { createSim, readSim, stepSim, type Controls, type Snapshot, type Tuning } from "../src/parts/car/sim";
import type { Place } from "../src/parts/map/place";

// Tap and hold steering (decision 0027), on the car that has it.
const asBuilt = theCars.find((c) => c.id === "muscle")!.tuning;
/** The Muscle car with its tap and hold steering always on, as it was before a brake tap had to arm it (DSM-57). */
const muscle: Tuning = { ...asBuilt, driver: { ...asBuilt.driver, heldTurn: { ...asBuilt.driver.heldTurn, armSeconds: 0 } } };
/** The same car without the Held turn: what a held button did before, on its tyres alone. */
const plain: Tuning = { ...muscle, driver: { ...muscle.driver, heldTurn: { ...muscle.driver.heldTurn, deg: 0 } } };
const lot: Place = {
  paths: [{ name: "the lot", points: [[-3000, 0], [3000, 0]], closed: false, width: 6000, curb: 0, grass: 0 }],
  grassGrip: 0.55,
  cones: [],
  spawn: { x: 0, y: 0, yaw: 0 },
};
const idle: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };
const DEG = 180 / Math.PI;

/** Every frame of a drive from `kmh`, the Throttle down unless the script says. */
const drive = (t: Tuning, kmh: number, seconds: number, press: (at: number) => Partial<Controls>) => {
  let sim = createSim(t, lot, { ...lot.spawn, speed: kmh / 3.6 });
  return Array.from({ length: Math.round(seconds * 60) }, (_, i) => {
    sim = stepSim(sim, { ...idle, throttle: 1, ...press(i / 60) }, 1 / 60);
    return readSim(sim);
  });
};
const held = (seconds: number, steer = 1) => (at: number) => ({ steer: at < seconds ? steer : 0 });
/** How far the back is out in a left turn, degrees. */
const out = (s: Snapshot) => -Math.atan2(s.velocity.left, s.velocity.forward) * DEG;
/** Which way the car travels over the ground, degrees, + left. */
const course = (s: Snapshot) => s.yaw * DEG - out(s);
const widest = (frames: Snapshot[]) => Math.max(...frames.map((s) => Math.abs(out(s))));
const SPEEDS = [50, 70, 90, 130];

describe("a Steer button tapped, held, and kept held at speed (Gabriel, 2026-12-12: \"if you hold it, it like turns more\")", () => {
  it("a longer tap turns the car more, and a flicker of taps goes round a bend on grip, the back in line", () => {
    for (const kmh of SPEEDS) {
      const turned = [0.05, 0.1, 0.18].map((s) => course(drive(muscle, kmh, 3, held(s)).at(-1)!));
      expect(turned[0], `${kmh}`).toBeGreaterThan(0.3);
      expect(turned[1], `${kmh}`).toBeGreaterThan(turned[0]! * 2);
      expect(turned[2], `${kmh}`).toBeGreaterThan(turned[1]! * 1.5);
      const flicker = drive(muscle, kmh, 4, (at) => ({ steer: at % 0.27 < 0.18 ? 1 : 0 }));
      expect(widest(flicker), `${kmh}`).toBeLessThan(6);
      expect(course(flicker.at(-1)!), `${kmh}`).toBeGreaterThan(30);
    }
  });

  it("yanked over and held, the fronts turn well in and the back is thrown out at once (\"the tires would turn more and throw the car out\")", () => {
    for (const kmh of [90, 130, 160]) {
      const now = drive(muscle, kmh, 1, held(1)), before = drive(plain, kmh, 1, held(1));
      const front = (frames: Snapshot[]) => Math.max(...frames.map((s) => s.steerAngle * DEG));
      expect(front(now), `${kmh}`).toBeGreaterThan(front(before) * 1.4);
      expect(out(now[47]!), `${kmh}`).toBeGreaterThan(25);
      expect(out(before[47]!), `${kmh}`).toBeLessThan(10);
    }
  });

  it("flicked one way and yanked the other, the back is thrown out that way and caught, however short the flick", () => {
    for (const kmh of [50, 65, 80, 90, 130, 160])
      for (const flick of [0.05, 0.1, 0.15, 0.2, 0.3, 0.5, 0.8]) {
        const at = `${flick} s at ${kmh} km/h`;
        const frames = drive(muscle, kmh, 6, (t) => ({ steer: t < flick ? 1 : -1 }));
        expect(widest(frames), at).toBeGreaterThan(25);
        expect(widest(frames), at).toBeLessThan(45);
        expect(course(frames.at(-1)!), at).toBeLessThan(-30);
      }
  });

  it("kept held the back is held out at about 30°: never a spin, however long", () => {
    for (const kmh of [90, 130, 160]) {
      const frames = drive(muscle, kmh, 10, held(10));
      expect(widest(frames), `${kmh}`).toBeGreaterThan(25);
      expect(widest(frames), `${kmh}`).toBeLessThan(40);
      expect(Math.min(...frames.map(out)), `${kmh}`).toBeGreaterThan(-5);
      expect(frames.some((s) => s.meter.active), `${kmh}`).toBe(true);
      expect(frames.every((s) => s.driven.freed === 0), `${kmh}`).toBe(true);
    }
  });

  it("and the car itself goes round further than on its tyres alone, not only its nose", () => {
    for (const kmh of SPEEDS) {
      const now = drive(muscle, kmh, 3, held(3)).at(-1)!, before = drive(plain, kmh, 3, held(3)).at(-1)!;
      expect(course(now), `${kmh}`).toBeGreaterThan(course(before) * 1.4);
    }
  });

  it("let go at any moment it goes on where its nose points, straight within a second and a half, and has turned further than before", () => {
    for (const kmh of SPEEDS)
      for (const seconds of [0.25, 0.35, 0.5, 0.8, 1.2, 1.8, 2.5]) {
        const at = `${seconds} s at ${kmh} km/h`;
        const frames = drive(muscle, kmh, seconds + 3, held(seconds));
        expect(Math.min(...frames.map(out)), at).toBeGreaterThan(-4);
        for (const s of frames.slice(Math.round((seconds + 1.6) * 60))) {
          expect(Math.abs(out(s)), at).toBeLessThan(3);
          expect(Math.abs(s.yawRate) * DEG, at).toBeLessThan(5);
        }
        expect(course(frames.at(-1)!), at).toBeGreaterThan(course(drive(plain, kmh, seconds + 3, held(seconds)).at(-1)!));
      }
  });

  it("the other button swings it out the other way, from a held turn and back again, and never round", () => {
    for (const kmh of SPEEDS) {
      const swapped = drive(muscle, kmh, 6, (at) => ({ steer: at < 2 ? 1 : -1 }));
      expect(course(swapped.at(-1)!), `${kmh}`).toBeLessThan(course(swapped[119]!) - 60);
      const weave = drive(muscle, kmh, 10, (at) => ({ steer: Math.floor(at / 1.2) % 2 ? -1 : 1 }));
      for (const frames of [swapped, weave]) {
        expect(widest(frames), `${kmh}`).toBeLessThan(50);
        expect(frames.every((s) => s.driven.freed === 0), `${kmh}`).toBe(true);
      }
    }
  });

  it("right is left's mirror", () => {
    const left = drive(muscle, 90, 3, held(2)), right = drive(muscle, 90, 3, held(2, -1));
    left.forEach((s, i) => expect(right[i]!.yaw).toBeCloseTo(-s.yaw, 4));
  });

  it("the Throttle lifted or the Brake pressed brings the back in line, still turning the way steered", () => {
    for (const kmh of SPEEDS)
      for (const press of [{ throttle: 0 }, { brake: 1 }]) {
        const frames = drive(muscle, kmh, 3.2, (at) => ({ steer: 1, ...(at >= 2 ? press : {}) }));
        expect(Math.abs(out(frames.at(-1)!)), `${kmh} ${JSON.stringify(press)}`).toBeLessThan(10);
        expect(frames.at(-1)!.yawRate, `${kmh} ${JSON.stringify(press)}`).toBeGreaterThan(0);
      }
  });

  it("at slower speeds too, and on and on: held, it settles in a tight steady Drift and never bogs down or goes round", () => {
    for (const kmh of [35, 40, 50, 65, 90]) {
      const frames = drive(muscle, kmh, 12, held(12)), end = frames.slice(-120);
      expect(widest(frames), `${kmh}`).toBeLessThan(50);
      for (const s of end) {
        expect(out(s), `${kmh}`).toBeGreaterThan(20);
        expect(s.speed * 3.6, `${kmh}`).toBeGreaterThan(35);
        // The radius of the path, a steady Drift's: speed over how fast it turns.
        expect(s.speed / s.yawRate, `${kmh}`).toBeLessThan(9);
      }
    }
  });

  it("there is none at a crawl, up to 25 km/h: held, it is a turn on grip as before", () => {
    const steady = (t: Tuning) => {
      let sim = createSim(t, lot, { ...lot.spawn, speed: 6.5 });
      return Array.from({ length: 300 }, () => {
        sim = stepSim(sim, { ...idle, steer: 1, throttle: readSim(sim).speed < 6.5 ? 0.6 : 0.1 }, 1 / 60);
        return readSim(sim);
      });
    };
    expect(steady(muscle).map((s) => s.yaw)).toEqual(steady(plain).map((s) => s.yaw));
  });

  it("in a Drift begun with the Handbrake or a Clutch kick, the button held turns the car itself further, where it only swung the nose round", () => {
    for (const kmh of [50, 80, 110])
      for (const press of [{ handbrake: 1 }, { clutchKick: true }])
        for (const from of [0.1, 1.5]) {
          const at = `${JSON.stringify(press)} at ${from} s, ${kmh} km/h`;
          const script = (t: number) => ({ steer: 1, ...(t >= from && t < from + 0.4 ? press : {}) });
          const now = drive(muscle, kmh, from + 3, script);
          expect(now[Math.round((from + 0.2) * 60)]!.driven.holding, at).toBe(false);
          expect(widest(now), at).toBeGreaterThan(25);
          expect(widest(now), at).toBeLessThan(70);
          expect(course(now.at(-1)!), at).toBeGreaterThan(course(drive(plain, kmh, from + 3, script).at(-1)!) + 30);
        }
  });

  it("a slide the Player let loose is theirs while they steer out of it or not at all", () => {
    for (const steer of [0, -1]) {
      const frames = drive(muscle, 80, 1.5, (t) => ({ steer: t < 0.7 ? 1 : steer, handbrake: t > 0.1 && t < 0.7 ? 1 : 0 }));
      const during = frames.slice(43).filter((s) => out(s) > 5);
      expect(during.length).toBeGreaterThan(10);
      expect(during.every((s) => !s.driven.holding), `${steer}`).toBe(true);
    }
  });

  it("a Tuning from before it, a Recording's, still drives", () => {
    const { heldTurn: _, ...driver } = muscle.driver;
    const old = { ...muscle, driver } as Tuning;
    expect(drive(old, 90, 2, held(2)).at(-1)!.yaw).toBe(drive(plain, 90, 2, held(2)).at(-1)!.yaw);
  });
});

describe("a tap of the Brake arms it (DSM-57, Gabriel, 2026-12-17: \"if you tap the brakes, then it activates the quicker turning. Otherwise, it drifts like the other car\")", () => {
  const arm = asBuilt.driver.heldTurn.armSeconds;
  const { steerWindPerSecond, steerGripEase } = asBuilt.driver.heldTurn.unarmed;
  /** The Muscle car steered as the Coupé is: no Held turn, its wheel wound as the drift car's. */
  const coupeSteered: Tuning = {
    ...asBuilt,
    car: { ...asBuilt.car, steerGripEase },
    driver: { ...asBuilt.driver, steerWindPerSecond, heldTurn: { ...asBuilt.driver.heldTurn, deg: 0 } },
  };
  /** The Brake tapped for a tenth of a second, then Steer held from `wait` seconds after, for `hold`. */
  const tapThen = (wait: number, hold: number) => (at: number) =>
    at < 0.1 ? { brake: 1, throttle: 0 } : { steer: at >= 0.1 + wait && at < 0.1 + wait + hold ? 1 : 0 };
  const where = (s: Snapshot) => [s.position.x, s.position.y, s.yaw];

  it("armed a few seconds, and without a tap it steers exactly as the Coupé does: the drift car's wheel, no Held turn", () => {
    expect(arm).toBeGreaterThanOrEqual(1);
    expect(arm).toBeLessThanOrEqual(4);
    const drift = theCars.find((c) => c.id === "coupe")!.tuning;
    expect({ steerWindPerSecond, steerGripEase }).toEqual({ steerWindPerSecond: drift.driver.steerWindPerSecond, steerGripEase: drift.car.steerGripEase });
    for (const kmh of SPEEDS)
      for (const press of [held(3), held(0.1), (at: number) => ({ steer: at % 0.27 < 0.18 ? 1 : 0 })]) {
        const now = drive(asBuilt, kmh, 3, press), coupe = drive(coupeSteered, kmh, 3, press);
        expect(now.map(where), `${kmh}`).toEqual(coupe.map(where));
        expect(now.every((s) => !s.driven.holding), `${kmh}`).toBe(true);
      }
  });

  it("tapped, a Steer button held soon after throws the back out as before", () => {
    for (const kmh of [70, 90, 130]) {
      const frames = drive(asBuilt, kmh, 3, tapThen(0.3, 3));
      expect(widest(frames), `${kmh}`).toBeGreaterThan(25);
      expect(widest(frames), `${kmh}`).toBeLessThan(45);
    }
  });

  it("past the few seconds it is unarmed again: held then, it steers as the Coupé", () => {
    const late = drive(asBuilt, 90, arm + 2, tapThen(arm + 0.3, 1.5));
    expect(late.every((s) => !s.driven.holding)).toBe(true);
  });

  it("a Held turn begun while armed is held as long as the button is, past the few seconds: never dropped mid-slide", () => {
    const frames = drive(asBuilt, 90, arm + 3, tapThen(0.2, arm + 3));
    const after = frames.slice(Math.round((arm + 1) * 60));
    expect(after.every((s) => s.driven.holding)).toBe(true);
    expect(Math.min(...after.map(out))).toBeGreaterThan(15);
  });

  it("a car with it always on (armSeconds 0), or with no Held turn, never waits for the Brake", () => {
    expect(drive(muscle, 90, 1, held(1)).some((s) => s.driven.holding)).toBe(true);
    for (const c of theCars) if (c.id !== "muscle") expect(c.tuning.driver.heldTurn.armSeconds, c.id).toBe(0);
  });
});
