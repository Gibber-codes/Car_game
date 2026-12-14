import { describe, expect, it } from "vitest";
import { createSim, readSim, stepSim, type Controls, type Snapshot } from "../src/parts/car/sim";
import type { Place } from "../src/parts/map/place";
import tuning from "../src/cars/drift-car.json";
import { steerAngle, turnWheels } from "../src/parts/car/sim/car";
import { selfAlign } from "../src/parts/car/sim/driver";

/**
 * The tests' own open pad of tarmac, the old Drift pad's rectangle (|x| ≤ 60, |y| ≤ 40), grass beyond,
 * so the physics is tested away from any track. Laid as 1 m strips, so its ends are square, as the
 * old pad's were: a long run at speed leaves it at x = 60 just as it did.
 */
const PAD_HALF_WIDTH = 40;
const pad: Place = {
  paths: Array.from({ length: PAD_HALF_WIDTH * 2 }, (_, k) => {
    const y = -PAD_HALF_WIDTH + 0.5 + k;
    return { name: `pad strip ${k}`, points: [[-59.5, y], [59.5, y]], closed: false, width: 1, curb: 0, grass: 0 };
  }),
  grassGrip: 0.55,
  cones: [],
  spawn: { x: 0, y: 0, yaw: 0 },
};

const idle: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };

/** Runs the simulation for `seconds` of frames of length `dt`, with the same controls throughout. */
const drive = (controls: Partial<Controls>, seconds: number, dt = 1 / 60, speed = 15) => {
  let sim = createSim(tuning, pad, { x: 0, y: 0, yaw: 0, speed });
  for (let t = 0; t < seconds - 1e-9; t += dt) sim = stepSim(sim, { ...idle, ...controls }, dt);
  return readSim(sim);
};

describe("pedals", () => {
  it("holding the throttle from rest pulls the car away, and the brake brings it back to rest", () => {
    const pulled = drive({ throttle: 1 }, 2, 1 / 60, 0);
    expect(pulled.speed).toBeGreaterThan(5);
    expect(pulled.position.x).toBeGreaterThan(5);

    // Brake held on past the stop puts it in reverse, so the stop is when the speed first reaches 0.
    const stop = record({ brake: 1 }, 4, 15);
    expect(stop.some((s) => s.speed === 0)).toBe(true);
  });

  it("the car rolls to a stop on its own with no pedals", () => {
    expect(drive({}, 120).speed).toBe(0);
  });
});

describe("the engine and gears", () => {
  it("as the car speeds up the Driver shifts up through the gears, the revs never past redline or below idle", () => {
    let sim = createSim(tuning, pad, { x: 0, y: 0, yaw: 0 });
    const engine = tuning.engines[tuning.car.engine as keyof typeof tuning.engines];
    const gears = new Set<number>();
    let lowest = Infinity, highest = 0;
    for (let i = 0; i < 25 * 60; i++) {
      sim = stepSim(sim, { ...idle, throttle: 1 }, 1 / 60);
      const s = readSim(sim);
      gears.add(s.engine.gear);
      lowest = Math.min(lowest, s.engine.rpm);
      highest = Math.max(highest, s.engine.rpm);
    }
    expect([...gears]).toEqual([1, 2, 3, 4, 5, 6].slice(0, gears.size));
    expect(gears.size).toBeGreaterThanOrEqual(5);
    expect(lowest).toBeGreaterThanOrEqual(engine.idleRpm * 0.95);
    expect(highest).toBeLessThanOrEqual(engine.redlineRpm * 1.02);
  });

  it("standing still the engine idles in first, and it never stalls when the car is braked to a stop", () => {
    let sim = createSim(tuning, pad, { x: 0, y: 0, yaw: 0, speed: 20 });
    for (let i = 0; i < 6 * 60 && readSim(sim).speed > 0; i++) sim = stepSim(sim, { ...idle, brake: 1 }, 1 / 60);
    for (let i = 0; i < 60; i++) sim = stepSim(sim, idle, 1 / 60);
    const stopped = readSim(sim);
    const engine = tuning.engines[tuning.car.engine as keyof typeof tuning.engines];
    expect(stopped.speed).toBe(0);
    expect(stopped.engine.rpm).toBeCloseTo(engine.idleRpm, -1);
    expect(stopped.engine.gear).toBe(1);
  });
});

const WHEELS = ["frontLeft", "frontRight", "rearLeft", "rearRight"] as const;

/** Every substep's snapshot of a drive, frames of exactly one substep so nothing is skipped. */
const record = (controls: Partial<Controls>, seconds: number, speed: number, yaw = 0) => {
  let sim = createSim(tuning, pad, { x: 0, y: 0, yaw, speed });
  const out = [];
  for (let i = 0; i < seconds * 120; i++) {
    sim = stepSim(sim, { ...idle, ...controls }, 1 / 120);
    out.push(readSim(sim));
  }
  return out;
};

/** How often a wheel's spin turns back on itself by more than 0.5 rad/s: chatter. */
const chatter = (shots: ReturnType<typeof record>, wheel: (typeof WHEELS)[number]) => {
  let flips = 0;
  for (let i = 2; i < shots.length; i++) {
    const a = shots[i - 1]!.wheels[wheel].spin - shots[i - 2]!.wheels[wheel].spin;
    const b = shots[i]!.wheels[wheel].spin - shots[i - 1]!.wheels[wheel].spin;
    if (Math.abs(a) > 0.5 && Math.abs(b) > 0.5 && Math.sign(a) !== Math.sign(b)) flips++;
  }
  return flips;
};

const engine = tuning.engines[tuning.car.engine as keyof typeof tuning.engines];
const box = tuning.car.gearbox;
/** The revs the road would turn the engine to in a gear, whatever the wheels are doing. */
const roadRpm = (forward: number, gear: number) =>
  gear === 0 ? 0 : (Math.abs(forward) / tuning.car.wheelRadius) * Math.abs(gear < 0 ? box.reverse : box.ratios[gear - 1]!) * box.finalDrive * (60 / (2 * Math.PI));

/** Runs a script of controls, a function of time, recording every substep. */
const script = (at: (t: number) => Partial<Controls>, seconds: number, speed: number, t: typeof tuning = tuning) => {
  let sim = createSim(t, pad, { x: 0, y: 0, yaw: 0, speed });
  const out = [];
  for (let i = 0; i < seconds * 120; i++) {
    sim = stepSim(sim, { ...idle, ...at(i / 120) }, 1 / 120);
    out.push(readSim(sim));
  }
  return out;
};

describe("Burnouts", () => {
  it("holding Brake and Throttle at a standstill is a steady Burnout: first gear held, rears spinning, the car still", () => {
    const burnout = record({ brake: 1, throttle: 1 }, 6, 0);
    const spinning = burnout.slice(Math.round(0.8 * 120));
    expect(burnout.at(-1)!.engine.lineLock).toBe(true);
    expect(new Set(burnout.map((s) => s.engine.gear))).toEqual(new Set([1]));
    expect(Math.min(...spinning.map((s) => s.wheels.rearLeft.spin))).toBeGreaterThan(30);
    expect(Math.min(...burnout.map((s) => s.engine.rpm))).toBeGreaterThanOrEqual(engine.idleRpm * 0.98);
    expect(chatter(burnout, "rearLeft")).toBeLessThanOrEqual(2);
    expect(Math.hypot(burnout.at(-1)!.position.x, burnout.at(-1)!.position.y)).toBeLessThan(1);
    // The control: Throttle alone drives away.
    expect(record({ throttle: 1 }, 2, 0).at(-1)!.position.x).toBeGreaterThan(3);
  });

  describe("a circle Burnout: Brake and Throttle in first with a Steer button held", () => {
    const both = { manualGears: true, throttle: 1, brake: 1 };
    /** The last three seconds: how fast it turns, degrees a second, and how far the nose's and the tail's axles run from the middle of the circle. */
    const circling = (run: Snapshot[]) => {
      const end = run.slice(-360), mean = (of: (s: Snapshot) => number) => end.reduce((sum, s) => sum + of(s), 0) / end.length;
      const { wheelbase, frontWeight } = tuning.car, x = mean((s) => s.position.x), y = mean((s) => s.position.y);
      const out = (ahead: number) => mean((s) => Math.hypot(s.position.x + ahead * Math.cos(s.yaw) - x, s.position.y + ahead * Math.sin(s.yaw) - y));
      const turns = end.map((s) => (s.yawRate * 180) / Math.PI);
      return { slowest: Math.min(...turns), fastest: Math.max(...turns), nose: out(wheelbase * (1 - frontWeight)), tail: out(-wheelbase * frontWeight), spin: Math.min(...end.map((s) => s.wheels.rearLeft.spin)) };
    };

    it.each([1, -1])("from a standstill it swings its tail round its nose, steadily, the way steered (%i, +1 left)", (steer) => {
      // Gabriel, 2026-12-12: "in first gear, I want to be able to hit the gas and the brakes and do a burnout. Like one of those circle burnouts."
      const run = script(() => ({ ...both, steer }), 12, 0);
      const { slowest, fastest, nose, tail, spin } = circling(run);
      const [least, most] = steer > 0 ? [slowest, fastest] : [-fastest, -slowest];
      expect(least).toBeGreaterThan(80);
      expect(most - least).toBeLessThan(10);
      expect(nose).toBeLessThan(1.3);
      expect(tail).toBeGreaterThan(2 * nose);
      expect(spin).toBeGreaterThan(40);
      expect(new Set(run.map((s) => s.engine.gear))).toEqual(new Set([1]));
      // Round once within six seconds of the thumbs going down.
      expect(Math.abs(run[6 * 120]!.yaw)).toBeGreaterThan(2 * Math.PI);
    });

    it("comes out of a straight Burnout when Steer is held, and goes back to it when Steer is let go", () => {
      const run = script((t) => ({ ...both, steer: t > 2 && t < 7 ? 1 : 0 }), 12, 0);
      expect(run[2 * 120 - 1]!.engine.lineLock).toBe(true);
      expect((run[7 * 120 - 1]!.yawRate * 180) / Math.PI).toBeGreaterThan(80);
      expect(run.at(-1)!.engine.lineLock).toBe(true);
      expect(run.at(-1)!.speed).toBeLessThan(0.3);
    });

    it("rolling into it at 25 km/h slows into the same circle; in second, or on the Light Brake, there is none", () => {
      expect(circling(script((t) => ({ ...both, steer: 1, brake: t > 0.4 ? 1 : 0 }), 12, 25 / 3.6)).slowest).toBeGreaterThan(80);
      const second = script((t) => ({ ...both, steer: 1, shiftUp: t < 0.1, throttle: t < 0.3 ? 0 : 1 }), 6, 0);
      expect(second.at(-1)!.engine.gear).toBe(2);
      expect(Math.max(...second.map((s) => Math.abs(s.yawRate)))).toBeLessThan(0.3);
      expect(Math.max(...script(() => ({ ...both, steer: 1, brake: 0.3 }), 4, 0).map((s) => Math.abs(s.yawRate)))).toBeLessThan(0.3);
    });

    it("braking for a bend with the Throttle thumb still down is no Burnout: from 60 km/h the Brake still shuts the Throttle and slows the car", () => {
      const run = script((t) => ({ manualGears: true, steer: 1, throttle: 1, brake: t > 0.5 ? 1 : 0 }), 1.5, 60 / 3.6);
      expect(run.at(-1)!.driven.throttle).toBeLessThan(0.05);
      expect(run[60]!.speed - run.at(-1)!.speed).toBeGreaterThan(5);
    });
  });

  it("with Manual gears in second, a Line lock never stalls the engine", () => {
    const run = script((t) => (t < 0.1 ? { manualGears: true, shiftUp: true } : { manualGears: true, brake: 1, throttle: 1 }), 3, 0);
    expect(run.at(-1)!.engine.gear).toBe(2);
    expect(Math.min(...run.map((s) => s.engine.rpm))).toBeGreaterThanOrEqual(engine.idleRpm * 0.98);
  });
});

describe("the gears", () => {
  it("the limiter holds the revs at redline, even with Manual gears left in first", () => {
    const flatOut = record({ manualGears: true, throttle: 1 }, 6, 0);
    expect(Math.max(...flatOut.map((s) => s.engine.rpm))).toBeLessThanOrEqual(engine.redlineRpm * 1.02);
  });

  it("braking hard from 35 m/s, the Driver never drops into a gear the road would over-rev, and no wheel chatters", () => {
    const all = record({ brake: 1 }, 6, 35);
    const stop = all.slice(0, all.findIndex((s) => s.speed === 0) + 1);
    for (const s of stop) expect(roadRpm(s.velocity.forward, s.engine.gear)).toBeLessThanOrEqual(engine.redlineRpm);
    for (const w of WHEELS) expect(chatter(stop, w), w).toBeLessThanOrEqual(2);
  });

  it("wheelspin never makes the Driver shift: full throttle and full lock from 12 m/s holds the gear until the road speed asks", () => {
    const slide = record({ throttle: 1, steer: 1 }, 2, 12);
    for (let i = 1; i < slide.length; i++) {
      const was = slide[i - 1]!;
      const now = slide[i]!;
      if (now.engine.gear > was.engine.gear) expect(roadRpm(was.velocity.forward, was.engine.gear)).toBeGreaterThan(tuning.driver.upshiftRpm * 0.9);
    }
  });

  it("a Handbrake drift entry at 25 m/s holds the gear, and drive comes back soon after the Handbrake is let go", () => {
    const run = script((t) => ({ throttle: 1, steer: t < 1.5 ? 1 : 0, handbrake: t < 1 ? 1 : 0 }), 2, 25);
    const start = run[0]!.engine.gear;
    expect(new Set(run.slice(0, 120).map((s) => s.engine.gear))).toEqual(new Set([start]));
    const after = run.slice(Math.round(1.4 * 120));
    expect(after.some((s) => s.engine.clutch > 0.9)).toBe(true);
  });

  it("after each shift the clutch comes back in over a moment, not in one jolt", () => {
    const launch = record({ throttle: 1 }, 6, 0);
    for (let i = 1; i < launch.length; i++) expect(launch[i]!.engine.clutch - launch[i - 1]!.engine.clutch).toBeLessThan(0.5);
    for (const w of WHEELS) expect(chatter(launch, w), w).toBeLessThanOrEqual(2);
  });

  it("the Handbrake held at a standstill with Throttle never shifts gear", () => {
    expect(new Set(record({ handbrake: 1, throttle: 1 }, 1.5, 0).map((s) => s.engine.gear))).toEqual(new Set([1]));
  });
});

