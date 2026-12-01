import { describe, expect, it } from "vitest";
import { createSim, readSim, stepSim, type Controls } from "../src/sim";
import { drivingPad } from "../src/place";
import tuning from "../src/tuning.json";

const idle: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };

/** Runs the simulation for `seconds` of frames of length `dt`, with the same controls throughout. */
const drive = (controls: Partial<Controls>, seconds: number, dt = 1 / 60, speed = 15) => {
  let sim = createSim(tuning, drivingPad, { x: 0, y: 0, yaw: 0, speed });
  for (let t = 0; t < seconds - 1e-9; t += dt) sim = stepSim(sim, { ...idle, ...controls }, dt);
  return readSim(sim);
};

describe("pedals", () => {
  it("holding the throttle from rest pulls the car away, and the brake brings it back to rest", () => {
    const pulled = drive({ throttle: 1 }, 2, 1 / 60, 0);
    expect(pulled.speed).toBeGreaterThan(5);
    expect(pulled.position.x).toBeGreaterThan(5);

    let sim = createSim(tuning, drivingPad, { x: 0, y: 0, yaw: 0, speed: 15 });
    for (let i = 0; i < 4 * 60; i++) sim = stepSim(sim, { ...idle, brake: 1 }, 1 / 60);
    expect(readSim(sim).speed).toBe(0);
  });

  it("the car rolls to a stop on its own with no pedals", () => {
    expect(drive({}, 120).speed).toBe(0);
  });
});

describe("frame rate", () => {
  it("between substeps the car is drawn part way along, so a fast screen moves smoothly", () => {
    let sim = createSim(tuning, drivingPad, { x: 0, y: 0, yaw: 0, speed: 15 });
    for (let i = 0; i < 3; i++) sim = stepSim(sim, idle, 1 / 240);
    const snap = readSim(sim);
    expect(snap.position.x).toBeGreaterThan(0);
    expect(snap.drawn.x).toBeGreaterThan(0);
    expect(snap.drawn.x).toBeLessThan(snap.position.x);
  });

  it("a slow phone and a fast one drive the same: frames of 1/30, 1/60 and 1/240 s end in the same place", () => {
    // The steering changes at 1.5 s, which every one of these frame lengths lands on exactly.
    const run = (dt: number) => {
      let sim = createSim(tuning, drivingPad, { x: 0, y: 0, yaw: 0 });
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
});
