import { describe, expect, it } from "vitest";
import { Mesh, type BufferGeometry } from "three";
import { createSim, readSim, stepSim, type Tuning } from "../src/parts/car/sim";
import { withRoads } from "../src/parts/map/drawn";
import { heightAt, pastBarrier, surfaceAt, type Place } from "../src/parts/map/place";
import { barriers } from "../src/parts/map/raised";
import { parseRoads, type Road } from "../src/parts/map/roads";
import { makeTrack } from "../src/parts/map/track";
import tuningJson from "../src/cars/drift-car.json";

// A tilt on each dot (DSM-48): `{ "t": 10 }` is how far the road leans there, degrees, its left edge up
// (left of the way its dots run; a minus lifts the right). The road's middle keeps the dot's height.
const field: Place = { paths: [], grassGrip: 0.55, cones: [], wall: { x: 0, y: 0, rx: 150, ry: 100 }, ground: "concrete", spawn: { x: 0, y: 0, yaw: 0 } };
const TAN10 = Math.tan((10 * Math.PI) / 180);
/** A road 18 m wide running east along y = 0, 3 m up, leaning 10° with its left (north) edge up. */
const banked: Road = { name: "banked", kind: "asphalt", width: 18, through: [[-60, 0, { z: 3, t: 10 }], [0, 0, { z: 3, t: 10 }], [60, 0, { z: 3, t: 10 }]] };
const place = withRoads(field, parseRoads([banked]));