describe("reverse", () => {
  it("holding Brake alone at a standstill puts it in reverse and backs the car up; Throttle goes forward again", () => {
    const back = record({ brake: 1 }, 2.5, 0);
    expect(back.at(-1)!.engine.gear).toBe(-1);
    expect(back.at(-1)!.velocity.forward).toBeLessThan(-0.5);
    // A short tap does not.
    expect(record({ brake: 1 }, 0.3, 0).at(-1)!.engine.gear).toBe(1);
    const run = script((t) => (t < 1.5 ? { brake: 1 } : t < 2 ? {} : { throttle: 1 }), 4, 0);
    expect(run.at(-1)!.engine.gear).toBeGreaterThanOrEqual(1);
    expect(run.at(-1)!.velocity.forward).toBeGreaterThan(1);
  });

  it("sliding sideways is not standing still: Brake held while sliding never puts it in reverse", () => {
    let sim = createSim(tuning, pad, { x: 0, y: 0, yaw: Math.PI / 2, speed: 0 });
    sim = { ...sim, body: { ...sim.body, vx: 10, vy: 0 } };
    for (let i = 0; i < 0.7 * 120; i++) sim = stepSim(sim, { ...idle, brake: 1 }, 1 / 120);
    expect(readSim(sim).speed).toBeGreaterThan(tuning.car.crawlSpeed);
    expect(readSim(sim).engine.gear).toBeGreaterThanOrEqual(1);
  });
});

describe("the Tuning", () => {
  it("a spawn that isn't a number is refused at once, never left to hang the game", () => {
    expect(() => createSim(tuning, pad, { x: 0, y: 0, yaw: 0, speed: Number.NaN })).toThrow(/spawn/);
    expect(() => createSim(tuning, pad, { x: 0, y: Number.POSITIVE_INFINITY, yaw: 0 })).toThrow(/spawn/);
  });

  it("a diff the simulation doesn't know is refused, not quietly made open", () => {
    const bad = { ...tuning, car: { ...tuning.car, diff: "limited" } };
    expect(() => createSim(bad, pad, { x: 0, y: 0, yaw: 0 })).toThrow(/diff/);
  });
});

describe("Manual gears", () => {
  const manual = { manualGears: true };
  it("the Driver never shifts; the Player's shift buttons do", () => {
    let sim = createSim(tuning, pad, { x: 0, y: 0, yaw: 0 });
    const flat = { ...idle, ...manual, throttle: 1 };
    for (let i = 0; i < 6 * 120; i++) sim = stepSim(sim, flat, 1 / 120);
    expect(readSim(sim).engine.gear).toBe(1);
    for (let i = 0; i < 30; i++) sim = stepSim(sim, { ...flat, shiftUp: true }, 1 / 120);
    expect(readSim(sim).engine.gear).toBe(2);
    sim = stepSim(sim, flat, 1 / 120);
    sim = stepSim(sim, { ...flat, shiftDown: true }, 1 / 120);
    expect(readSim(sim).engine.gear).toBe(1);
  });

  it("the Player chooses reverse: Brake held stays in first; down at a standstill is R, Throttle backs up, up is first again", () => {
    expect(script(() => ({ ...manual, brake: 1 }), 2, 0).at(-1)!.engine.gear).toBe(1);
    const run = script((t) => ({ ...manual, shiftDown: t < 0.05, throttle: t > 0.3 && t < 2 ? 1 : 0, brake: t >= 2 && t < 4.5 ? 1 : 0, shiftUp: t > 4.6 && t < 4.65 }), 5, 0);
    const reversing = run[Math.round(1.9 * 120)]!;
    expect(reversing.engine.gear).toBe(-1);
    expect(reversing.velocity.forward).toBeLessThan(-0.5);
    expect(run.at(-1)!.engine.gear).toBe(1);
  });

  it("a down tap in reverse while rolling backwards stays in reverse", () => {
    const run = script((t) => ({ ...manual, shiftDown: t < 0.05 || (t > 1.5 && t < 1.55), throttle: t > 0.3 ? 1 : 0 }), 2, 0);
    expect(run.at(-1)!.engine.gear).toBe(-1);
  });

  it("a downshift the road would over-rev is refused", () => {
    const taps = (t: number, at: number[]) => at.some((a) => t > a && t < a + 0.03);
    // At 30 m/s it starts in third; second would be 7,790 rpm and first over 12,000.
    const run = script((t) => ({ ...manual, shiftDown: taps(t, [0.5, 0.7]) }), 1.5, 30);
    expect(run[0]!.engine.gear).toBe(3);
    expect(Math.max(...run.map((s) => s.engine.rpm))).toBeLessThanOrEqual(engine.redlineRpm * 1.02);
    // Even second would be 7,790 rpm at 30 m/s, so both taps are refused.
    expect(run.at(-1)!.engine.gear).toBe(3);
  });

  it("the Driver's blip on a downshift follows the Tuning's blipRpm: a smaller one blips harder", () => {
    // At 25.5 m/s it starts in third; a tap down to second (about 6,600 rpm) leaves the revs well short.
    const blip = (blipRpm: number) => {
      const t = { ...tuning, driver: { ...tuning.driver, blipRpm } };
      const run = script((s) => ({ ...manual, shiftDown: s > 0.5 && s < 0.53 }), 0.8, 25.5, t);
      expect(run.at(-1)!.engine.gear).toBe(2);
      return Math.max(...run.slice(Math.round(0.5 * 120)).map((s) => s.driven.throttle));
    };
    const gentle = blip(20000);
    const hard = blip(100);
    expect(gentle).toBeGreaterThan(0);
    expect(gentle).toBeLessThan(0.5);
    expect(hard).toBe(1);
  });
});

describe("wheel spin", () => {
  it("pulling away at full throttle, the rear wheels speed up smoothly instead of chattering", () => {
    const launch = record({ throttle: 1 }, 3, 0);
    for (const w of WHEELS) expect(chatter(launch, w), w).toBeLessThanOrEqual(2);
  });

  it("braking hard to a stop, no wheel chatters and the tyres together never push the car forward", () => {
    for (const steer of [0, 0.5]) {
      const all = record({ brake: 1, steer }, 4, 15);
      // Until the stop: brake held on past it puts the car in reverse, which is the next test's business.
      const stop = all.slice(0, all.findIndex((s) => s.speed === 0) + 1);
      expect(stop.at(-1)!.speed, `steer ${steer}`).toBe(0);
      for (const w of WHEELS) expect(chatter(stop, w), `${w}, steer ${steer}`).toBeLessThanOrEqual(2);
      // One tyre alone may push: a locked diff turns both rears at one speed, so in a turn the inside
      // one pulls forward while the outside one drags harder. Together they only ever hold the car back.
      const push = stop.map((s) => WHEELS.reduce((total, w) => total + s.wheels[w].fx, 0));
      expect(Math.max(...push), `steer ${steer}`).toBeLessThan(1);
    }
  });

  it("a car rolling at 2 m/s stops within half a second on the brake", () => {
    const stop = record({ brake: 1 }, 0.5, 2);
    expect(stop.at(-1)!.speed).toBe(0);
  });

  it("full lock and full throttle from rest: no wheel chatters, either way round", () => {
    for (const steer of [1, -1]) {
      const spin = record({ throttle: 1, steer }, 5, 0);
      for (const w of WHEELS) expect(chatter(spin, w), `${w}, steer ${steer}`).toBeLessThanOrEqual(2);
    }
  });

  it("the handbrake holds the rear wheels against the throttle: they only ever drag the car back", () => {
    const entry = record({ handbrake: 1, throttle: 1, steer: 1 }, 2, 15);
    // Back is against the way the wheel itself travels: once the car has swung round far enough that a
    // rear wheel goes backwards, the held wheel pulls the other way.
    const half = tuning.car.trackWidth / 2;
    for (const [w, side] of [["rearLeft", half], ["rearRight", -half]] as const) {
      const going = entry.filter((s) => s.velocity.forward - s.yawRate * side > 0);
      expect(going.length, w).toBeGreaterThan(60);
      expect(Math.max(...going.map((s) => s.wheels[w].fx)), w).toBeLessThan(1);
      expect(chatter(entry, w), w).toBeLessThanOrEqual(2);
    }
  });
});

describe("the low-speed clamp", () => {
  const deg = Math.PI / 180;
  type Tyre = Partial<typeof tuning.car.tyre>;
  const tuned = (tyre: Tyre) => ({ ...tuning, car: { ...tuning.car, tyre: { ...tuning.car.tyre, ...tyre } } });
  /** Every substep for `seconds`, the car spawned at `speed` travelling `travelDeg` off where it points. */
  const run = (tyre: Tyre, controls: Partial<Controls>, seconds: number, speed: number, travelDeg: number) => {
    let sim = createSim(tuned(tyre), pad, { x: 0, y: 0, yaw: 0, speed, travel: travelDeg * deg });
    const out = [];
    for (let i = 0; i < seconds * 120; i++) {
      sim = stepSim(sim, { ...idle, ...controls }, 1 / 120);
      out.push(readSim(sim));
    }
    return out;
  };

  it("rolling sideways at 1 m/s, no wheel's side force changes sign between substeps, even on a sharp tyre", () => {
    // A touch of throttle keeps it from resting; a tyre peaking at 2° is stiff enough to overshoot without the clamp.
    for (const peakSlipDeg of [tuning.car.tyre.peakSlipDeg, 4, 2]) {
      const shots = run({ peakSlipDeg }, { throttle: 0.1 }, 1, 1, 90);
      for (const w of WHEELS) {
        let flips = 0;
        for (let i = 1; i < shots.length; i++) {
          const was = shots[i - 1]!.wheels[w].fy, now = shots[i]!.wheels[w].fy;
          if (Math.abs(was) > 1 && Math.abs(now) > 1 && Math.sign(was) !== Math.sign(now)) flips++;
        }
        expect(flips, `${w}, peak ${peakSlipDeg}°`).toBe(0);
      }
    }
  });

  it("a drift at speed is exactly the same with the clamp on as with it off", () => {
    const on = run({}, { steer: -1, throttle: 1 }, 1.5, 20, 30);
    const off = run({ clampSpeed: 0 }, { steer: -1, throttle: 1 }, 1.5, 20, 30);
    expect(Math.min(...on.map((s) => s.speed))).toBeGreaterThan(tuning.car.tyre.clampSpeed);
    expect(Math.max(...on.map((s) => Math.abs(s.meter.angle)))).toBeGreaterThan(20 * deg);
    expect(on.at(-1)!.position).toEqual(off.at(-1)!.position);
    expect(on.at(-1)!.yaw).toBe(off.at(-1)!.yaw);
  });
});

