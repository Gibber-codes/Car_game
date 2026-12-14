import { describe, expect, it } from "vitest";
import tuning from "../src/cars/drift-car.json";
import { tyreForce } from "../src/parts/car/sim/tyre";

const tyre = tuning.car.tyre;
const deg = Math.PI / 180;
const load = 3000;
const r = 0.33;
const speed = 20;

/** A free-rolling tyre at `angle` of slip angle, its force across itself. */
const sideAt = (angle: number, rear = false) =>
  tyreForce(tyre, load, speed * Math.cos(angle * deg), speed * Math.sin(angle * deg), (speed * Math.cos(angle * deg)) / r, r, 1, rear);

describe("the tyre (Drift Lab's curve)", () => {
  it("the side force rises to a peak at the peak slip, then never drops below slide grip however far it slides", () => {
    const peak = Math.abs(sideAt(tyre.peakSlipDeg).fy);
    for (let a = 1; a < 90; a++) expect(Math.abs(sideAt(a).fy), `${a} degrees`).toBeLessThanOrEqual(peak * 1.0001);
    expect(Math.abs(sideAt(1).fy)).toBeLessThan(Math.abs(sideAt(4).fy));
    // Past the peak the whole force holds at slide grip: at 60 and 85 degrees of slip it is the plateau.
    for (const a of [40, 60, 85]) {
      const f = sideAt(a);
      expect(Math.hypot(f.fx, f.fy) / peak, `${a} degrees`).toBeCloseTo(tyre.slideGrip, 3);
    }
  });

  it("the peak is grip times the load", () => {
    const f = sideAt(tyre.peakSlipDeg);
    expect(Math.hypot(f.fx, f.fy)).toBeCloseTo(tyre.grip * load, 0);
  });

  it("the force points against the slide: sliding left pushes right, a spinning wheel pushes forward", () => {
    expect(sideAt(5).fy).toBeLessThan(0);
    expect(sideAt(-5).fy).toBeGreaterThan(0);
    const spinning = tyreForce(tyre, load, 10, 0, 40 / r, r, 1, true);
    expect(spinning.fx).toBeGreaterThan(0);
    expect(Math.abs(spinning.fy)).toBe(0);
  });

  it("a rear tyre grips rearGrip of a front one", () => {
    expect(Math.abs(sideAt(tyre.peakSlipDeg, true).fy) / Math.abs(sideAt(tyre.peakSlipDeg).fy)).toBeCloseTo(tyre.rearGrip, 5);
  });

  it("a locked rear at 3 degrees of slip angle gives under 20% of its peak side force", () => {
    const locked = tyreForce(tyre, load, speed * Math.cos(3 * deg), speed * Math.sin(3 * deg), 0, r, 1, true);
    const peak = Math.abs(sideAt(tyre.peakSlipDeg, true).fy);
    expect(Math.abs(locked.fy) / peak).toBeLessThan(0.2);
  });

  it("the force grows with load in proportion: no load sensitivity", () => {
    const at = (l: number) => tyreForce(tyre, l, speed, speed * 0.05, speed / r, r, 1, false).fy / l;
    expect(at(6000)).toBeCloseTo(at(2000), 6);
  });

  it("on the rise, spinning the wheel faster never pulls it back: the force along it grows with the spin", () => {
    let was = -Infinity;
    for (let w = speed / r; w < (speed * 1.12) / r; w += 0.05) {
      const fx = tyreForce(tyre, load, speed, 0.5, w, r, 1, true).fx;
      expect(fx).toBeGreaterThanOrEqual(was - 1e-9);
      was = fx;
    }
  });

  it("at a standstill a still wheel makes no force, and a slow slide makes a finite one", () => {
    const still = tyreForce(tyre, load, 0, 0, 0, r, 1, false);
    expect(still.fx).toBe(0);
    expect(still.fy).toBe(0);
    const creep = tyreForce(tyre, load, 0, 0.01, 0, r, 1, false);
    expect(Number.isFinite(creep.fy)).toBe(true);
    expect(Math.abs(creep.fy)).toBeLessThan(tyre.grip * load * 0.2);
  });
});
