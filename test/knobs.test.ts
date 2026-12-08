import { describe, expect, it } from "vitest";
import { applyChanges, changesOf, knobsOf, rangeOf, read, withValue } from "../src/drives/knobs";
import type { Tuning } from "../src/parts/car/sim";
import saved from "../src/tuning.json";

const tuning = saved as Tuning;

describe("the Test drives page's knobs and its Save", () => {
  it("has a Gear knob for each of the car's gears, however many", () => {
    const five = withValue(tuning, ["car", "gearbox", "ratios"], 0) as Tuning;
    (five.car.gearbox as { ratios: number[] }).ratios = [3.5, 2.2, 1.5, 1.1, 0.9];
    expect(knobsOf(five).filter((k) => k.name.startsWith("Gear "))).toHaveLength(5);
    expect(knobsOf(tuning).filter((k) => k.name.startsWith("Gear "))).toHaveLength(tuning.car.gearbox.ratios.length);
  });

  it("keeps every saved number inside its knob's limits, and every slider inside them too", () => {
    for (const k of knobsOf(tuning)) {
      const v = read(tuning, k.path);
      expect(v, k.name).toBeGreaterThanOrEqual(k.limits[0]);
      expect(v, k.name).toBeLessThanOrEqual(k.limits[1]);
      const { min, max } = rangeOf(k, v);
      expect(min).toBeGreaterThanOrEqual(k.limits[0]);
      expect(max).toBeLessThanOrEqual(k.limits[1]);
    }
  });

  it("keeps a slider's least below its most when the saved number is past the knob's limits", () => {
    const k = knobsOf(tuning).find((x) => x.path.at(-1) === "clutchNm")!;
    for (const saved of [7000, 10]) {
      const { min, max } = rangeOf(k, saved);
      expect(min).toBeLessThanOrEqual(max);
      expect(min).toBeGreaterThanOrEqual(k.limits[0]);
      expect(max).toBeLessThanOrEqual(k.limits[1]);
    }
  });

  it("lets the Wheelspin limit's slider reach 1, which turns the help off", () => {
    const k = knobsOf(tuning).find((x) => x.path.at(-1) === "wheelspinLimit")!;
    expect(rangeOf(k, read(tuning, k.path)).max).toBe(1);
  });

  it("saves only the knobs changed, into the file as it is now", () => {
    const now = withValue(tuning, ["car", "mass"], 1500);
    const changes = changesOf(tuning, now);
    expect(changes).toEqual([{ path: ["car", "mass"], value: 1500 }]);
    // Since the page was opened, someone changed the clutch in the file: the Save keeps it.
    const file = withValue(tuning, ["driver", "clutchInPerSecond"], 9);
    const out = applyChanges(file, { changes });
    expect(out.car.mass).toBe(1500);
    expect(out.driver.clutchInPerSecond).toBe(9);
  });

  it("refuses a number past its limits, or anything not a knob", () => {
    expect(() => applyChanges(tuning, { changes: [{ path: ["car", "mass"], value: 0 }] })).toThrow(/Weight/);
    expect(() => applyChanges(tuning, { changes: [{ path: ["car", "gearbox", "ratios", 0], value: -3 }] })).toThrow(/Gear 1/);
    expect(() => applyChanges(tuning, { changes: [{ path: ["car", "mass"], value: Number.NaN }] })).toThrow();
    expect(() => applyChanges(tuning, { changes: [{ path: ["car", "brakeNm"], value: 3000 }] })).toThrow(/not a number the page may change/);
    expect(() => applyChanges(tuning, { changes: [] })).toThrow(/no changes/);
    expect(() => applyChanges(tuning, {})).toThrow(/no changes/);
  });
});