describe("grip at normal speeds", () => {
  const deg = Math.PI / 180;
  /** How far the car is travelling off where it points, radians: its body slip. */
  const bodySlip = (s: ReturnType<typeof readSim>) => Math.atan2(s.velocity.left, Math.max(0.1, s.velocity.forward));
  const worst = (shots: ReturnType<typeof record>, of: (s: ReturnType<typeof readSim>) => number) => Math.max(...shots.map((s) => Math.abs(of(s))));

  it("a steady corner at moderate speed holds a small slip angle at every tyre and never spins", () => {
    for (const speed of [15, 25]) {
      const corner = record({ steer: 1, throttle: 0.3 }, 5, speed);
      const settled = corner.slice(2 * 120);
      // The fronts a little past the tyres' peak, as a road car's are held full over (decision 0012); the rears well within it.
      for (const w of WHEELS) expect(worst(settled, (s) => s.wheels[w].slipAngle) / deg, `${w} at ${speed} m/s`).toBeLessThan(w.startsWith("front") ? tuning.car.steerGripDeg + 2 : 9);
      expect(worst(corner, bodySlip) / deg, `body slip at ${speed} m/s`).toBeLessThan(8);
      // Turning left the whole way, at a steady rate, and still going most of the speed it started at.
      expect(Math.min(...settled.map((s) => s.yawRate)), `${speed} m/s`).toBeGreaterThan(0.1);
      expect(corner.at(-1)!.speed, `${speed} m/s`).toBeGreaterThan(speed * 0.7);
    }
  });

  it("held full over at speed, the steering winds on only steerGripDeg past where the fronts travel: a little understeer, never a plough", () => {
    const corner = record({ steer: 1 }, 3, 30);
    expect(worst(corner, (s) => s.wheels.frontLeft.slipAngle) / deg).toBeLessThan(tuning.car.steerGripDeg + 2);
    expect(worst(corner, (s) => s.wheels.frontRight.slipAngle) / deg).toBeLessThan(tuning.car.steerGripDeg + 2);
    expect(corner.at(-1)!.speed).toBeGreaterThan(30 * 0.7);
    // At a crawl the whole lock is there: a tight turn, the car pointing well round within the second.
    const slow = record({ steer: 1, throttle: 0.3 }, 2, 4);
    expect(slow.at(-1)!.yaw).toBeGreaterThan(1.2);
  });

  it("held full over at town speeds too, from 11 km/h up, the fronts never plough: about steerGripDeg of slip, no more", () => {
    for (const speed of [3, 3.5, 4, 5, 6, 7, 8, 9, 10, 12]) {
      for (const controls of [{ steer: 1, throttle: 0.3 }, { steer: -1 }]) {
        // Only while it still goes 9 km/h: nearer a crawl a slip angle says little, the tyre barely moving.
        const turning = record(controls, 3, speed).filter((s) => s.velocity.forward >= 2.5);
        for (const w of ["frontLeft", "frontRight"] as const)
          // The limit is the front axle's; in a turn this tight the inside wheel runs up to 6° more.
          expect(worst(turning, (s) => s.wheels[w].slipAngle) / deg, `${w} from ${speed} m/s`).toBeLessThan(tuning.car.steerGripDeg + 7);
      }
    }
  });

  it("held full over on Low at town speed, the car corners like a road car, near 0.85 g, its rears barely sliding", () => {
    // Gabriel's recording of 2026-12-03, "my turning isn't sharp enough": the fronts were turned to 13°, past
    // their 8° peak, and the car cornered at 0.78 g here. Now they sit at their peak and the road grip holds the rears.
    const run = record({ steer: 1, throttle: 0.35 }, 3, 9);
    const held = run.slice(240);
    const g = held.reduce((sum, s) => sum + s.speed * Math.abs(s.yawRate), 0) / held.length / 9.81;
    expect(g).toBeGreaterThan(0.85);
    expect(Math.max(...run.map((s) => Math.abs(Math.atan2(s.velocity.left, s.velocity.forward))))).toBeLessThan(6 * deg);
  });

  it("a tight turn at 22 km/h on a light Throttle keeps its speed and comes well round: the fronts roll, they don't scrub", () => {
    // With the whole lock still there at this speed the fronts ran at 40° of slip: half the speed gone and 139° round in the same 3 s.
    const turn = record({ steer: 1, throttle: 0.3 }, 3, 6).at(-1)!;
    expect(turn.speed).toBeGreaterThan(5);
    expect(turn.yaw).toBeGreaterThan(150 * deg);
  });

  it("a tight turn at 14 to 18 km/h comes further round than it did with the fronts ploughing", () => {
    // While the lock still tapered off from 9 km/h the fronts ran at 30° of slip here: 93° round from 14 km/h, and 2.9 m/s left and 165° from 18.
    // It still loses speed: in a circle this tight the locked diff drags one rear tyre against the other (decision 0002).
    expect(record({ steer: 1, throttle: 0.3 }, 3, 4).at(-1)!.yaw).toBeGreaterThan(110 * deg);
    const turn = record({ steer: 1, throttle: 0.3 }, 3, 5).at(-1)!;
    expect(turn.speed).toBeGreaterThan(3.2);
    expect(turn.yaw).toBeGreaterThan(172 * deg);
  });

  it("the faster the car, the wider the turn the same held steer gives", () => {
    const radius = (speed: number) => {
      const s = record({ steer: 1, throttle: 0.3 }, 3, speed).at(-1)!;
      return s.speed / s.yawRate;
    };
    const slow = radius(8), mid = radius(15), fast = radius(25);
    expect(mid).toBeGreaterThan(slow * 1.5);
    expect(fast).toBeGreaterThan(mid * 1.5);
  });

  it("braking hard in a straight line stays straight, slows at close to 1 g, and the fronts keep turning", () => {
    const all = record({ brake: 1 }, 5, 30);
    const stop = all.slice(0, all.findIndex((s) => s.speed === 0) + 1);
    const seconds = stop.length / 120;
    expect(30 / seconds / 9.81).toBeGreaterThan(0.7);
    expect(30 / seconds / 9.81).toBeLessThan(1.1);
    expect(Math.abs(stop.at(-1)!.position.y)).toBeLessThan(0.01);
    expect(Math.abs(stop.at(-1)!.yaw)).toBeLessThan(0.1 * deg);
    // No wheel locks while there's speed to lock against: the Player can still steer.
    for (const s of stop.filter((s) => s.speed > 3)) for (const w of WHEELS) expect(Math.abs(s.wheels[w].slipRatio), w).toBeLessThan(0.2);
  });

  it("Brake stamped on in a bend, Throttle still held: the fronts keep turning and the car keeps coming round", () => {
    // Gabriel's recording 2026-12-03_20-42-26: "when I hit the brakes, I just lose all turning". Both
    // fronts locked, the car went straight on at 0.2 g and met the wall.
    const run = script((t) => ({ steer: 1, throttle: 0.7, brake: t > 1 ? 1 : 0 }), 2.5, 16);
    const braking = run.filter((_, i) => i / 120 > 1.4 && run[i]!.speed > 5);
    expect(braking.length).toBeGreaterThan(30);
    for (const s of braking) {
      for (const w of ["frontLeft", "frontRight"] as const) expect(Math.abs(s.wheels[w].slipRatio), w).toBeLessThan(0.3);
      expect(s.yawRate).toBeGreaterThan(0.25);
    }
    // And it slows: the brakes still work harder than the Throttle held against them.
    expect(run.at(-1)!.speed).toBeLessThan(run[120]!.speed - 4);
  });

  it("lifting off at speed slows the car: engine braking, rolling and the air, but far gentler than the brake", () => {
    const lift = record({}, 2, 25);
    const braked = record({ brake: 1 }, 1, 25);
    const loss = 25 - lift[119]!.speed;
    expect(loss).toBeGreaterThan(0.6);
    expect(loss).toBeLessThan(25 - braked.at(-1)!.speed);
    expect(lift.at(-1)!.speed).toBeLessThan(lift[119]!.speed);
  });

  it("lifting off mid-corner tightens the line a little but never swings the back out", () => {
    const run = script((t) => (t < 2 ? { steer: 1, throttle: 0.5 } : { steer: 1 }), 4, 20);
    expect(worst(run, bodySlip) / deg).toBeLessThan(6);
    expect(Math.min(...run.slice(120).map((s) => s.yawRate))).toBeGreaterThan(0);
  });

  it("weaving gently at speed, the car follows its nose and comes back straight", () => {
    const run = script((t) => ({ steer: t < 0.5 ? 1 : t < 1.2 ? -1 : t < 1.6 ? 1 : 0, throttle: 0.3 }), 4, 25);
    expect(worst(run, bodySlip) / deg).toBeLessThan(10);
    expect(Math.abs(bodySlip(run.at(-1)!)) / deg).toBeLessThan(1);
    expect(Math.abs(run.at(-1)!.yawRate)).toBeLessThan(0.05);
  });
});

describe("weight transfer", () => {
  it("cornering hard to the left loads the right-hand wheels; driving straight loads both sides alike", () => {
    const turning = drive({ steer: 1 }, 0.6, 1 / 60, 12);
    const straight = drive({}, 0.6, 1 / 60, 12);
    const w = turning.wheels;
    expect(turning.yawRate).toBeGreaterThan(0);
    // Roughly three to six times the load on the outside; a weight shift a quarter the size fails.
    expect(w.frontRight.load).toBeGreaterThan(w.frontLeft.load * 2);
    expect(w.rearRight.load).toBeGreaterThan(w.rearLeft.load * 2);
    expect(straight.wheels.frontRight.load).toBeCloseTo(straight.wheels.frontLeft.load, 0);
  });

  it("the weight only moves between the wheels: the four loads always add up to the car's weight", () => {
    const weight = tuning.car.mass * 9.81;
    for (const run of [drive({ steer: 1 }, 0.6, 1 / 60, 12), drive({ brake: 1 }, 0.6), drive({ throttle: 1 }, 1, 1 / 60, 0)]) {
      const sum = WHEELS.reduce((total, w) => total + run.wheels[w].load, 0);
      expect(sum).toBeCloseTo(weight, 0);
    }
  });

  it("braking hard moves the weight onto the front wheels", () => {
    const braking = drive({ brake: 1 }, 0.6);
    const coasting = drive({}, 0.6);
    expect(braking.wheels.frontLeft.load).toBeGreaterThan(coasting.wheels.frontLeft.load * 1.1);
    expect(braking.wheels.rearLeft.load).toBeLessThan(coasting.wheels.rearLeft.load * 0.9);
  });
});

describe("grass", () => {
  it("past the tarmac the wheels are on grass, and the same drive ends differently there", () => {
    const run = (y: number) => {
      let sim = createSim(tuning, pad, { x: 0, y, yaw: 0, speed: 15 });
      for (let i = 0; i < 60; i++) sim = stepSim(sim, { ...idle, steer: 1 }, 1 / 60);
      return readSim(sim);
    };
    const onTarmac = run(0);
    const onGrass = run(PAD_HALF_WIDTH + 20);
    expect(onTarmac.wheels.frontLeft.surface).toBe("tarmac");
    expect(onGrass.wheels.frontLeft.surface).toBe("grass");
    // Less grip on grass: the same full lock turns the car less sharply.
    expect(onGrass.yaw).toBeLessThan(onTarmac.yaw * 0.85);
  });

  it("each wheel finds its own surface: a car on the edge has its left wheels on grass, its right on tarmac", () => {
    const sim = stepSim(createSim(tuning, pad, { x: 0, y: PAD_HALF_WIDTH, yaw: 0, speed: 10 }), idle, 1 / 60);
    const w = readSim(sim).wheels;
    expect([w.frontLeft.surface, w.rearLeft.surface]).toEqual(["grass", "grass"]);
    expect([w.frontRight.surface, w.rearRight.surface]).toEqual(["tarmac", "tarmac"]);
  });
});

/** An oval of tyres 60 by 40 m about the origin, no road: all concrete inside. */
const yard: Place = { paths: [], grassGrip: 0.55, cones: [], spawn: { x: 0, y: 0, yaw: 0 }, wall: { x: 0, y: 0, rx: 60, ry: 40 } };

describe("concrete", () => {
  it("inside a wall, ground that isn't road is concrete: it grips as road does, far more than grass, and less if its Tuning says", () => {
    // The Stadium's floor is concrete, and most of a drive is on it: at 0.9 of the road's grip the car
    // circled 13% wider there than on the road (Gabriel's recording 2026-12-03_20-39-53, decision 0018).
    const run = (place: Place, y: number, t: typeof tuning = tuning) => {
      let sim = createSim(t, place, { x: 0, y, yaw: 0, speed: 15 });
      for (let i = 0; i < 60; i++) sim = stepSim(sim, { ...idle, steer: 1 }, 1 / 60);
      return readSim(sim);
    };
    const road = run(pad, 0);
    const concrete = run(yard, 0);
    const grass = run(pad, PAD_HALF_WIDTH + 20);
    expect(concrete.wheels.frontLeft.surface).toBe("concrete");
    expect(concrete.yaw).toBeCloseTo(road.yaw, 2);
    expect(concrete.yaw).toBeGreaterThan(grass.yaw * 1.05);
    const slick = run(yard, 0, { ...tuning, car: { ...tuning.car, tyre: { ...tuning.car.tyre, concreteGrip: 0.9 } } });
    expect(slick.yaw).toBeLessThan(road.yaw * 0.99);
  });
});

describe("bumpers", () => {
  /** A ring road 20 m round the middle of a big yard, with bumpers standing 2 m off its outside, or none. */
  const ring = (withBumpers: boolean): Place => ({
    paths: [{
      name: "ring",
      points: Array.from({ length: 126 }, (_, i) => [20 * Math.cos((2 * Math.PI * i) / 126), 20 * Math.sin((2 * Math.PI * i) / 126)] as const),
      closed: true, width: 8, curb: 0, grass: 0, ...(withBumpers ? { bumpers: 2 } : {}),
    }],
    grassGrip: 0.55, cones: [], spawn: { x: 0, y: 0, yaw: 0 }, wall: { x: 0, y: 0, rx: 80, ry: 80 },
  });
  /** Straight out across the ring at 15 m/s, off the throttle, for three seconds: the furthest the car's middle gets and the hardest it struck. */
  const runOut = (place: Place) => {
    let sim = createSim(tuning, place, { x: 18, y: 0, yaw: 0, speed: 15 });
    let furthest = 0, impact = 0;
    for (let i = 0; i < 3 * 60; i++) {
      sim = stepSim(sim, idle, 1 / 60);
      furthest = Math.max(furthest, readSim(sim).position.x);
      impact = Math.max(impact, readSim(sim).wall.impact);
    }
    return { furthest, impact };
  };

  it("are solid like the tyre wall: run straight at them, the car is stopped on the road's side, never through", () => {
    const bumper = 20 + 4 + 2; // their road-side face
    const hit = runOut(ring(true));
    // The nose is about 2 m ahead of the middle: it stops within a soft half metre of the face.
    expect(hit.furthest).toBeLessThan(bumper - 1.4);
    expect(hit.furthest).toBeGreaterThan(bumper - 3);
    expect(hit.impact).toBeGreaterThan(10);
    // Without them the same run goes well past where they stood.
    expect(runOut(ring(false)).furthest).toBeGreaterThan(bumper + 5);
  });
});

