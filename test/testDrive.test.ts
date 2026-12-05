import { describe, expect, it } from "vitest";
import saved from "../src/tuning.json";
import type { Tuning } from "../src/parts/car/sim";
import { dragStrip, launch, LAUNCH_SECONDS, DT } from "../src/parts/car/testDrive";

const tuning = saved as Tuning;
const copy = (): Tuning => JSON.parse(JSON.stringify(tuning));

describe("the Launch, a Test drive", () => {
  const run = launch(tuning);

  it("drives from a standstill down the drag strip for its whole length of time, a frame each 60th of a second", () => {
    expect(run.frames).toHaveLength(Math.round(LAUNCH_SECONDS / DT));
    expect(run.frames[0]!.snap.speed).toBeLessThan(1);
    expect(run.measures.metres).toBeGreaterThan(100);
    // Straight down it: no steering, so it never leaves the strip.
    for (const f of run.frames) expect(Math.abs(f.snap.position.y - dragStrip.spawn.y)).toBeLessThan(1);
  });

  it("is the same every time, so a change to the car is all that changes it", () => {
    expect(launch(tuning).measures).toEqual(run.measures);
  });

  it("shifts up one gear at a time, near the redline", () => {
    const redline = tuning.engines[tuning.car.engine]!.redlineRpm;
    expect(run.measures.shifts.length).toBeGreaterThanOrEqual(2);
    run.measures.shifts.forEach((s, i) => {
      expect([s.from, s.to]).toEqual([i + 1, i + 2]);
      expect(s.rpmBefore).toBeGreaterThan(redline - 600);
    });
  });

  it("measures its times to 60 and 100 km/h, the first sooner", () => {
    expect(run.measures.to60).not.toBeNull();
    expect(run.measures.to100).toBeGreaterThan(run.measures.to60!);
  });

  it("follows the car's Tuning: a heavier car is slower to 100", () => {
    const heavy = copy();
    heavy.car.mass *= 1.5;
    expect(launch(heavy).measures.to100!).toBeGreaterThan(run.measures.to100!);
  });
});