describe("a tilt on each dot (DSM-48)", () => {
  it("is kept by the roads file, to a tenth of a degree, and a road that says none has none", () => {
    const [road] = parseRoads([{ ...banked, through: [[-60, 0, { z: 3, t: 10.04 }], [60, 0, { t: -4 }]] }]);
    expect(road!.through).toEqual([[-60, 0, { z: 3, t: 10 }], [60, 0, { t: -4 }]]);
    expect(withRoads(field, parseRoads([{ ...banked, through: [[-60, 0, { z: 3 }], [60, 0, { z: 3 }]] }])).paths[0]!.tilts).toBeUndefined();
    expect(parseRoads([{ ...banked, through: [[-60, 0, { t: 0 }], [60, 0]] }])[0]!.through[0]).toEqual([-60, 0]);
  });

  it("is refused past 30 degrees either way, when it is not a number, and on grass", () => {
    const withTilt = (t: unknown, kind = "asphalt") => () => parseRoads([{ name: "bad", kind, through: [[0, 0, { t }], [10, 0], [10, 10]] }]);
    expect(withTilt(31)).toThrow('"bad" has a point that needs a tilt of -30 to 30 degrees');
    expect(withTilt(-31)).toThrow("tilt of -30 to 30 degrees");
    expect(withTilt("steep")).toThrow("tilt of -30 to 30 degrees");
    expect(withTilt(5, "grass")).toThrow('"bad" is grass, which has no tilt');
  });

  it("leans the ground: the middle keeps its height, the left edge is up and the right is down", () => {
    expect(heightAt(place, 0, 0)).toBeCloseTo(3, 2);
    expect(heightAt(place, 0, 8)).toBeCloseTo(3 + 8 * TAN10, 2);
    expect(heightAt(place, 0, -8)).toBeCloseTo(3 - 8 * TAN10, 2);
    // A car that was up there rides the same ground.
    expect(heightAt(place, 0, 8, 4.3)).toBeCloseTo(3 + 8 * TAN10, 2);
    expect(heightAt(place, 0, -8, 1.7)).toBeCloseTo(3 - 8 * TAN10, 2);
  });

  it("eases between dots as a height does: half way from level to 10 degrees it is about 5", () => {
    const rising = withRoads(field, parseRoads([{ ...banked, through: [[-60, 0, { z: 3 }], [0, 0, { z: 3, t: 10 }], [60, 0, { z: 3, t: 10 }]] }]));
    expect(heightAt(rising, -59.5, 8)).toBeCloseTo(3, 1);
    const half = heightAt(rising, -30, 8) - 3;
    expect(half).toBeGreaterThan(8 * Math.tan((3 * Math.PI) / 180));
    expect(half).toBeLessThan(8 * Math.tan((7 * Math.PI) / 180));
    expect(heightAt(rising, 30, 8)).toBeCloseTo(3 + 8 * TAN10, 2);
  });

  it("beside the road the bank falls from each edge's own height", () => {
    const top = 3 + 9 * TAN10, low = 3 - 9 * TAN10;
    expect(heightAt(place, 0, 9 + 1.5)).toBeCloseTo(top - 1, 1);
    expect(heightAt(place, 0, -(9 + 1.5))).toBeCloseTo(low - 1, 1);
    expect(heightAt(place, 0, -(9 + 1.5 * low + 1))).toBe(0);
  });

  it("is road all the way across to a car at the height it has there, though its edge is over a metre off its middle's", () => {
    for (const y of [-8.5, 0, 8.5]) {
      const z = heightAt(place, 0, y);
      expect(surfaceAt(place, 0, y, z)).toBe("tarmac");
      expect(pastBarrier(place, 0, y, z).depth).toBeLessThan(0);
    }
  });

  it("holds a car at each edge, at the edge's height, and pushes it back onto the road", () => {
    for (const side of [1, -1]) {
      const z = 3 + side * 9 * TAN10;
      const hit = pastBarrier(place, 0, side * 9.4, z, [0, side * 7]);
      expect(hit.depth).toBeCloseTo(0.4, 1);
      expect(hit.ny * side).toBeLessThan(-0.9);
    }
  });

  it("has its barriers drawn at each edge's own height", () => {
    const drawn = barriers(place);
    expect(drawn).toHaveLength(2);
    const heights = drawn.map((b) => b.heights[Math.floor(b.heights.length / 2)]!).sort((a, b) => a - b);
    expect(heights[0]).toBeCloseTo(3 - 9 * TAN10, 2);
    expect(heights[1]).toBeCloseTo(3 + 9 * TAN10, 2);
  });

  it("is drawn leaning: the road's surface spans from its low edge's height to its high edge's", () => {
    const ys: number[] = [];
    for (const mesh of makeTrack(place).group.children.filter((c): c is Mesh => c instanceof Mesh)) {
      const pos = (mesh.geometry as BufferGeometry).getAttribute("position");
      // The road itself, in the middle of its length: its two edges, 9 m either side.
      for (let v = 0; v < pos.count; v++) if (Math.abs(pos.getX(v)) < 1 && Math.abs(Math.abs(pos.getZ(v)) - 9) < 0.01) ys.push(pos.getY(v));
    }
    expect(Math.min(...ys)).toBeCloseTo(3 - 9 * TAN10, 1);
    // The barrier on the high edge stands on it.
    expect(ys.some((y) => Math.abs(y - (3 + 9 * TAN10)) < 0.05)).toBe(true);
  });

  it("leans the car: its left wheels ride higher than its right, by the tilt across its track", () => {
    const tuning = tuningJson as Tuning;
    const snap = readSim(createSim(tuning, place, { x: 0, y: 0, yaw: 0, z: 3 }));
    const lean = (snap.wheels.frontLeft.z + snap.wheels.rearLeft.z - snap.wheels.frontRight.z - snap.wheels.rearRight.z) / 2;
    expect(lean).toBeGreaterThan(1.2 * TAN10);
    expect(lean).toBeLessThan(2 * TAN10);
    expect(snap.height).toBeCloseTo(3, 1);
  });

  it("pulls the car down the lean: rolling straight along a banked road it creeps to the low side, and on a level one it does not", () => {
    // The slope's pull (decision 0019). Held by its tyres, the car crabs downhill only slowly.
    const level = withRoads(field, parseRoads([{ ...banked, through: [[-60, 0, { z: 3 }], [0, 0, { z: 3 }], [60, 0, { z: 3 }]] }]));
    const along = (where: Place) => {
      let sim = createSim(tuningJson as Tuning, where, { x: -40, y: 0, yaw: 0, z: 3, speed: 15 });
      for (let i = 0; i < 240; i++) sim = stepSim(sim, { steer: 0, throttle: 0.3, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false }, 1 / 120);
      return readSim(sim);
    };
    expect(along(place).position.y).toBeLessThan(-0.2);
    expect(Math.abs(along(level).position.y)).toBeLessThan(0.01);
  });

  it("helps a turn it leans into and hinders one it leans away from", () => {
    // Left edge up, so the road is banked for a right-hand bend. Held full over at 14 m/s for a second.
    const turn = (steer: number) => {
      let sim = createSim(tuningJson as Tuning, place, { x: -40, y: 0, yaw: 0, z: 3, speed: 14 });
      for (let i = 0; i < 96; i++) sim = stepSim(sim, { steer, throttle: 0.3, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false }, 1 / 120);
      return Math.abs(readSim(sim).yaw);
    };
    expect(turn(-1)).toBeGreaterThan(turn(1) * 1.15);
  });
});