describe("the tyre wall", () => {
  it("into the wall at 15 m/s the car stops, rebounds a little and stays inside the oval", () => {
    let sim = createSim(tuning, yard, { x: 52, y: 0, yaw: 0, speed: 15 });
    let furthest = 0, rebound = 0, impact = 0;
    for (let i = 0; i < 4 * 60; i++) {
      sim = stepSim(sim, idle, 1 / 60);
      const s = readSim(sim);
      furthest = Math.max(furthest, s.position.x);
      if (furthest > 55) rebound = Math.min(rebound, s.velocity.forward);
      impact = Math.max(impact, s.wall.impact);
    }
    const end = readSim(sim);
    // The nose is about 2 m ahead of the centre: it stops within a soft half metre of the wall.
    expect(furthest).toBeGreaterThan(57);
    expect(furthest).toBeLessThan(58.6);
    expect(rebound).toBeLessThan(-0.5);
    expect(rebound).toBeGreaterThan(-7);
    expect(end.position.x).toBeLessThan(58);
    expect(end.speed).toBeLessThan(3);
    // The sound hears the hit: the speed it struck at, once.
    expect(impact).toBeGreaterThan(13);
    expect(impact).toBeLessThan(16);
  });

  it("the wall's impact is 0 while the car is clear of it", () => {
    const sim = stepSim(createSim(tuning, yard, { x: 0, y: 0, yaw: 0, speed: 15 }), idle, 1 / 60);
    expect(readSim(sim).wall).toEqual({ touching: false, impact: 0 });
  });

  it("a glancing blow at speed slides the car along the wall, never through it", () => {
    let sim = createSim(tuning, yard, { x: 0, y: -30, yaw: 0.5, speed: 25 });
    for (let i = 0; i < 5 * 60; i++) {
      sim = stepSim(sim, { ...idle, throttle: 1, steer: -1 }, 1 / 60);
      const { x, y } = readSim(sim).position;
      expect((x / 60) ** 2 + (y / 40) ** 2).toBeLessThan(1);
    }
  });

  /** How far each of the car's body corners is past the yard's wall face, metres (negative inside). */
  const cornerDepths = (s: ReturnType<typeof readSim>) => {
    const { car } = tuning;
    const front = car.wheelbase * (1 - car.frontWeight) + 0.8, back = -(car.wheelbase * car.frontWeight + 0.8), half = car.trackWidth / 2;
    return [[front, half], [front, -half], [back, half], [back, -half]].map(([a, b]) => {
      const x = s.position.x + a! * Math.cos(s.yaw) - b! * Math.sin(s.yaw), y = s.position.y + a! * Math.sin(s.yaw) + b! * Math.cos(s.yaw);
      const f = (x / 60) ** 2 + (y / 40) ** 2;
      return (f - 1) / Math.hypot((2 * x) / 3600, (2 * y) / 1600);
    });
  };

  it("however fast the hit, no corner sinks more than half a metre into the tyres, which are drawn deeper", () => {
    for (const [speed, yaw] of [[40, 0], [55, 0], [55, 0.4], [55, 0.8], [65, 0.4]] as const) {
      let sim = createSim(tuning, yard, { x: 48, y: 0, yaw, speed, travel: 0 });
      let deepest = -Infinity;
      for (let i = 0; i < 2 * 120; i++) {
        sim = stepSim(sim, idle, 1 / 120);
        deepest = Math.max(deepest, ...cornerDepths(readSim(sim)));
      }
      expect(deepest, `${speed} m/s at ${yaw} rad`).toBeLessThanOrEqual(tuning.wall.give + 0.01);
    }
    expect(tuning.wall.give).toBeLessThanOrEqual(0.5);
  });

  it("sliding in side-on, one end first, the car thumps the wall once for each end", () => {
    // Pointing up the wall and a little away, travelling straight at it: the back strikes, then the nose swings in.
    let sim = createSim(tuning, yard, { x: 54, y: 0, yaw: Math.PI / 2 - 0.25, speed: 14, travel: 0 });
    const hits: number[] = [];
    for (let i = 0; i < 2 * 120; i++) {
      sim = stepSim(sim, idle, 1 / 120);
      if (readSim(sim).wall.impact > 0) hits.push(readSim(sim).wall.impact);
    }
    const thumps = hits.filter((h) => h >= 1);
    expect(thumps.length).toBeGreaterThanOrEqual(2);
    expect(thumps[0]).toBeGreaterThan(8);
  });

  it("scraping along the wall at a shallow angle thumps once, not over and over", () => {
    let sim = createSim(tuning, yard, { x: 0, y: -37, yaw: -0.12, speed: 20 });
    let thumps = 0;
    for (let i = 0; i < 4 * 60; i++) {
      sim = stepSim(sim, { ...idle, throttle: 0.6, steer: -0.2 }, 1 / 60);
      if (readSim(sim).wall.impact >= 1) thumps++;
    }
    expect(thumps).toBeGreaterThanOrEqual(1);
    expect(thumps).toBeLessThanOrEqual(3);
  });
});

describe("at rest", () => {
  it("a car standing still with no pedals stays exactly where it is", () => {
    const after = drive({}, 5, 1 / 60, 0);
    expect(after.position).toEqual({ x: 0, y: 0 });
    expect(after.speed).toBe(0);
  });

  it("once a braked, turning car has stopped, it stays exactly where it stopped", () => {
    let sim = createSim(tuning, pad, { x: 0, y: 0, yaw: 0, speed: 15 });
    const held = { ...idle, brake: 1, steer: 1 };
    for (let i = 0; i < 6 * 60 && readSim(sim).speed > 0; i++) sim = stepSim(sim, held, 1 / 60);
    const stopped = readSim(sim);
    expect(stopped.speed).toBe(0);
    for (let i = 0; i < 5 * 60; i++) sim = stepSim(sim, { ...idle, steer: 1 }, 1 / 60);
    const later = readSim(sim);
    expect(later.position).toEqual(stopped.position);
    expect(later.yaw).toBe(stopped.yaw);
  });

  it("the brake brings a rolling car to rest well before it would roll to a stop by itself", () => {
    const braked = drive({ brake: 1 }, 1, 1 / 60, 2);
    const rolled = drive({}, 1, 1 / 60, 2);
    expect(braked.speed).toBe(0);
    expect(rolled.speed).toBeGreaterThan(1);
  });
});

describe("the handbrake", () => {
  it("a full handbrake at 15 m/s locks the rear wheels and slows the car clearly", () => {
    const pulled = drive({ handbrake: 1 }, 1);
    const coasting = drive({}, 1);
    expect(Math.abs(pulled.wheels.rearLeft.spin)).toBeLessThan(0.5);
    expect(Math.abs(pulled.wheels.rearRight.spin)).toBeLessThan(0.5);
    expect(coasting.wheels.rearLeft.spin).toBeGreaterThan(30);
    // Coasting has the engine braking it too, so the gap is the locked rears' drag alone.
    expect(pulled.speed).toBeLessThan(15 - 3);
    expect(pulled.speed).toBeLessThan(coasting.speed - 1.5);
    // The fronts keep rolling freely: only the rears are braked.
    expect(Math.abs(pulled.wheels.frontLeft.slipRatio)).toBeLessThan(0.01);
    expect(Math.abs(pulled.wheels.frontRight.slipRatio)).toBeLessThan(0.01);
  });

  it("pulled in a turn, the handbrake swings the back out: the car rotates faster than without it", () => {
    const pulled = drive({ handbrake: 1, steer: 1 }, 1);
    const turning = drive({ steer: 1 }, 1);
    expect(pulled.yawRate).toBeGreaterThan(turning.yawRate * 1.15);
  });

  it("pulled at speed with the wheel let go, the Handbrake still swings the back out: the fronts go to centre, not counter-steer", () => {
    // Gabriel's recording of 2026-12-08, "it should be spinning out my back end": on the phone his steering
    // thumb was off the wheel as he pulled it, and self-aligning steer turned the fronts 30° against the swing.
    const run = script((t) => (t < 0.6 ? { steer: 1, throttle: 1 } : { handbrake: 1, throttle: 1 }), 1.5, 18);
    const deg = Math.PI / 180;
    // Before the spin guard's 45° the wheel is the Player's; past it the guard takes a share toward the slide.
    expect(Math.abs(run[Math.round(1.2 * 120)]!.steerAngle)).toBeLessThan(2 * deg);
    const end = run.at(-1)!;
    expect(Math.abs(Math.atan2(end.velocity.left, end.velocity.forward))).toBeGreaterThan(45 * deg);
  });

  it("in a slide the Player let loose, the Brake never locks the fronts: the car goes the way steered, and hands off it still comes straight", () => {
    // Gabriel, 2026-12-12: "when I hit the brakes, I'm unable to turn. It's like it locks up the tires completely."
    // They did, on purpose (his recording of 2026-12-08, decision 0018's addendum): now they slip a fifth at most.
    const deg = Math.PI / 180;
    const kicked = (t: number) => ({ manualGears: true, steer: 1, throttle: t < 0.5 || t >= 0.8 ? 1 : 0, clutchKick: t >= 0.5 && t < 0.8 });
    for (const throttle of [0, 1]) {
      const [left, off, right] = [1, 0, -1].map((steer) => script((t) => (t < 1.5 ? kicked(t) : { manualGears: true, steer, brake: 1, throttle }), 2.5, 45 / 3.6)) as [Snapshot[], Snapshot[], Snapshot[]];
      const turned = (run: Snapshot[]) => (run.at(-1)!.yaw - run[180]!.yaw) / deg;
      for (const run of [left, off, right]) for (const s of run.slice(185)) for (const w of ["frontLeft", "frontRight"] as const) expect(s.wheels[w].slipRatio).toBeGreaterThan(-0.35);
      // It was 20 and 7 degrees on the Brake alone: the same turn whichever way he steered.
      expect(turned(left) - turned(right)).toBeGreaterThan(40);
      // Hands off, it is braked out of the slide, not into a spin.
      const angle = (s: Snapshot) => Math.abs(Math.atan2(s.velocity.left, s.velocity.forward));
      expect(Math.max(...off.slice(180).map(angle))).toBeLessThan(35 * deg);
    }
    // The knob at 0 locks them, as the Road car's still does.
    const locks = { ...tuning, car: { ...tuning.car, absSlideSlip: 0 } };
    expect(script((t) => (t < 1.5 ? kicked(t) : { manualGears: true, steer: 1, brake: 1 }), 2, 45 / 3.6, locks).at(-1)!.wheels.frontLeft.slipRatio).toBeLessThan(-0.9);
  });

  it("stopped on the Handbrake with a light Throttle, let go it pulls away as cleanly as from rest: the rears barely spin", () => {
    // Gabriel's recording of 2026-12-08, "it's hard to start sometimes": the Handbrake held the engine at
    // about 4,300 rpm while he stood, and let go the clutch snapped in there, spinning the rears 4 to 7 times
    // the road's speed.
    const rearSpin = (run: ReturnType<typeof script>) =>
      Math.max(...run.filter((s) => s.speed > 1).map((s) => Math.max(s.wheels.rearLeft.slipRatio, s.wheels.rearRight.slipRatio)));
    const fromRest = script(() => ({ throttle: 0.3 }), 2, 0);
    const afterStop = script((t) => (t < 3 ? { handbrake: 1, throttle: 0.3 } : { throttle: 0.3 }), 5, 6).slice(3 * 120);
    expect(afterStop[0]!.speed).toBeLessThan(0.3);
    expect(rearSpin(afterStop)).toBeLessThan(Math.max(0.5, rearSpin(fromRest) * 1.5));
  });
});

describe("frame rate", () => {
  it("between substeps the car is drawn part way along, so a fast screen moves smoothly", () => {
    let sim = createSim(tuning, pad, { x: 0, y: 0, yaw: 0, speed: 15 });
    for (let i = 0; i < 3; i++) sim = stepSim(sim, idle, 1 / 240);
    const snap = readSim(sim);
    expect(snap.position.x).toBeGreaterThan(0);
    expect(snap.drawn.x).toBeGreaterThan(0);
    expect(snap.drawn.x).toBeLessThan(snap.position.x);
  });

  it("a slow phone and a fast one drive the same: frames of 1/30, 1/60 and 1/240 s end in the same place", () => {
    // The steering changes at 1.5 s, which every one of these frame lengths lands on exactly.
    const run = (dt: number) => {
      let sim = createSim(tuning, pad, { x: 0, y: 0, yaw: 0 });
      const frames = Math.round(3 / dt);
      for (let i = 0; i < frames; i++) sim = stepSim(sim, { ...idle, throttle: 1, steer: i < frames / 2 ? 0.4 : -0.6 }, dt);
      return readSim(sim);
    };
    const slow = run(1 / 30);
    for (const other of [run(1 / 60), run(1 / 240)]) {
      expect(other.position.x).toBeCloseTo(slow.position.x, 6);
      expect(other.position.y).toBeCloseTo(slow.position.y, 6);
      expect(other.yaw).toBeCloseTo(slow.yaw, 6);
    }
  });
});

