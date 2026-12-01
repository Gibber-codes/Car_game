import { describe, expect, it } from "vitest";
import { createSim, readSim, stepSim, type Controls } from "../src/sim";
import { driftPad } from "../src/place";
import tuning from "../src/tuning.json";

const idle: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };

/** Runs the simulation for `seconds` of frames of length `dt`, with the same controls throughout. */
const drive = (controls: Partial<Controls>, seconds: number, dt = 1 / 60, speed = 15) => {
  let sim = createSim(tuning, driftPad, { x: 0, y: 0, yaw: 0, speed });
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
    let sim = createSim(tuning, driftPad, { x: 0, y: 0, yaw: 0 });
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
    let sim = createSim(tuning, driftPad, { x: 0, y: 0, yaw: 0, speed: 20 });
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
  let sim = createSim(tuning, driftPad, { x: 0, y: 0, yaw, speed });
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

describe("Burnouts, reverse and Manual gears", () => {
  it("holding Brake and Throttle together at a standstill does a Burnout: the rears spin, the car barely moves", () => {
    const burnout = record({ brake: 1, throttle: 1 }, 2, 0);
    const launch = record({ throttle: 1 }, 2, 0);
    const end = burnout.at(-1)!;
    expect(end.engine.lineLock).toBe(true);
    expect(end.wheels.rearLeft.spin).toBeGreaterThan(30);
    expect(Math.hypot(end.position.x, end.position.y)).toBeLessThan(1);
    expect(launch.at(-1)!.position.x).toBeGreaterThan(3);
  });

  it("holding Brake alone at a standstill puts it in reverse and backs the car up; Throttle goes forward again", () => {
    const back = record({ brake: 1 }, 2.5, 0);
    expect(back.at(-1)!.engine.gear).toBe(-1);
    expect(back.at(-1)!.velocity.forward).toBeLessThan(-0.5);
    // A short tap does not.
    expect(record({ brake: 1 }, 0.3, 0).at(-1)!.engine.gear).toBe(1);

    let sim = createSim(tuning, driftPad, { x: 0, y: 0, yaw: 0 });
    for (let i = 0; i < 1.5 * 120; i++) sim = stepSim(sim, { ...idle, brake: 1 }, 1 / 120);
    for (let i = 0; i < 0.5 * 120; i++) sim = stepSim(sim, idle, 1 / 120);
    for (let i = 0; i < 2 * 120; i++) sim = stepSim(sim, { ...idle, throttle: 1 }, 1 / 120);
    const forward = readSim(sim);
    expect(forward.engine.gear).toBeGreaterThanOrEqual(1);
    expect(forward.velocity.forward).toBeGreaterThan(1);
  });

  it("with Manual gears the Driver never shifts; the Player's shift buttons do", () => {
    let sim = createSim(tuning, driftPad, { x: 0, y: 0, yaw: 0 });
    const manual = { ...idle, manualGears: true, throttle: 1 };
    for (let i = 0; i < 6 * 120; i++) sim = stepSim(sim, manual, 1 / 120);
    expect(readSim(sim).engine.gear).toBe(1);
    for (let i = 0; i < 30; i++) sim = stepSim(sim, { ...manual, shiftUp: true }, 1 / 120);
    expect(readSim(sim).engine.gear).toBe(2);
    sim = stepSim(sim, manual, 1 / 120);
    sim = stepSim(sim, { ...manual, shiftDown: true }, 1 / 120);
    expect(readSim(sim).engine.gear).toBe(1);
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
    for (const w of ["rearLeft", "rearRight"] as const) {
      expect(Math.max(...entry.map((s) => s.wheels[w].fx)), w).toBeLessThan(1);
      expect(chatter(entry, w), w).toBeLessThanOrEqual(2);
    }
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
      let sim = createSim(tuning, driftPad, { x: 0, y, yaw: 0, speed: 15 });
      for (let i = 0; i < 60; i++) sim = stepSim(sim, { ...idle, steer: 1 }, 1 / 60);
      return readSim(sim);
    };
    const onTarmac = run(0);
    const onGrass = run(driftPad.tarmac.halfWidth + 20);
    expect(onTarmac.wheels.frontLeft.surface).toBe("tarmac");
    expect(onGrass.wheels.frontLeft.surface).toBe("grass");
    // Less grip on grass: the same full lock turns the car less sharply.
    expect(onGrass.yaw).toBeLessThan(onTarmac.yaw * 0.85);
  });

  it("each wheel finds its own surface: a car on the edge has its left wheels on grass, its right on tarmac", () => {
    const sim = stepSim(createSim(tuning, driftPad, { x: 0, y: driftPad.tarmac.halfWidth, yaw: 0, speed: 10 }), idle, 1 / 60);
    const w = readSim(sim).wheels;
    expect([w.frontLeft.surface, w.rearLeft.surface]).toEqual(["grass", "grass"]);
    expect([w.frontRight.surface, w.rearRight.surface]).toEqual(["tarmac", "tarmac"]);
  });
});

