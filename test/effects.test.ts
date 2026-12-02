import { Mesh } from "three";
import { describe, expect, it } from "vitest";
import { createMarks, createSmoke, MARK_STEP, MARK_WIDTH, SMOKE_LIFE, tyreSlide } from "../src/parts/car/effects";
import { createSim, readSim, stepSim, type Controls } from "../src/parts/car/sim";
import type { Place } from "../src/parts/map/place";
import tuning from "../src/tuning.json";
import { createScene } from "../src/view/scene";

/** An open pad of tarmac (|x| ≤ 100, |y| ≤ 60), grass beyond, as the physics tests have. */
const pad: Place = {
  paths: Array.from({ length: 120 }, (_, k) => ({ name: `pad strip ${k}`, points: [[-99.5, -59.5 + k], [99.5, -59.5 + k]], closed: false, width: 1, curb: 0, grass: 0 })),
  grassGrip: 0.55,
  cones: [],
  spawn: { x: 0, y: 0, yaw: 0 },
};

const idle: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };
const R = tuning.car.wheelRadius;

/** Drives from `speed` with the same controls for `seconds`, and gives the sim back to carry on. */
const drive = (controls: Partial<Controls>, seconds: number, from = createSim(tuning, pad, { x: -80, y: 0, yaw: 0, speed: 20 })) => {
  let sim = from;
  for (let t = 0; t < seconds - 1e-9; t += 1 / 60) sim = stepSim(sim, { ...idle, ...controls }, 1 / 60);
  return sim;
};

const tyre = (over: Partial<Parameters<typeof tyreSlide>[0]> = {}) => ({ slipRatio: 0, slipAngle: 0, spin: 20 / R, surface: "tarmac" as const, ...over });

describe("when a tyre slides", () => {
  it("a tyre gripping, even cornering near its limit, is not sliding", () => {
    expect(tyreSlide(tyre(), 20, R)).toBe(0);
    expect(tyreSlide(tyre({ slipAngle: 0.14 }), 20, R)).toBe(0);
    expect(tyreSlide(tyre({ slipRatio: -0.12 }), 20, R)).toBe(0);
  });

  it("past the limit it slides, more the further past, sideways or spinning or locked, up to 1", () => {
    const some = tyreSlide(tyre({ slipAngle: 0.3 }), 20, R);
    expect(some).toBeGreaterThan(0);
    expect(some).toBeLessThan(1);
    expect(tyreSlide(tyre({ slipAngle: -0.45 }), 20, R)).toBeGreaterThan(some);
    expect(tyreSlide(tyre({ slipAngle: 0.9 }), 20, R)).toBe(1);
    expect(tyreSlide(tyre({ slipRatio: 2 }), 20, R)).toBe(1);
    // A locked wheel at speed.
    expect(tyreSlide(tyre({ slipRatio: -1, spin: 0 }), 20, R)).toBe(1);
  });

  it("a Burnout counts though the car stands still, and a parked car never does", () => {
    expect(tyreSlide(tyre({ slipRatio: 15, spin: 50 }), 0, R)).toBe(1);
    expect(tyreSlide(tyre({ slipAngle: 0.6, spin: 0 }), 0.2, R)).toBe(0);
  });

  it("on grass nothing counts", () => {
    expect(tyreSlide(tyre({ slipAngle: 0.9, surface: "grass" }), 20, R)).toBe(0);
  });

  it("the real car: none driving straight, the rears flat out under the Handbrake in a turn", () => {
    const slides = (sim: ReturnType<typeof drive>) => {
      const snap = readSim(sim);
      return Object.fromEntries(Object.entries(snap.wheels).map(([name, w]) => [name, tyreSlide(w, snap.speed, R)]));
    };
    const straight = drive({ throttle: 0.4 }, 1);
    expect(Math.max(...Object.values(slides(straight)))).toBe(0);
    let most = 0;
    let sim = straight;
    for (let i = 0; i < 60; i++) {
      sim = drive({ steer: 1, handbrake: 1 }, 1 / 60, sim);
      most = Math.max(most, slides(sim).rearLeft!, slides(sim).rearRight!);
    }
    expect(most).toBe(1);
  });
});