describe("steering", () => {
  it("steering left at speed turns the car left", () => {
    const left = drive({ steer: 1 }, 1);
    const straight = drive({}, 1);
    expect(left.yawRate).toBeGreaterThan(0);
    expect(left.position.y).toBeGreaterThan(0.5);
    expect(straight.yawRate).toBe(0);
    expect(Math.abs(straight.position.y)).toBeLessThan(1e-9);
  });

  it("holding a Steer button winds the wheel toward full lock over a moment, not at once", () => {
    const early = drive({ steer: 1 }, 0.05);
    expect(early.driven.steer).toBeGreaterThan(0);
    expect(early.driven.steer).toBeLessThan(0.5);
    expect(drive({ steer: 1 }, 1).driven.steer).toBe(1);
    expect(drive({ steer: -1 }, 1).driven.steer).toBe(-1);
  });

  it("letting go of a Steer button springs the wheel back to centre", () => {
    let sim = createSim(tuning, pad, { x: 0, y: 0, yaw: 0, speed: 15 });
    for (let i = 0; i < 60; i++) sim = stepSim(sim, { ...idle, steer: 1 }, 1 / 60);
    const held = readSim(sim).driven.steer;
    sim = stepSim(sim, idle, 1 / 60);
    const justLetGo = readSim(sim).driven.steer;
    for (let i = 0; i < 60; i++) sim = stepSim(sim, idle, 1 / 60);
    expect(justLetGo).toBeLessThan(held);
    expect(justLetGo).toBeGreaterThan(0);
    expect(readSim(sim).driven.steer).toBe(0);
  });

  it("reversing at speed with a Steer button held gives no more lock than going forwards at that speed", () => {
    // Mirror the sideways speed too: reversing, the front axle's line of travel is flipped end for end.
    for (const left of [0, 1, -1]) {
      for (const steer of [1, -1]) {
        const ahead = steerAngle(tuning.car, steer, 12, left);
        const back = steerAngle(tuning.car, steer, -12, -left);
        expect(Math.abs(back)).toBeLessThanOrEqual(Math.abs(ahead) + 1e-12);
      }
    }
  });

  it("full lock at a crawl is 52 degrees", () => {
    expect(steerAngle(tuning.car, 1, 1, 0)).toBeCloseTo((52 * Math.PI) / 180, 9);
    expect(steerAngle(tuning.car, -1, 1, 0)).toBeCloseTo((-52 * Math.PI) / 180, 9);
  });

  /** Seconds for the front wheels to turn from `from` to `to` (radians) toward `want`, the car sliding sideways at `slide` m/s. */
  const timeToTurn = (from: number, to: number, want: number, slide: number, forward = 10) => {
    const h = 1 / 120;
    let angle = from, t = 0;
    while (Math.sign(to - angle) === Math.sign(to - from) && to !== angle && t < 5) {
      angle = turnWheels(tuning.car, angle, want, forward, slide, h);
      t += h;
    }
    return t;
  };
  const lock = (52 * Math.PI) / 180;

  it("from full left, steering right reaches centre in half the time when the car slides right", () => {
    const counter = timeToTurn(lock, 0, -lock, -3);
    const against = timeToTurn(lock, 0, -lock, 3);
    expect(against).toBeCloseTo(lock / ((260 * Math.PI) / 180), 1);
    expect(counter).toBeCloseTo(against / 2, 1);
  });

  it("let go, the wheels come back to centre twice as fast as they wind on", () => {
    const back = timeToTurn(lock, 0, 0, 0);
    const on = timeToTurn(0, lock, lock, 0);
    expect(back).toBeCloseTo(on / 2, 1);
  });

  it("reversing, the slide is measured end for end: counter-steer is still the fast way", () => {
    expect(timeToTurn(lock, 0, -lock, 3, -5)).toBeCloseTo(timeToTurn(lock, 0, -lock, -3, 5), 6);
  });

  it("in the game the front wheels follow the wheel at a rate, never jumping to it", () => {
    let sim = createSim(tuning, pad, { x: 0, y: 0, yaw: 0, speed: 2 });
    sim = stepSim(sim, { ...idle, steer: 1 }, 1 / 60);
    const s = readSim(sim);
    expect(s.steerAngle).toBeGreaterThan(0);
    expect(s.steerAngle).toBeLessThanOrEqual(((260 * Math.PI) / 180) / 60 + 1e-9);
  });
});

describe("pedals ease in", () => {
  it("a held Throttle builds up over a fraction of a second instead of slamming on", () => {
    const early = drive({ throttle: 1 }, 0.05, 1 / 60, 0);
    expect(early.driven.throttle).toBeGreaterThan(0);
    expect(early.driven.throttle).toBeLessThan(0.5);
    expect(drive({ throttle: 1 }, 1, 1 / 60, 0).driven.throttle).toBe(1);
  });

  it("a held Brake builds up the same way", () => {
    const early = drive({ brake: 1 }, 0.05);
    expect(early.driven.brake).toBeGreaterThan(0);
    expect(early.driven.brake).toBeLessThan(0.5);
    expect(drive({ brake: 1 }, 0.5).driven.brake).toBe(1);
  });

  it("letting go of a pedal eases it off quickly, and then the car stops pulling", () => {
    let sim = createSim(tuning, pad, { x: 0, y: 0, yaw: 0 });
    for (let i = 0; i < 60; i++) sim = stepSim(sim, { ...idle, throttle: 1 }, 1 / 60);
    sim = stepSim(sim, idle, 1 / 60);
    const justLetGo = readSim(sim);
    expect(justLetGo.driven.throttle).toBeGreaterThan(0);
    expect(justLetGo.driven.throttle).toBeLessThan(1);
    for (let i = 0; i < 15; i++) sim = stepSim(sim, idle, 1 / 60);
    const off = readSim(sim);
    expect(off.driven.throttle).toBe(0);
    for (let i = 0; i < 60; i++) sim = stepSim(sim, idle, 1 / 60);
    expect(readSim(sim).speed).toBeLessThan(off.speed);
  });
});

describe("the Drift meter", () => {
  const deg = Math.PI / 180;
  /** A car at rest-free speed, pointing along x but travelling at an angle to it (+ is to its left). */
  const sliding = (speed: number, travelDeg: number) => readSim(createSim(tuning, pad, { x: 0, y: 0, yaw: 0, speed, travel: travelDeg * deg }));

  it("reads the Drift angle: a car travelling 30 degrees to the left of where it points reads +30, to the right -30", () => {
    expect(sliding(15, 30).meter.angle / deg).toBeCloseTo(30, 5);
    expect(sliding(15, -30).meter.angle / deg).toBeCloseTo(-30, 5);
    expect(sliding(15, 0).meter.angle).toBe(0);
  });

  it("below a walking pace there is no Drift angle at all", () => {
    expect(sliding(1, 60).meter.angle).toBe(0);
  });

  const m = tuning.meter;
  /** A car spawned sliding, after one substep. */
  const slid = (speed: number, travelDeg: number) => readSim(stepSim(createSim(tuning, pad, { x: 0, y: 0, yaw: 0, speed, travel: travelDeg * deg }), idle, 1 / 120));
  /** A handbrake flick into a left turn at 20 m/s, a moment's counter-steer and a little power, then straightening out. */
  const flick = (t: number): Partial<Controls> =>
    t < 0.4 ? { steer: 1, handbrake: 1, throttle: 1 } : t < 1.1 ? { steer: -1, throttle: 0.3 } : { throttle: 0.3 };
  /** The same flick with full counter-steer held too long: it swings through and spins. */
  const overdone = (t: number): Partial<Controls> =>
    t < 0.4 ? { steer: 1, handbrake: 1, throttle: 1 } : t < 2 ? { steer: -1, throttle: 0.3 } : { throttle: 0.4 };

  it("a car sliding at 30 degrees and 15 m/s is in a Drift at once", () => {
    expect(slid(15, 30).meter.active).toBe(true);
  });

  it("too slow, too straight, or spun past the limit is not a Drift", () => {
    expect(slid(m.startSpeed - 1, 30).meter.active).toBe(false);
    expect(slid(15, m.startAngleDeg - 3).meter.active).toBe(false);
    expect(slid(15, m.spinLimitDeg + 20).meter.active).toBe(false);
  });

  it("driving straight, however fast, never starts a Drift and the score stays 0", () => {
    const run = record({ throttle: 1 }, 8, 0);
    expect(run.some((s) => s.meter.active)).toBe(false);
    expect(Math.max(...run.map((s) => s.meter.score))).toBe(0);
  });

  it("a handbrake flick at speed starts a Drift where the same turn without it does not, and the score climbs", () => {
    const pulled = script((t) => (t < 0.8 ? { steer: 1, handbrake: 1 } : t < 1.5 ? { steer: -1 } : {}), 4, 20);
    const turned = script((t) => (t < 0.8 ? { steer: 1 } : t < 1.5 ? { steer: -1 } : {}), 4, 20);
    expect(turned.some((s) => s.meter.active)).toBe(false);
    const drifting = pulled.filter((s) => s.meter.active);
    expect(drifting.length).toBeGreaterThan(30);
    expect(drifting.at(-1)!.meter.score).toBeGreaterThan(drifting[0]!.meter.score);
    // The score climbs on every substep of a Drift, the grace included.
    for (let i = 1; i < pulled.length; i++)
      if (pulled[i]!.meter.active && pulled[i - 1]!.meter.active) expect(pulled[i]!.meter.score).toBeGreaterThan(pulled[i - 1]!.meter.score);
  });

  it("once the angle falls away the Drift lasts the grace time, then ends and its score goes back to 0", () => {
    const run = script(flick, 6, 20);
    const lastActive = run.findLastIndex((s) => s.meter.active);
    expect(lastActive).toBeGreaterThan(0);
    expect(lastActive).toBeLessThan(run.length - 1);
    const lastWide = run.slice(0, lastActive + 1).findLastIndex((s) => Math.abs(s.meter.angle) >= m.carryAngleDeg * deg && s.speed >= m.carrySpeed);
    expect((lastActive - lastWide) / 120).toBeCloseTo(m.graceSeconds, 1);
    expect(run.slice(lastActive + 1).every((s) => s.meter.score === 0 && !s.meter.active)).toBe(true);
  });

  it("swinging from one way to the other carries the same Drift on through the grace, score and all", () => {
    const run = script(overdone, 3.3, 20);
    const swing = run.findIndex((s, i) => i > 0 && s.meter.active && run[i - 1]!.meter.active && Math.sign(s.meter.angle) !== Math.sign(run[i - 1]!.meter.angle) && s.meter.angle !== 0);
    expect(swing).toBeGreaterThan(0);
    expect(run[swing]!.meter.score).toBeGreaterThanOrEqual(run[swing - 1]!.meter.score);
    expect(run[swing]!.meter.score).toBeGreaterThan(0);
  });

  it("a spin past the limit ends the Drift at once, and its score goes back to 0", () => {
    // The Driver's helps catch this one, so it spins with them off.
    const noHelps = { ...tuning, driver: { ...tuning.driver, helps: { ...tuning.driver.helps, selfAlign: 0, spinGuard: 0 } } };
    const run = script(overdone, 4, 20, noHelps);
    const end = run.findIndex((s, i) => i > 0 && run[i - 1]!.meter.active && !s.meter.active);
    expect(end).toBeGreaterThan(0);
    // On the very substep it first goes past the limit, not after a grace.
    expect(end).toBe(run.findIndex((s) => Math.abs(s.meter.angle) / deg > m.spinLimitDeg));
    expect(run[end]!.meter.score).toBe(0);
  });

  it("backing up and swinging round never scores: a Drift only starts going forwards, from driving straight", () => {
    // Brake held to reverse, then steer: the car swings from going backwards through 120 degrees.
    const jTurn = script((t) => (t < 4 ? { brake: 1 } : { brake: 1, steer: 1 }), 8, 0);
    expect(jTurn.some((s) => s.meter.active)).toBe(false);
    // A car already sliding backwards at speed is no Drift either, though its angle is under the limit.
    expect(slid(15, 100).meter.active).toBe(false);
    expect(slid(15, 80).meter.active).toBe(true);
  });

  /** A car spawned sliding at 30 degrees and 8 m/s with some of the meter's numbers changed, every substep. */
  const slowing = (meter: Partial<typeof tuning.meter>, brake = 0) => {
    const t = { ...tuning, meter: { ...tuning.meter, ...meter } };
    let sim = createSim(t, pad, { x: 0, y: 0, yaw: 0, speed: 8, travel: 30 * deg });
    const out = [];
    for (let i = 0; i < 3 * 120; i++) {
      sim = stepSim(sim, { ...idle, brake }, 1 / 120);
      out.push(readSim(sim));
    }
    return out;
  };

  it("a Drift carries on below its starting speed while it stays above the carry-on speed", () => {
    const run = slowing({ startSpeed: 7.5, carrySpeed: 3.5, graceSeconds: 0.01 });
    // Carrying on until the slide straightens (about 21 substeps), not just the one substep the grace allows.
    expect(run.filter((s) => s.meter.active && s.speed < 7.5 && s.speed > 3.5).length).toBeGreaterThan(15);
  });

  it("below the carry-on speed a Drift lasts the grace time, then ends", () => {
    const slow = slowing({ carrySpeed: 7.9, graceSeconds: 0.3, minSpeed: 1 });
    const below = slow.findIndex((s) => s.speed < 7.9);
    const end = slow.findIndex((s) => !s.meter.active);
    expect(below).toBeGreaterThanOrEqual(0);
    expect((end - below) / 120).toBeCloseTo(0.3, 1);
  });

  it("the moment the car is too slow for a Drift angle, the Drift ends and scores nothing more", () => {
    const run = slowing({ minSpeed: 6, graceSeconds: 5 }, 1);
    const slow = run.findIndex((s) => s.speed < 6);
    expect(slow).toBeGreaterThan(0);
    expect(run[slow - 1]!.meter.active).toBe(true);
    expect(run[slow]!.meter).toMatchObject({ active: false, score: 0 });
  });

  it("a bigger, faster Drift scores faster", () => {
    /** The points a Drift scores over its next tenth of a second, once it has started. */
    const after = (speed: number, angle: number) => {
      let sim = stepSim(createSim(tuning, pad, { x: 0, y: 0, yaw: 0, speed, travel: angle * deg }), idle, 1 / 120);
      const started = readSim(sim).meter.score;
      for (let i = 0; i < 12; i++) sim = stepSim(sim, idle, 1 / 120);
      return readSim(sim).meter.score - started;
    };
    // About in proportion: 20 m/s scores about 20/15 of 15 m/s, and 40 degrees about 40/25 of 25.
    expect(after(20, 35) / after(15, 35)).toBeGreaterThan(1.2);
    expect(after(15, 40) / after(15, 25)).toBeGreaterThan(1.4);
  });
});

