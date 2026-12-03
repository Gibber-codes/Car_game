import { describe, expect, it } from "vitest";
import { pedalsOf } from "../src/parts/hud/pedals";

describe("pedalsOf: how far each pedal and the Handbrake lever are down, from what the Driver works", () => {
  it("shows the Gas, the Brake and the Handbrake as they are pressed", () => {
    expect(pedalsOf({ throttle: 0.65, brake: 0.3, handbrake: 1, clutch: 1 })).toEqual({ clutch: 0, brake: 0.3, gas: 0.65, handbrake: 1 });
  });

  it("has the clutch pedal down when the clutch is out, up when it grips", () => {
    expect(pedalsOf({ throttle: 0, brake: 0, handbrake: 0, clutch: 0 }).clutch).toBe(1);
    expect(pedalsOf({ throttle: 0, brake: 0, handbrake: 0, clutch: 0.25 }).clutch).toBe(0.75);
  });

  it("keeps every pedal between up and down", () => {
    expect(pedalsOf({ throttle: 1.2, brake: -0.1, handbrake: 2, clutch: 1.5 })).toEqual({ clutch: 0, brake: 0, gas: 1, handbrake: 1 });
  });
});