describe("tyre marks", () => {
  it("nothing is laid until a sliding tyre has moved a step, then one piece as wide as the tyre across its travel", () => {
    const marks = createMarks(8);
    expect(marks.lay(0, 0, 0, 0)).toBe(-1);
    expect(marks.lay(0, 0, 0, 1)).toBe(-1);
    expect(marks.lay(0, MARK_STEP / 2, 0, 1)).toBe(-1);
    expect(marks.count()).toBe(0);
    expect(marks.lay(0, 1, 0, 0.5)).toBe(0);
    expect(marks.count()).toBe(1);
    // Its four corners: the start's left and right, the end's left and right (x, y each).
    expect([...marks.corners.slice(0, 8)]).toEqual([0, MARK_WIDTH / 2, 0, -MARK_WIDTH / 2, 1, MARK_WIDTH / 2, 1, -MARK_WIDTH / 2].map((v) => expect.closeTo(v, 5)));
    // How dark each end is: how hard the tyre slid there.
    expect([...marks.strength.slice(0, 2)]).toEqual([1, 0.5]);
  });

  it("pieces laid one after another join edge to edge, round a bend too", () => {
    const marks = createMarks(8);
    marks.lay(0, 0, 0, 1);
    marks.lay(0, 1, 0, 1);
    marks.lay(0, 2, 1, 1);
    expect(marks.count()).toBe(2);
    expect([...marks.corners.slice(8, 12)]).toEqual([...marks.corners.slice(4, 8)]);
  });

  it("each tyre lays its own mark", () => {
    const marks = createMarks(8);
    marks.lay(0, 0, 0, 1);
    marks.lay(1, 0, 1.5, 1);
    expect(marks.lay(0, 1, 0, 1)).toBe(0);
    expect(marks.lay(1, 1, 1.5, 1)).toBe(1);
    expect(marks.corners[9]).toBeCloseTo(1.5 + MARK_WIDTH / 2);
  });

  it("a tyre that grips again ends its mark: the next one starts afresh", () => {
    const marks = createMarks(8);
    marks.lay(0, 0, 0, 1);
    marks.lay(0, 1, 0, 1);
    expect(marks.lay(0, 2, 0, 0)).toBe(-1);
    expect(marks.lay(0, 3, 0, 1)).toBe(-1);
    expect(marks.lay(0, 4, 0, 1)).toBe(1);
    // It starts at x = 3, not joined to the first one's end at x = 1.
    expect(marks.corners[8]).toBeCloseTo(3);
  });

  it("no mark is drawn across a jump, as when Reset puts the car back", () => {
    const marks = createMarks(8);
    marks.lay(0, 0, 0, 1);
    marks.lay(0, 1, 0, 1);
    expect(marks.lay(0, 40, 20, 1)).toBe(-1);
    expect(marks.lay(0, 41, 20, 1)).toBe(1);
    expect(marks.corners[8]).toBeCloseTo(40);
  });

  it("never holds more than its cap: past it, each new piece takes the oldest one's place", () => {
    const marks = createMarks(8);
    for (let i = 0; i <= 8; i++) marks.lay(0, i, 0, 1);
    expect(marks.count()).toBe(8);
    expect(marks.lay(0, 9, 0, 1)).toBe(0);
    expect(marks.lay(0, 10, 0, 1)).toBe(1);
    expect(marks.count()).toBe(8);
    expect(marks.corners).toHaveLength(8 * 8);
    // The oldest piece now holds the newest stretch, from x = 8 to 9.
    expect(marks.corners[0]).toBeCloseTo(8);
    expect(marks.corners[4]).toBeCloseTo(9);
  });
});

