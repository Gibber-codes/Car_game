import { describe, expect, it } from "vitest";
import { onCurb, surfaceAt, type Path, type Place } from "../src/parts/map/place";
import { meterAtRest, stepMeter } from "../src/parts/car/sim/meter";
import tuning from "../src/cars/drift-car.json";

// A straight concrete road along x, 6 m wide with a half-metre curb each side, and a plain one crossing it.
const road = (over: Partial<Path>): Path => ({ name: "road", points: [[-50, 0], [50, 0]], closed: false, width: 6, curb: 0.5, grass: 0, surface: "concrete", ...over });
const place = (paths: Path[]): Place => ({ paths, grassGrip: 0.5, cones: [], spawn: { x: 0, y: 0, yaw: 0 } });

describe("a curb", () => {
  const curbed = place([road({})]);

  it("lies just past the road's edge, each side", () => {
    expect(onCurb(curbed, 0, 3.2)).toBe(true);
    expect(onCurb(curbed, 0, -3.4)).toBe(true);
  });

  it("is not the road itself, nor the ground beyond", () => {
    expect(onCurb(curbed, 0, 0)).toBe(false);
    expect(onCurb(curbed, 0, 2.9)).toBe(false);
    expect(onCurb(curbed, 0, 3.6)).toBe(false);
  });

  it("is road to grip on", () => {
    expect(surfaceAt(curbed, 0, 3.2)).toBe("concrete");
  });

  it("is not there on a road that has none", () => {
    expect(onCurb(place([road({ curb: 0 })]), 0, 3.2)).toBe(false);
  });

  it("under another road's surface is that road", () => {
    const crossed = place([road({}), road({ name: "across", points: [[0, -50], [0, 50]], curb: 0 })]);
    expect(onCurb(crossed, 0, 3.2)).toBe(false);
    expect(onCurb(crossed, 10, 3.2)).toBe(true);
  });

  it("follows a dot's own width", () => {
    const widens = place([road({ widths: [6, 12] })]);
    // Halfway along, the road is 9 m wide: its curb runs from 4.5 m to 5 m out.
    expect(onCurb(widens, 0, 4.7)).toBe(true);
    expect(onCurb(widens, 0, 3.2)).toBe(false);
  });
});

describe("the Drift meter on a curb", () => {
  const m = tuning.meter;
  // Travelling at 20 m/s, 30° off where the car points.
  const f = 20 * Math.cos(Math.PI / 6), l = 20 * Math.sin(Math.PI / 6);

  it("ends the Drift at once and its score is lost", () => {
    let s = meterAtRest;
    for (let i = 0; i < 60; i++) s = stepMeter(s, f, l, m, 1 / 60);
    expect(s.active).toBe(true);
    expect(s.score).toBeGreaterThan(0);
    s = stepMeter(s, f, l, m, 1 / 60, true);
    expect(s.active).toBe(false);
    expect(s.score).toBe(0);
  });

  it("starts none again until the car has driven straight", () => {
    let s = stepMeter(meterAtRest, f, l, m, 1 / 60, true);
    for (let i = 0; i < 30; i++) s = stepMeter(s, f, l, m, 1 / 60);
    expect(s.active).toBe(false);
    for (let i = 0; i < 5; i++) s = stepMeter(s, 20, 0, m, 1 / 60);
    for (let i = 0; i < 5; i++) s = stepMeter(s, f, l, m, 1 / 60);
    expect(s.active).toBe(true);
  });
});
