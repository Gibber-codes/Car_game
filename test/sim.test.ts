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

    let sim = createSim(tuning, driftPad, { x: 0, y: 0, yaw: 0, speed: 15 });
    for (let i = 0; i < 4 * 60; i++) sim = stepSim(sim, { ...idle, brake: 1 }, 1 / 60);
    expect(readSim(sim).speed).toBe(0);
  });

  it("the car rolls to a stop on its own with no pedals", () => {
    expect(drive({}, 120).speed).toBe(0);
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
    // The fronts keep rolling: only the rears are braked.
    expect(pulled.wheels.frontLeft.spin).toBeGreaterThan(20);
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