describe("tyre smoke", () => {
  const run = (smoke: ReturnType<typeof createSmoke>, seconds: number, slide: number, tyres = 1) => {
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
      for (let k = 0; k < tyres; k++) smoke.emit(k, k, 0, 3, 0, slide, 1 / 60);
      smoke.step(1 / 60);
    }
  };

  it("a gripping tyre makes none; a sliding one puffs, more the harder it slides", () => {
    const none = createSmoke();
    run(none, 0.5, 0);
    expect(none.live()).toBe(0);
    const some = createSmoke(), lots = createSmoke();
    run(some, 0.5, 0.3);
    run(lots, 0.5, 1);
    expect(some.live()).toBeGreaterThan(0);
    expect(lots.live()).toBeGreaterThan(some.live());
  });

  it("a puff starts small at the tyre, then rises, grows and thins away to nothing", () => {
    const smoke = createSmoke();
    smoke.emit(0, 5, 2, 0, 0, 1, 0.1);
    expect(smoke.live()).toBeGreaterThan(0);
    const i = [...smoke.alpha].findIndex((a) => a > 0);
    expect(smoke.x[i]).toBeCloseTo(5, 0);
    expect(smoke.y[i]).toBeCloseTo(2, 0);
    const born = { h: smoke.h[i]!, size: smoke.size[i]! };
    for (let t = 0; t < SMOKE_LIFE / 2; t += 1 / 60) smoke.step(1 / 60);
    const mid = { h: smoke.h[i]!, size: smoke.size[i]!, alpha: smoke.alpha[i]! };
    expect(mid.h).toBeGreaterThan(born.h);
    expect(mid.size).toBeGreaterThan(born.size);
    expect(mid.alpha).toBeGreaterThan(0);
    expect(mid.alpha).toBeLessThan(0.6);
    for (let t = 0; t < SMOKE_LIFE / 2 + 0.1; t += 1 / 60) smoke.step(1 / 60);
    expect(smoke.live()).toBe(0);
    expect(smoke.alpha[i]).toBe(0);
  });

  it("when the tyres grip again the smoke clears within a puff's life", () => {
    const smoke = createSmoke();
    run(smoke, 2, 1, 2);
    expect(smoke.live()).toBeGreaterThan(10);
    run(smoke, SMOKE_LIFE + 0.1, 0, 2);
    expect(smoke.live()).toBe(0);
  });

  it("never holds more than its cap, with all four tyres smoking flat out", () => {
    const smoke = createSmoke(24);
    run(smoke, 5, 1, 4);
    expect(smoke.live()).toBeLessThanOrEqual(24);
    expect(smoke.live()).toBeGreaterThan(12);
    expect(smoke.alpha).toHaveLength(24);
  });
});

describe("the effects in the 3D view", () => {
  /** Draws a second of driving, frame by frame, and gives the view back. */
  const film = (controls: Partial<Controls>, seconds = 1) => {
    const view = createScene(pad, 16 / 9, tuning.car);
    let sim = drive({ throttle: 0.4 }, 1);
    view.update(readSim(sim), 0);
    for (let i = 0; i < seconds * 60; i++) {
      sim = stepSim(sim, { ...idle, ...controls }, 1 / 60);
      view.update(readSim(sim), 1 / 60);
    }
    return view;
  };

  it("driving straight leaves no marks and no smoke", () => {
    const view = film({ throttle: 0.4 });
    expect(view.effects.seen()).toEqual({ marks: 0, smoke: 0 });
    expect(view.effects.marks.geometry.drawRange.count).toBe(0);
  });

  it("a Handbrake turn leaves marks on the ground behind the car and smoke in the air, each one mesh", () => {
    const view = film({ steer: 1, handbrake: 1 });
    const seen = view.effects.seen();
    expect(seen.marks).toBeGreaterThan(10);
    expect(seen.smoke).toBeGreaterThan(5);
    const { marks, smoke } = view.effects;
    expect(marks).toBeInstanceOf(Mesh);
    expect(smoke).toBeInstanceOf(Mesh);
    expect(marks.parent).toBe(view.scene);
    // Two triangles for each piece of mark, flat on the ground just above the paint.
    expect(marks.geometry.drawRange.count).toBe(seen.marks * 6);
    const at = marks.geometry.getAttribute("position");
    for (let v = 0; v < seen.marks * 4; v++) {
      expect(at.getY(v)).toBeGreaterThan(0.03);
      expect(at.getY(v)).toBeLessThan(0.06);
    }
    // The first piece was laid where a rear tyre was: behind the car's nose, within the pad.
    expect(Math.abs(at.getX(0))).toBeLessThan(100);
    // The smoke hangs above the ground, near the car.
    const puffs = smoke.geometry.getAttribute("position");
    const car = view.car.position;
    let near = 0;
    for (let v = 0; v < puffs.count; v++) if (Math.hypot(puffs.getX(v) - car.x, puffs.getZ(v) - car.z) < 30 && puffs.getY(v) > 0) near++;
    expect(near).toBeGreaterThan(0);
  });
});