describe("a long frame", () => {
  it("a 5 s frame, as after a tab back, runs no more than a 0.1 s one: the game slows instead", () => {
    const start = createSim(tuning, pad, { x: 0, y: 0, yaw: 0, speed: 15 });
    const held = { ...idle, throttle: 1 };
    const long = stepSim(start, held, 5);
    const capped = readSim(stepSim(start, held, 0.1));
    const after = readSim(long);
    expect(after.position).toEqual(capped.position);
    expect(after.speed).toBe(capped.speed);
    expect(long.carry).toBeLessThan(1 / 120);
  });
});

describe("the Driver's helps", () => {
  const deg = Math.PI / 180;
  const lock = tuning.car.steerLockDeg * deg;
  type Helps = typeof tuning.driver.helps;
  const withHelps = (helps: Partial<Helps>) => ({ ...tuning, driver: { ...tuning.driver, helps: { ...tuning.driver.helps, ...helps } } });
  const bodySlip = (s: ReturnType<typeof readSim>) => Math.atan2(s.velocity.left, s.velocity.forward);

  it("the self-aligning steer begins at the helps' own speed, well above where the steering's whole lock ends", () => {
    const { helps } = tuning.driver;
    // The back sliding left, the fronts travelling left of where the car points.
    const at = (speed: number) => selfAlign(helps, tuning.car, { forward: speed, speed, engineSpin: 0, frontTravel: 0.3, rearTravel: 0.2, bodySlip: 0.2, slipRate: 0, rearSpin: 0 }).to;
    expect(at(helps.fromSpeed - 0.5)).toBe(0);
    expect(at(helps.fromSpeed + 0.5)).toBeGreaterThan(0);
    expect(helps.fromSpeed).toBeGreaterThan(tuning.car.steerFullLockSpeed + 2);
  });

  /** A run from a car spawned sliding, its nose `slipDeg` left of where it travels (it slides right), with controls a function of time. */
  const slide = (t: typeof tuning, slipDeg: number, at: (t: number) => Partial<Controls>, seconds: number, speed = 15) => {
    let sim = createSim(t, pad, { x: 0, y: 0, yaw: 0, speed, travel: -slipDeg * deg });
    const out = [];
    for (let i = 0; i < seconds * 120; i++) {
      sim = stepSim(sim, { ...idle, ...at(i / 120) }, 1 / 120);
      out.push(readSim(sim));
    }
    return out;
  };
  const frontSlip = (s: ReturnType<typeof readSim>) => (Math.abs(s.wheels.frontLeft.slipAngle) + Math.abs(s.wheels.frontRight.slipAngle)) / 2;
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

  it("self-aligning steer: let go in a slide, at 1 the front wheels line up with where they travel; at 0 they go to centre", () => {
    // Road grip off: this slide starts with no Clutch kick or Handbrake, so it would hold the rears and blur the fronts' line-up.
    const aligned = slide(withHelps({ selfAlign: 1, roadRearGrip: 1 }), 30, () => ({}), 0.6).slice(24);
    const off = slide(withHelps({ selfAlign: 0, roadRearGrip: 1 }), 30, () => ({}), 0.6).slice(24);
    expect(mean(aligned.map(frontSlip)) / deg).toBeLessThan(3);
    expect(mean(off.map(frontSlip)) / deg).toBeGreaterThan(10);
    // Lined up with a slide to the right is counter-steer: the wheels point right.
    expect(aligned[0]!.steerAngle).toBeLessThan(-10 * deg);
  });

  describe("road grip (decision 0014)", () => {
    const road = tuning.driver.helps.roadRearGrip;
    const rearGrip = (s: ReturnType<typeof readSim>) => s.driven.rearGrip;

    it("driving on grip the rears hold roadRearGrip; a slide on its own leaves it on, so the car is caught", () => {
      expect(rearGrip(script(() => ({ steer: 1, throttle: 0.35 }), 1, 10).at(-1)!)).toBe(road);
      // Spawned sliding at 30° with no Clutch kick, Handbrake or Feint: nothing the Player did.
      for (const s of slide(tuning, 30, () => ({}), 0.6)) expect(rearGrip(s)).toBe(road);
    });

    it("a Clutch kick, the Handbrake or a Feint takes it off, and it comes back over tractionHoldSeconds, never at a jump", () => {
      const hold = tuning.driver.helps.tractionHoldSeconds;
      for (const [name, run] of [
        ["kick", script((t) => ({ clutchKick: t < 0.3, throttle: t < 0.3 ? 0 : 1 }), 3, 20)],
        ["handbrake", script((t) => ({ handbrake: t < 0.3 ? 1 : 0 }), 3, 20)],
        ["feint", script((t) => ({ steer: t < tuning.driver.helps.feintSeconds * 0.8 ? -1 : t < 0.6 ? 1 : 0, throttle: 0.35 }), 3, 20)],
      ] as const) {
        expect(Math.min(...run.map(rearGrip)), name).toBe(1);
        expect(run.at(-1)!.driven.rearGrip, name).toBeGreaterThan(1);
        for (let i = 1; i < run.length; i++)
          expect(rearGrip(run[i]!) - rearGrip(run[i - 1]!), name).toBeLessThanOrEqual((road - 1) / hold / 120 + 1e-9);
      }
    });

    it("with the helps off (the wheelspin limit at 1 or more) it is off too", () => {
      for (const s of script(() => ({ steer: 1, throttle: 0.35 }), 1, 10, withHelps({ wheelspinLimit: 5 }))) expect(rearGrip(s)).toBe(1);
    });
  });

  it("the self-align knob is how strongly they line up: at 0.6 they get there too, just later than at 1", () => {
    const frontAt = (selfAlign: number) => slide(withHelps({ selfAlign }), 30, () => ({}), 0.6).map(frontSlip);
    const firstNear = (xs: number[]) => xs.findIndex((x) => x < 2 * deg);
    const full = frontAt(1), part = frontAt(0.6);
    expect(firstNear(part)).toBeGreaterThan(firstNear(full));
    expect(firstNear(part) / 120).toBeLessThan(0.15);
  });

  it("a weave at speed stays straight, and self-aligning steer is what catches the swing after a Handbrake flick", () => {
    // The weave and flick in "grip at normal speeds" and "the Drift meter" stay straight with it on; with it off the back steps out.
    const weave = (selfAlign: number) => script((t) => ({ steer: t < 0.5 ? 1 : t < 1.2 ? -1 : t < 1.6 ? 1 : 0, throttle: 0.3 }), 4, 25, withHelps({ selfAlign }));
    const flick = (selfAlign: number) => script((t) => (t < 0.4 ? { steer: 1, handbrake: 1, throttle: 1 } : t < 1.1 ? { steer: -1, throttle: 0.3 } : { throttle: 0.3 }), 4, 20, withHelps({ selfAlign, spinGuard: 0 }));
    const worst = (run: ReturnType<typeof script>) => Math.max(...run.map((s) => Math.abs(bodySlip(s)))) / deg;
    expect(worst(weave(0.6))).toBeLessThan(10);
    // The car grips like a road car (decision 0012): the weave never reaches the edge, so it stays straight even without the help.
    expect(worst(weave(0))).toBeLessThan(10);
    expect(Math.abs(bodySlip(flick(0.6).at(-1)!)) / deg).toBeLessThan(1);
    expect(worst(flick(0))).toBeGreaterThan(45);
  });

  it("self-aligning steer only acts at the edge: let go out of a corner the rears hold, the wheel springs back the same", () => {
    const run = (t: typeof tuning) => script((s) => (s < 1 ? { steer: 1, throttle: 0.3 } : { throttle: 0.3 }), 1.5, 15, t);
    const on = run(withHelps({ selfAlign: 1 })), off = run(withHelps({ selfAlign: 0 }));
    // The rear axle's line of travel against where the car points stays within the tyres' peak slip.
    const rearTravel = (s: ReturnType<typeof readSim>) => Math.atan2(s.velocity.left - s.yawRate * tuning.car.wheelbase * tuning.car.frontWeight, s.velocity.forward);
    // Held full over, the fronts turn the car to the very edge of where self-align starts (decision 0012).
    expect(Math.max(...off.map((s) => Math.abs(rearTravel(s)))) / deg).toBeLessThan(tuning.car.steerSlipDeg + 0.5);
    // At most a touch of it, where the swing as the wheel springs back brushes the edge.
    expect(Math.max(...on.map((s, i) => Math.abs(s.steerAngle - off[i]!.steerAngle))) / deg).toBeLessThan(0.5);
  });

  it("in the game, counter-steer from full lock reaches centre and on into the slide at twice the wheels' steering rate", () => {
    // Full left lock, the car sliding right at 40 degrees; then the Player steers right, past centre to 35 degrees of counter-steer.
    let sim = createSim(withHelps({ selfAlign: 0 }), pad, { x: 0, y: 0, yaw: 0, speed: 15, travel: -40 * deg });
    sim = { ...sim, body: { ...sim.body, steer: lock }, previous: { ...sim.body, steer: lock }, driven: { ...sim.driven, steer: 1 } };
    let t = 0;
    while (readSim(sim).steerAngle > -35 * deg && t < 1) {
      sim = stepSim(sim, { ...idle, steer: -1 }, 1 / 120);
      t += 1 / 120;
    }
    const fast = (lock + 35 * deg) / (2 * tuning.car.steerSpeedDeg * deg);
    expect(t).toBeCloseTo(fast, 1);
    expect(t).toBeLessThan(fast * 1.2);
  });

  it("the spin guard does nothing below 45 degrees of body slip", () => {
    const drift = (spinGuard: number) => slide(withHelps({ spinGuard, selfAlign: 0 }), 25, (s) => ({ steer: s < 0.3 ? -1 : 0, throttle: 0.6 }), 2);
    const guarded = drift(1), free = drift(0);
    expect(Math.max(...free.map((s) => Math.abs(bodySlip(s)))) / deg).toBeLessThan(45);
    expect(guarded.map((s) => [s.position, s.yaw, s.driven])).toEqual(free.map((s) => [s.position, s.yaw, s.driven]));
  });

  it("past 45 degrees the spin guard eases the throttle and counter-steers, so the car spins less", () => {
    const overdone = (spinGuard: number) => slide(withHelps({ spinGuard, selfAlign: 0 }), 70, () => ({ steer: 1, throttle: 1 }), 1, 20);
    const guarded = overdone(1), free = overdone(0);
    expect(mean(guarded.slice(0, 60).map((s) => s.driven.throttle))).toBeLessThan(mean(free.slice(0, 60).map((s) => s.driven.throttle)));
    expect(guarded[12]!.driven.steer).toBeLessThan(free[12]!.driven.steer);
    expect(Math.abs(bodySlip(guarded.at(-1)!))).toBeLessThan(Math.abs(bodySlip(free.at(-1)!)));
  });

  it("the wheelspin limit cuts the throttle as the rears spin faster than the road; at 1 it is off", () => {
    // Full throttle in first from 6 m/s spins the rears; with a limit of 0.2 they stay near it, and the car pulls harder.
    const launch = (wheelspinLimit: number) => script(() => ({ throttle: 1 }), 2, 6, withHelps({ wheelspinLimit })).slice(60);
    const rearSpin = (s: ReturnType<typeof readSim>) => (s.wheels.rearLeft.slipRatio + s.wheels.rearRight.slipRatio) / 2;
    const off = launch(1), limited = launch(0.2);
    expect(Math.max(...off.map(rearSpin))).toBeGreaterThan(0.5);
    expect(Math.max(...limited.map(rearSpin))).toBeLessThan(0.3);
    expect(limited.at(-1)!.speed).toBeGreaterThanOrEqual(off.at(-1)!.speed);
    expect(off).toEqual(script(() => ({ throttle: 1 }), 2, 6, withHelps({ wheelspinLimit: 5 })).slice(60));
  });
});