describe("at rest", () => {
  it("a car standing still with no pedals stays exactly where it is", () => {
    const after = drive({}, 5, 1 / 60, 0);
    expect(after.position).toEqual({ x: 0, y: 0 });
    expect(after.speed).toBe(0);
  });

  it("once a braked, turning car has stopped, it stays exactly where it stopped", () => {
    let sim = createSim(tuning, driftPad, { x: 0, y: 0, yaw: 0, speed: 15 });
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
    expect(pulled.speed).toBeLessThan(coasting.speed - 2.5);
    // The fronts keep rolling freely: only the rears are braked.
    expect(Math.abs(pulled.wheels.frontLeft.slipRatio)).toBeLessThan(0.01);
    expect(Math.abs(pulled.wheels.frontRight.slipRatio)).toBeLessThan(0.01);
  });

  it("pulled in a turn, the handbrake swings the back out: the car rotates faster than without it", () => {
    const pulled = drive({ handbrake: 1, steer: 1 }, 1);
    const turning = drive({ steer: 1 }, 1);
    expect(pulled.yawRate).toBeGreaterThan(turning.yawRate * 1.15);
  });
});

describe("frame rate", () => {
  it("between substeps the car is drawn part way along, so a fast screen moves smoothly", () => {
    let sim = createSim(tuning, driftPad, { x: 0, y: 0, yaw: 0, speed: 15 });
    for (let i = 0; i < 3; i++) sim = stepSim(sim, idle, 1 / 240);
    const snap = readSim(sim);
    expect(snap.position.x).toBeGreaterThan(0);
    expect(snap.drawn.x).toBeGreaterThan(0);
    expect(snap.drawn.x).toBeLessThan(snap.position.x);
  });

  it("a slow phone and a fast one drive the same: frames of 1/30, 1/60 and 1/240 s end in the same place", () => {
    // The steering changes at 1.5 s, which every one of these frame lengths lands on exactly.
    const run = (dt: number) => {
      let sim = createSim(tuning, driftPad, { x: 0, y: 0, yaw: 0 });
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
    let sim = createSim(tuning, driftPad, { x: 0, y: 0, yaw: 0, speed: 15 });
    for (let i = 0; i < 60; i++) sim = stepSim(sim, { ...idle, steer: 1 }, 1 / 60);
    const held = readSim(sim).driven.steer;
    sim = stepSim(sim, idle, 1 / 60);
    const justLetGo = readSim(sim).driven.steer;
    for (let i = 0; i < 60; i++) sim = stepSim(sim, idle, 1 / 60);
    expect(justLetGo).toBeLessThan(held);
    expect(justLetGo).toBeGreaterThan(0);
    expect(readSim(sim).driven.steer).toBe(0);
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
    let sim = createSim(tuning, driftPad, { x: 0, y: 0, yaw: 0 });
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