describe("the Clutch kick", () => {
  // How much faster the rear wheels' tread moves than the car, m/s: wheelspin.
  const rearSlip = (s: ReturnType<typeof readSim>) => s.wheels.rearLeft.spin * tuning.car.wheelRadius - s.velocity.forward;
  const KICK = 0.8;
  const at = (s: number) => Math.round(s * 120);
  /** At 26 m/s in third, the Clutch kick held for KICK seconds (or, without `kicked`, a coast), then `after`. */
  const kick = (after: Partial<Controls>, steer = 0, kicked = true, seconds = 2.5) =>
    script((t) => (t < KICK ? { steer, clutchKick: kicked } : { steer, ...after }), seconds, 26);
  const from = (run: ReturnType<typeof kick>, s = 0.6) => run.slice(at(KICK), at(KICK + s));

  it("held, it dips the clutch and holds full throttle, so the revs climb to near redline, never past it, while the car rolls", () => {
    const run = kick({}, 0, true, KICK);
    expect(run[0]!.engine.gear).toBe(3);
    const held = run.slice(at(0.4));
    for (const s of held) expect(s.engine.clutch).toBe(0);
    expect(run.at(-1)!.driven.throttle).toBe(1);
    expect(run.at(-1)!.engine.rpm).toBeGreaterThan(engine.redlineRpm * 0.9);
    expect(Math.max(...run.map((s) => s.engine.rpm))).toBeLessThanOrEqual(engine.redlineRpm * 1.02);
    // Nothing reaches the wheels: they roll with the road, and the gear is held.
    for (const s of held) expect(Math.abs(rearSlip(s))).toBeLessThan(0.5);
    expect(new Set(run.map((s) => s.engine.gear))).toEqual(new Set([3]));
  });

  it("let out onto Throttle, the clutch snaps in within a tenth of a second, far faster than the Driver lets it in", () => {
    const inAt = from(kick({ throttle: 1 })).findIndex((s) => s.engine.clutch >= 0.99);
    expect(inAt).toBeGreaterThan(0);
    expect(inAt).toBeLessThanOrEqual(at(0.1));
    expect(inAt).toBeLessThan(at(1 / tuning.driver.clutchInPerSecond) / 2);
  });

  // Gabriel's recording of 2026-12-03: kicks let go onto the Low band, and the clutch stayed out for
  // twelve seconds, the revs held at the limiter by the Throttle the wait was waiting on.
  it("let out onto the Low or Mid band, the Driver still lets the clutch in at once, gentler the lighter the Throttle", () => {
    const inAt = (throttle: number) => from(kick({ throttle }), 1).findIndex((s) => s.engine.clutch >= 0.99);
    const low = inAt(0.35), mid = inAt(0.65), high = inAt(1);
    expect(low).toBeGreaterThan(0);
    expect(low).toBeLessThan(at(0.2));
    expect(mid).toBeLessThan(low);
    expect(high).toBeLessThan(mid);
    // Never in jumps: each substep it comes in by no more than the snap's rate.
    const run = from(kick({ throttle: 0.35 }), 1);
    for (let i = 1; i < run.length; i++)
      expect(run[i]!.engine.clutch - run[i - 1]!.engine.clutch).toBeLessThanOrEqual(tuning.driver.kickInPerSecond / 120 + 1e-9);
  });

  it("from a standstill, let out onto the Low band, it pulls away in first, the revs off the limiter", () => {
    const run = script((t) => (t < 1 ? { clutchKick: true, manualGears: true } : { throttle: 0.35, manualGears: true }), 3, 0);
    const last = run.at(-1)!;
    expect(last.engine.clutch).toBeGreaterThan(0.99);
    expect(last.speed).toBeGreaterThan(3);
    expect(last.engine.rpm).toBeLessThan(engine.redlineRpm * 0.9);
  });

  it("the snap jolts the rears loose, where the same coast then Throttle without the kick barely spins them", () => {
    expect(Math.max(...from(kick({ throttle: 1 })).map(rearSlip))).toBeGreaterThan(4);
    expect(Math.max(...from(kick({ throttle: 1 }, 0, false)).map(rearSlip))).toBeLessThan(2);
  });

  it("with lock on, the kick swings the back out into a Drift at twice the angle the same turn without it reaches", () => {
    const angle = (run: ReturnType<typeof kick>) => Math.max(...run.slice(at(KICK)).map((s) => Math.abs(s.meter.angle)));
    const kicked = kick({ throttle: 1 }, 1), plain = kick({ throttle: 1 }, 1, false);
    expect(angle(kicked)).toBeGreaterThan(angle(plain) * 2);
    expect(kicked.slice(at(KICK)).some((s) => s.meter.active)).toBe(true);
  });

  it("lifted off without the slide to Throttle, the clutch waits for the revs to fall, then comes back in gently, with no jolt", () => {
    const after = from(kick({}), 1.7);
    expect(after[at(0.1)]!.engine.clutch).toBe(0);
    for (let i = 1; i < after.length; i++)
      expect(after[i]!.engine.clutch - after[i - 1]!.engine.clutch).toBeLessThanOrEqual(tuning.driver.clutchInPerSecond / 120 + 1e-9);
    expect(after.at(-1)!.engine.clutch).toBeGreaterThan(0.99);
    expect(Math.max(...after.map((s) => Math.abs(rearSlip(s))))).toBeLessThan(1);
  });

  it("let go without Throttle and braked to a stop, the clutch stops waiting: Brake held on, the car reverses", () => {
    // Stopped, the road turns the engine slower than idle, so the revs never fall to the road's.
    const run = script((t) => (t < KICK ? { clutchKick: true } : { brake: 1 }), 4, 8);
    const last = run.at(-1)!;
    expect(last.engine.gear).toBe(-1);
    expect(last.engine.clutch).toBeGreaterThan(0.5);
    expect(last.velocity.forward).toBeLessThan(-1);
  });

  it("in the Driver's reverse it does nothing, so sliding onto Throttle never snaps the clutch in at redline", () => {
    // Brake held at a standstill puts it in reverse; then the kick, then Throttle (the brake, in reverse).
    const reverse = (kicked: boolean) =>
      script((t) => (t < 1.5 ? { brake: 1 } : t < 2.5 ? { clutchKick: kicked } : { throttle: 1 }), 3.5, 0);
    const kicked = reverse(true);
    expect(kicked[at(1.5)]!.engine.gear).toBe(-1);
    expect(kicked).toEqual(reverse(false));
  });

  it("from a standstill it revs in first with the car still, and the snap launches it with the rears spinning", () => {
    const run = script((t) => (t < 1 ? { clutchKick: true } : { throttle: 1 }), 2, 0);
    const held = run[at(1) - 1]!;
    expect(Math.hypot(held.position.x, held.position.y)).toBeLessThan(0.05);
    expect(held.engine.rpm).toBeGreaterThan(engine.redlineRpm * 0.9);
    expect(Math.max(...run.slice(at(1)).map(rearSlip))).toBeGreaterThan(3);
  });

  it("held on a lower band, it revs less: the right pad's bands run across the kick too", () => {
    const revs = (throttle: number) => script(() => ({ clutchKick: true, throttle }), 1, 0).at(-1)!.engine.rpm;
    const low = revs(0.35), mid = revs(0.65), high = revs(1);
    expect(low).toBeLessThan(mid);
    expect(mid).toBeLessThan(high);
    // C alone on the keys, with no band, is the full kick.
    expect(revs(0)).toBeCloseTo(high, -1);
  });

  it("its band never brakes in the Driver's reverse, changes gear or holds a Line lock: it only revs", () => {
    // Backing up, then the kick held on Mid: the same as no kick at all, as before the bands ran across it.
    const reverse = (kicked: boolean) =>
      script((t) => (t < 2.5 ? { brake: 1 } : { clutchKick: kicked, throttle: kicked ? 0.65 : 0 }), 3.5, 0);
    expect(reverse(true)).toEqual(reverse(false));
    // Stopped, Brake held and the kick on High: no Line lock (the Brake held alone still backs it up, as before).
    const held = script(() => ({ brake: 1, clutchKick: true, throttle: 1 }), 0.5, 0);
    expect(held.some((s) => s.driven.lineLock)).toBe(false);
  });
});

describe("the Handbrake revs the engine like the Clutch kick (Gabriel, 2026-12-03)", () => {
  it("held with Throttle at a standstill it revs free, by the band, and the car stays put", () => {
    const revs = (throttle: number) => script(() => ({ handbrake: 1, throttle }), 1, 0).at(-1)!;
    const low = revs(0.35), high = revs(1);
    expect(low.engine.rpm).toBeLessThan(high.engine.rpm);
    expect(high.engine.clutch).toBe(0);
    expect(high.speed).toBeLessThan(0.5);
  });

  it("let go onto Throttle, the clutch snaps back in as after a kick, not gently", () => {
    const at = (t: number) => Math.round(t * 120);
    const rearSlip = (s: ReturnType<typeof readSim>) => s.wheels.rearLeft.spin * tuning.car.wheelRadius - s.velocity.forward;
    const run = script((t) => ({ handbrake: t < 1 ? 1 : 0, throttle: 1 }), 1.3, 0);
    expect(run[at(1.05)]!.engine.clutch).toBeGreaterThan(0.99);
    expect(Math.max(...run.slice(at(1)).map(rearSlip))).toBeGreaterThan(3);
  });
});

describe("a road car's grip until the Player breaks it loose (decision 0012)", () => {
  const deg = Math.PI / 180;
  const slipOf = (s: ReturnType<typeof readSim>) => Math.abs(Math.atan2(s.velocity.left, Math.max(0.1, s.velocity.forward))) / deg;
  const worst = (run: ReturnType<typeof script>) => Math.max(...run.map(slipOf));
  const rearSpin = (s: ReturnType<typeof readSim>) => (s.wheels.rearLeft.slipRatio + s.wheels.rearRight.slipRatio) / 2;
  // Manual gears, a tap up into second first, where a driver takes these corners.
  // A dab the other way, well inside feintSeconds.
  const FEINT_HOLD = tuning.driver.helps.feintSeconds * 0.8;
  const at = (s: number) => Math.round(s * 120);
  const second = (at: (t: number) => Partial<Controls>, seconds: number, speed: number) => {
    const run = script((t) => ({ manualGears: true, shiftUp: t < 0.02, ...at(t) }), seconds, speed);
    expect(run.at(-1)!.engine.gear).toBe(2);
    return run;
  };
  // Into a left turn at 12 m/s, Throttle full from the turn on.
  const corner = (more: (t: number) => Partial<Controls> = () => ({})) =>
    second((t) => ({ steer: t > 0.3 ? 1 : 0, throttle: t > 0.3 ? 1 : 0.3, ...more(t) }), 2.5, 12);

  it("a light Throttle (the Low band) from a standstill slips the clutch to hold the revs in the power band, then lets it right out", () => {
    // Before, the revs never climbed to bite on 35%, so the clutch slipped at 6% and the car only crept.
    // Then it let the clutch right out once the road reached idle, and the engine lugged at 900 rpm:
    // 3.3 m/s after 3.5 s (Gabriel's recording, 2026-12-03).
    const pull = script(() => ({ manualGears: true, throttle: 0.35 }), 8, 0);
    const launch = pull.slice(at(0.8), at(1.8));
    expect(Math.min(...launch.map((s) => s.engine.rpm))).toBeGreaterThan(tuning.driver.launchRpm - 500);
    expect(pull[at(3)]!.speed).toBeGreaterThan(8);
    // The road catches up with the revs, and the clutch is right out.
    expect(pull.at(-1)!.engine.clutch).toBeGreaterThan(0.99);
    expect(pull.at(-1)!.engine.rpm).toBeGreaterThan(tuning.driver.launchRpm);
  });

  it("on Low in first the pull eases off smoothly as the revs rise: no cliff once the clutch is out", () => {
    // Gabriel's recording 2026-12-03_21-20-35: "This isn't like a smooth power band. I feel like I should
    // be accelerating quicker." The launch pulled at 0.59 g, then fell to 0.14 g in a tenth of a second
    // when the road reached launchRpm and the Driver handed the throttle back.
    const pull = script(() => ({ manualGears: true, throttle: 0.3 }), 6, 0);
    const g = (t: number) => pull[at(t)]!.accel.forward / 9.81;
    // Up to where lowRevCap begins to ease the throttle shut, which is its own, gentle, end.
    const easing = pull.findIndex((s) => s.engine.rpm > tuning.driver.lowRevCap - 600) / 120;
    expect(easing).toBeGreaterThan(2);
    for (let t = 1; t + 0.25 <= easing; t += 0.25) expect(g(t + 0.25), `${t} s`).toBeGreaterThan(g(t) * 0.7);
    expect(pull[at(3)]!.speed).toBeGreaterThan(9.5);
    // And it still settles under lowRevCap.
    expect(Math.max(...pull.map((s) => s.engine.rpm))).toBeLessThanOrEqual(tuning.driver.lowRevCap);
  });

  it("let go of the Handbrake onto Low, the clutch comes back in over about a fifth of a second, not at once", () => {
    // The same recording: "Check in on the clutch. See if it can release slower." It was in within 0.09 s.
    // Rolling: standing still, the Handbrake holds the revs at launchRpm and let go is a pull-away, the
    // clutch slipped there (Gabriel's recording, 2026-12-08, "it's hard to start sometimes").
    const run = script((t) => ({ manualGears: true, handbrake: t < 0.3 ? 1 : 0, throttle: 0.3 }), 1.3, 12);
    expect(run[at(0.3) - 1]!.speed).toBeGreaterThan(1);
    const inAt = run.slice(at(0.3)).findIndex((s) => s.engine.clutch >= 0.99) / 120;
    expect(inAt).toBeGreaterThan(0.15);
    expect(inAt).toBeLessThan(0.3);
  });

  it("stood on the Handbrake on Low, let go the clutch comes in gradually and the car pulls away", () => {
    const run = script((t) => ({ manualGears: true, handbrake: t < 1 ? 1 : 0, throttle: 0.3 }), 2.5, 0);
    expect(run[at(1.05)]!.engine.clutch).toBeLessThan(0.6);
    expect(run.at(-1)!.speed).toBeGreaterThan(2);
  });

  it("on Low in a tall gear the clutch stays right out and the engine pulls: the launch hold is only for pulling away", () => {
    // The review of 2026-12-03 found the hold on everywhere: in third at 11 m/s the clutch slipped at 16% for good.
    const run = script((t) => ({ manualGears: true, shiftUp: (t > 0.1 && t < 0.12) || (t > 0.6 && t < 0.62), throttle: 0.35 }), 3, 8);
    expect(run.at(-1)!.engine.gear).toBe(3);
    for (const s of run.slice(at(1.6))) expect(s.engine.clutch).toBeGreaterThan(0.99);
  });

  it("held on Low in first, the revs never pass lowRevCap: the car settles at a steady speed instead of screaming", () => {
    // Before, Low in first climbed on to 6,500 rpm (Gabriel, 2026-12-03: "shouldn't rev the engine too high").
    const run = script(() => ({ manualGears: true, throttle: 0.35 }), 10, 0);
    expect(Math.max(...run.map((s) => s.engine.rpm))).toBeLessThanOrEqual(tuning.driver.lowRevCap);
    expect(Math.abs(run.at(-1)!.speed - run[at(6)]!.speed)).toBeLessThan(0.3);
  });

  it("full Throttle from a standstill pulls away without a burnout: the rears spin only a little faster than the road", () => {
    const launch = script(() => ({ manualGears: true, throttle: 1 }), 3, 0);
    expect(Math.max(...launch.slice(120).map(rearSpin))).toBeLessThan(0.2);
    expect(launch.at(-1)!.speed).toBeGreaterThan(12);
  });

  it("full Throttle held through a corner keeps its line", () => {
    expect(worst(corner())).toBeLessThan(10);
  });

  it("a Clutch kick, the Handbrake or a Feint in that corner starts a slide", () => {
    expect(worst(corner((t) => ({ clutchKick: t > 0.6 && t < 0.8 })))).toBeGreaterThan(25);
    expect(worst(corner((t) => ({ handbrake: t > 0.5 && t < 0.8 ? 1 : 0 })))).toBeGreaterThan(25);
    const feint = second((t) => ({ steer: t < FEINT_HOLD ? -1 : 1, throttle: t > 0.3 && t < 0.6 ? 0 : 1 }), 2.5, 14);
    expect(worst(feint)).toBeGreaterThan(25);
  });

  it("a correction out of a held bend is no Feint: full Throttle keeps its line", () => {
    const corrected = second((t) => ({ steer: t < 1.5 ? 1 : -1, throttle: 1 }), 2.5, 12);
    expect(worst(corrected)).toBeLessThan(10);
  });

  it("rolling backwards or at a crawl, body slip never lifts the wheelspin limit", () => {
    const backing = script((t) => (t < 1.5 ? { brake: 1 } : { brake: 1, steer: 1 }), 3, 0);
    expect(backing.at(-1)!.velocity.forward).toBeLessThan(-0.5);
    expect(backing.at(-1)!.driven.loose).toBe(0);
  });

  it("a donut keeps going: once loose, the rears stay lit while Throttle is held, however far round the car swings", () => {
    // Gabriel's recording of 2026-12-02: a Clutch kick launch in first, then full Throttle and full lock.
    // Past 90 degrees the car no longer rolls forward, and the wheelspin limit used to cut the
    // Throttle, the revs fell, the clutch let go and the car bogged as if it stalled.
    const donut = (lift: number) => script((t) => (t < 0.8 ? { clutchKick: true } : { throttle: t < lift ? 1 : 0, steer: -1 }), 8, 0);
    const held = donut(Infinity);
    const after = held.slice(2 * 120);
    // It swings past sideways: sliding backwards against where it points.
    expect(Math.max(...held.map((s) => Math.abs(Math.atan2(s.velocity.left, s.velocity.forward))))).toBeGreaterThan(100 * deg);
    expect(Math.min(...after.map((s) => s.driven.throttle))).toBeGreaterThan(0.5);
    expect(Math.min(...after.map(rearSpin))).toBeGreaterThan(0.5);
    expect(Math.min(...after.map((s) => s.engine.rpm))).toBeGreaterThan(4000);
    // Against the same donut with Throttle let go at 4 s: the rears grip again, so the limit is not stuck off.
    const lifted = donut(4);
    expect(Math.max(...lifted.slice(6 * 120).map(rearSpin))).toBeLessThan(0.3);
  });

  it("full lock and full Throttle from a standstill pull round without bogging the engine", () => {
    // The locked diff turns the inner rear faster than its road; that once read as wheelspin, so the
    // Throttle was held back and the car crawled round at 6 km/h and 1,250 rpm, the clutch slipping.
    const turn = script(() => ({ throttle: 1, steer: -1 }), 3, 0);
    expect(turn[Math.round(1.5 * 120)]!.speed).toBeGreaterThan(2.5);
    expect(Math.max(...turn.slice(2 * 120).map((s) => s.engine.rpm))).toBeGreaterThan(5000);
    // Against straight ahead: the same pull-away, still without a burnout.
    const straight = script(() => ({ throttle: 1 }), 3, 0);
    expect(Math.max(...straight.slice(120).map(rearSpin))).toBeLessThan(0.2);
  });

  it("at town speeds held full over turns as tight as the tyres allow", () => {
    const s = second(() => ({ steer: 1, throttle: 0.25 }), 2.5, 14).at(-1)!;
    // About 0.9 g of cornering: a radius well under the 34 m the old steering gave.
    expect(s.speed / s.yawRate).toBeLessThan(25);
  });
});

describe("a road that rises (DSM-39)", () => {
  /** A straight 12 m road along x with one hump: 3 m high at x = 40, back on the ground by x = 20 and x = 60. */
  const rise = (x: number) => (x <= 20 || x >= 60 ? 0 : 3 * Math.sin((Math.PI * (x - 20)) / 40) ** 2);
  const xs = Array.from({ length: 141 }, (_, i) => -40 + i);
  const hill: Place = {
    paths: [{ name: "hill", points: xs.map((x) => [x, 0] as const), heights: xs.map(rise), closed: false, width: 12, curb: 0, grass: 0 }],
    grassGrip: 0.55,
    cones: [],
    spawn: { x: 0, y: 0, yaw: 0 },
  };
  const over = (seconds: number, start = 0) => {
    let sim = createSim(tuning, hill, { x: start, y: 0, yaw: 0, speed: 15 });
    const shots = [readSim(sim)];
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) shots.push(readSim((sim = stepSim(sim, { ...idle, throttle: 0.4 }, 1 / 60))));
    return shots;
  };

  it("the car rides the road's height over a hump, to within a few centimetres, and is drawn there", () => {
    const shots = over(5);
    expect(shots.at(-1)!.position.x).toBeGreaterThan(60);
    for (const s of shots) {
      expect(Math.abs(s.height - rise(s.position.x))).toBeLessThan(0.03);
      expect(Math.abs(s.drawn.z - rise(s.drawn.x))).toBeLessThan(0.05);
    }
    expect(Math.max(...shots.map((s) => s.height))).toBeGreaterThan(2.95);
    expect(shots.at(-1)!.height).toBe(0);
  });

  it("each wheel stands on its own ground: climbing, the fronts are higher than the rears", () => {
    const climbing = over(5).find((s) => s.position.x > 30)!;
    expect(climbing.wheels.frontLeft.z - climbing.wheels.rearLeft.z).toBeGreaterThan(0.2);
    expect(climbing.wheels.frontLeft.z).toBeCloseTo(climbing.wheels.frontRight.z, 5);
  });

  it("a car put down on the hump starts at its height", () => {
    expect(readSim(createSim(tuning, hill, { x: 40, y: 0, yaw: 0 })).height).toBeCloseTo(3, 2);
  });

  it("a slope pulls on the car: it is slower over the top of the hump than on the flat, and has its speed back at the bottom", () => {
    // Gabriel, 2026-12-03: "maybe I should add some physics to the slope". Until then the car crossed
    // the hump exactly as it crossed flat road (decision 0019).
    const [hump, flat] = [over(4), over(4, -40)];
    const top = hump.findIndex((s) => s.position.x >= 40);
    // 3 m up from 15 m/s costs about 2 m/s.
    expect(hump[top]!.speed).toBeLessThan(flat[top]!.speed - 1.2);
    expect(hump[top]!.speed).toBeGreaterThan(flat[top]!.speed - 3);
    const down = hump.findIndex((s) => s.position.x >= 62);
    expect(Math.abs(hump[down]!.speed - flat[down]!.speed)).toBeLessThan(0.8);
  });

  it("a car left on a slope with no pedals stays where it is", () => {
    let sim = createSim(tuning, hill, { x: 30, y: 0, yaw: 0 });
    for (let i = 0; i < 180; i++) sim = stepSim(sim, idle, 1 / 60);
    expect(readSim(sim).speed).toBe(0);
    expect(readSim(sim).position.x).toBeCloseTo(30, 6);
  });

  it("rolling slowly up a slope with no pedals it stops sooner than on the flat, and rolling down it keeps going longer", () => {
    const roll = (x: number, yaw: number) => {
      let sim = createSim(tuning, hill, { x, y: 0, yaw, speed: 4 });
      let t = 0;
      while (readSim(sim).speed > 0 && t < 30) (sim = stepSim(sim, idle, 1 / 60)), (t += 1 / 60);
      return Math.abs(readSim(sim).position.x - x);
    };
    const flat = roll(-30, 0);
    expect(roll(22, 0)).toBeLessThan(flat * 0.8);
    expect(roll(38, Math.PI)).toBeGreaterThan(flat * 1.2);
  });

  it("on flat ground the car's height is 0", () => {
    expect(drive({ throttle: 1 }, 2).height).toBe(0);
  });
});

describe("a road over a road (DSM-40)", () => {
  /** A 12 m tarmac road along y that climbs to 6 m between y = ±20, back on the ground by y = ±65. */
  const deck = (y: number) => {
    const u = Math.min(1, Math.max(0, (65 - Math.abs(y)) / 45));
    return 6 * u * u * (3 - 2 * u);
  };
  const ys = Array.from({ length: 181 }, (_, i) => -90 + i);
  const xs = Array.from({ length: 161 }, (_, i) => -80 + i);
  const crossing: Place = {
    paths: [
      // An 8 m concrete lane along x, on the ground, passing under it.
      { name: "lane", points: xs.map((x) => [x, 0] as const), closed: false, width: 8, curb: 0, grass: 0, surface: "concrete" },
      { name: "flyover", points: ys.map((y) => [0, y] as const), heights: ys.map(deck), closed: false, width: 12, curb: 0, grass: 0 },
    ],
    grassGrip: 0.55,
    cones: [],
    spawn: { x: 0, y: 0, yaw: 0 },
  };
  const film = (spawn: { x: number; y: number; yaw: number; z?: number }, seconds: number) => {
    let sim = createSim(tuning, crossing, { ...spawn, speed: 20 });
    const shots = [readSim(sim)];
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) shots.push(readSim((sim = stepSim(sim, { ...idle, throttle: 0.5 }, 1 / 60))));
    return shots;
  };
  const steady = (shots: ReturnType<typeof film>) => shots.every((s, i) => i === 0 || Math.abs(s.height - shots[i - 1]!.height) < 0.15);

  it("driven up and over, the car stays on the flyover across the lane beneath it, on tarmac", () => {
    const shots = film({ x: 0, y: -85, yaw: Math.PI / 2 }, 7);
    expect(shots.at(-1)!.position.y).toBeGreaterThan(40);
    for (const s of shots) expect(Math.abs(s.height - deck(s.position.y))).toBeLessThan(0.05);
    const across = shots.filter((s) => Math.abs(s.position.y) < 4);
    expect(across.length).toBeGreaterThan(5);
    for (const s of across) {
      expect(s.height).toBeCloseTo(6, 1);
      for (const w of WHEELS) expect(s.wheels[w].surface).toBe("tarmac");
    }
    expect(steady(shots)).toBe(true);
  });

  it("driven along the lane, the car passes under the flyover on the ground, on concrete, through its banks", () => {
    const shots = film({ x: -70, y: 0, yaw: 0 }, 6);
    expect(shots.at(-1)!.position.x).toBeGreaterThan(40);
    for (const s of shots) {
      expect(s.height).toBe(0);
      for (const w of WHEELS) {
        expect(s.wheels[w].z).toBe(0);
        expect(s.wheels[w].surface).toBe("concrete");
      }
    }
  });

  it("a car is put down at the height its spawn says: on the flyover, or on the lane under it", () => {
    expect(readSim(createSim(tuning, crossing, { x: 0, y: 0, yaw: 0, z: 6 })).height).toBeCloseTo(6, 2);
    expect(readSim(createSim(tuning, crossing, { x: 0, y: 0, yaw: 0 })).height).toBe(0);
    expect(readSim(createSim(tuning, crossing, { x: 0, y: 0, yaw: 0, z: 6 })).wheels.frontLeft.surface).toBe("tarmac");
    expect(readSim(createSim(tuning, crossing, { x: 0, y: 0, yaw: 0 })).wheels.frontLeft.surface).toBe("concrete");
  });

  describe("barriers at their own height (DSM-42)", () => {
    it("driven off line up on the flyover, the car hits the barrier at its edge and is held on the road", () => {
      const shots = film({ x: 0, y: -15, yaw: Math.PI / 2 - 0.5, z: 6 }, 2.5);
      expect(Math.max(...shots.map((s) => s.wall.impact))).toBeGreaterThan(1);
      expect(shots.some((s) => s.wall.touching)).toBe(true);
      // Its middle never reaches the edge, 6 m out, and it stays up on the road.
      for (const s of shots) {
        expect(s.position.x).toBeLessThan(6);
        expect(Math.abs(s.height - deck(s.position.y))).toBeLessThan(0.05);
      }
      expect(shots.at(-1)!.position.y).toBeGreaterThan(0);
    });

    it("driven off line on the flyover's climb, the car is held on the road by the barrier there too", () => {
      const shots = film({ x: 0, y: -58, yaw: Math.PI / 2 - 0.5, z: deck(-58) }, 2.5);
      expect(Math.max(...shots.map((s) => s.wall.impact))).toBeGreaterThan(1);
      for (const s of shots) {
        expect(Math.abs(s.position.x)).toBeLessThan(6);
        expect(Math.abs(s.height - deck(s.position.y))).toBeLessThan(0.05);
      }
      expect(shots.at(-1)!.position.y).toBeGreaterThan(-40);
    });

    it("driven straight under, the car on the lane touches nothing", () => {
      const shots = film({ x: -70, y: 0, yaw: 0 }, 6);
      for (const s of shots) expect(s.wall.touching).toBe(false);
      for (const s of shots) expect(s.wall.impact).toBe(0);
    });

    it("driven off line under the flyover, the car on the lane is held by the walls along its own road", () => {
      const shots = film({ x: -30, y: 0, yaw: 0.2 }, 4);
      expect(Math.max(...shots.map((s) => s.wall.impact))).toBeGreaterThan(1);
      for (const s of shots) {
        expect(s.height).toBe(0);
        // Through the bank and under the road its middle never reaches the lane's edge, 4 m out.
        if (Math.abs(s.position.x) < 15) expect(Math.abs(s.position.y)).toBeLessThan(4);
      }
      expect(shots.at(-1)!.position.x).toBeGreaterThan(15);
    });
  });
});
