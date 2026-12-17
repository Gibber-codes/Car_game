import { BoxGeometry, FrontSide, Group, Mesh, MeshPhysicalMaterial, Vector3, type BufferGeometry, type Material, type MeshLambertMaterial, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { createSim, footprint, readSim, stepSim, type Controls, type Spawn, type Tuning } from "../src/parts/car/sim";
import { emptyLot, theGarage, theLot, theTrack, withRoads } from "../src/parts/map/drawn";
import { garageAt } from "../src/parts/map/garage";
import { makeGarage } from "../src/parts/map/garageView";
import { SHOP_MODEL, SHOP_SOLIDS } from "../src/parts/map/shop";
import { cutAway, farView, INSIDE_SEEN, seeThrough } from "../src/parts/map/shopView";
import { bumpers, COLUMN_RADIUS, columns, distanceTo, figureEight, heightAt, insideWall, pastBarrier, pastSolid, stretches, surfaceAt, widthAt, withSolids, type Garage, type Place, type Solid } from "../src/parts/map/place";
import { planOf } from "../src/parts/map/plan";
import { makeTrack } from "../src/parts/map/track";
import tuningJson from "../src/tuning.json";

const tuning = tuningJson as Tuning;

// Things that are solid on the map, and the Garage: the building at the side of the Stadium where the cars
// not being driven stand, each in a bay, and the Player gets out of one and into another.

/** Bare ground: no road, no wall, nothing on it. */
const field: Place = { paths: [], grassGrip: 0.55, cones: [], spawn: { x: 0, y: 0, yaw: 0 } };

describe("something solid on the ground", () => {
  // A box 4 m long and 2 m wide about (10, 5), pointing along x: it covers x 8 to 12 and y 4 to 6.
  const box: Solid = { x: 10, y: 5, yaw: 0, length: 4, width: 2 };
  const place: Place = { ...field, solids: [box] };

  it("a point inside it is in by its distance to the nearest face, and the way out is square through that face", () => {
    const cases: [x: number, y: number, depth: number, nx: number, ny: number][] = [
      [11.7, 5, 0.3, 1, 0], // its front
      [8.2, 5.1, 0.2, -1, 0], // its back
      [10, 5.9, 0.1, 0, 1], // its left side
      [10.5, 4.25, 0.25, 0, -1], // its right side
    ];
    for (const [x, y, depth, nx, ny] of cases) {
      const hit = pastBarrier(place, x, y);
      expect(hit.depth, `at ${x}, ${y}`).toBeCloseTo(depth, 6);
      expect(hit.nx).toBeCloseTo(nx, 6);
      expect(hit.ny).toBeCloseTo(ny, 6);
    }
  });

  it("a point a hand inside one face is not sent out through a far one, whatever the middle says: a car astride a thin wall was thrown the wall's length (2026-12-10)", () => {
    // The Garage's right wall, 1.2 m thick: a corner 1 cm inside its outer face, the car's middle just beyond the wall's front end.
    const wall = theGarage.walls.find((w) => w.x > theGarage.width / 2)!;
    const outer = wall.x + Math.min(wall.length, wall.width) / 2, front = wall.y + Math.max(wall.length, wall.width) / 2;
    const { depth, nx, ny } = pastSolid(wall, outer - 0.01, front - 1.57, [outer - 0.001, front + 0.56]);
    expect(depth).toBeCloseTo(0.01, 6);
    expect(nx).toBeCloseTo(1, 6);
    expect(ny).toBeCloseTo(0, 6);
  });

  it("asked with the asker's own middle, a point inside it is sent back out through the face it came in by, the one between the two", () => {
    // A car's corner 0.3 m in through the back, 0.05 m from the left side: the nearest face is the side...
    expect(pastBarrier(place, 8.3, 5.95).ny).toBeCloseTo(1, 6);
    // ...but the car is behind the box (its middle 2 m back from the face), so it came in by the back, and goes back out of it.
    const tail = pastBarrier(place, 8.3, 5.95, 0, [6, 5.2]);
    expect(tail.depth).toBeCloseTo(0.3, 6);
    expect(tail.nx).toBeCloseTo(-1, 6);
    expect(tail.ny).toBeCloseTo(0, 6);
    // The same spot reached by a car out to the left of the box came in by the side.
    const flank = pastBarrier(place, 8.3, 5.95, 0, [8.5, 8]);
    expect(flank.depth).toBeCloseTo(0.05, 6);
    expect(flank.nx).toBeCloseTo(0, 6);
    expect(flank.ny).toBeCloseTo(1, 6);
    // From off the front right corner: the line from its middle crosses the front's line out beyond the box, then the right side, 0.4 m back.
    const corner = pastBarrier(place, 11.8, 4.4, 0, [12.5, 2]);
    expect(corner.depth).toBeCloseTo(0.4, 6);
    expect(corner.ny).toBeCloseTo(-1, 6);
    // A middle that is itself inside the box says nothing of the way in: the nearest face, as with none.
    const within = pastBarrier(place, 8.3, 5.95, 0, [10, 5]);
    expect(within.depth).toBeCloseTo(0.05, 6);
    expect(within.ny).toBeCloseTo(1, 6);
    // Turned a quarter turn (4 m up the page about the origin, 2 m across): in by its nose from above, right by its side.
    const up: Place = { ...field, solids: [{ x: 0, y: 0, yaw: Math.PI / 2, length: 4, width: 2 }] };
    const nose = pastBarrier(up, 0.95, 1.7, 0, [0.4, 4]);
    expect(nose.depth).toBeCloseTo(0.3, 6);
    expect(nose.nx).toBeCloseTo(0, 6);
    expect(nose.ny).toBeCloseTo(1, 6);
  });

  it("a point outside it is clear, by how far off it is", () => {
    expect(pastBarrier(place, 13, 5).depth).toBeCloseTo(-1, 6);
    expect(pastBarrier(place, 10, 8).depth).toBeCloseTo(-2, 6);
    // Off a corner, a metre out each way.
    expect(pastBarrier(place, 13, 7).depth).toBeCloseTo(-Math.SQRT2, 6);
    expect(pastBarrier(place, 7.99, 5).depth).toBeLessThan(0);
    // And a place with nothing solid on it is clear everywhere.
    expect(pastBarrier(field, 10, 5).depth).toBeLessThan(0);
  });

  it("is turned by its heading: its length runs the way it points", () => {
    // Pointing up the page: 4 m along y, 2 m across x.
    const up: Place = { ...field, solids: [{ x: 0, y: 0, yaw: Math.PI / 2, length: 4, width: 2 }] };
    const nose = pastBarrier(up, 0, 1.8);
    expect(nose.depth).toBeCloseTo(0.2, 6);
    expect(nose.nx).toBeCloseTo(0, 6);
    expect(nose.ny).toBeCloseTo(1, 6);
    const side = pastBarrier(up, 0.9, 0);
    expect(side.depth).toBeCloseTo(0.1, 6);
    expect(side.nx).toBeCloseTo(1, 6);
    expect(side.ny).toBeCloseTo(0, 6);
    expect(pastBarrier(up, 1.8, 0).depth).toBeCloseTo(-0.8, 6);

    // At 30 degrees, 6 m long: 2.5 m up its length from its middle is half a metre from its nose.
    const [c, s] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    const turned: Place = { ...field, solids: [{ x: 3, y: -2, yaw: Math.PI / 6, length: 6, width: 2 }] };
    const hit = pastBarrier(turned, 3 + 2.5 * c, -2 + 2.5 * s);
    expect(hit.depth).toBeCloseTo(0.5, 6);
    expect(hit.nx).toBeCloseTo(c, 6);
    expect(hit.ny).toBeCloseTo(s, 6);
  });

  it("stops only what is near the height it stands at: 2 m unless it says, and everything that gives no height", () => {
    for (const z of [undefined, 0, 1.9]) expect(pastBarrier(place, 11.7, 5, z).depth, `at height ${z}`).toBeCloseTo(0.3, 6);
    // A car on a road passing over it is clear.
    expect(pastBarrier(place, 11.7, 5, 2.5).depth).toBeLessThan(0);

    // One standing up on a deck 5 m high, a metre tall.
    const raised: Place = { ...field, solids: [{ ...box, z: 5, high: 1 }] };
    for (const z of [undefined, 5, 5.8, 4.2]) expect(pastBarrier(raised, 11.7, 5, z).depth, `at height ${z}`).toBeCloseTo(0.3, 6);
    for (const z of [0, 3.5, 6.5]) expect(pastBarrier(raised, 11.7, 5, z).depth, `at height ${z}`).toBeLessThan(0);
  });

  it("of two it is in, the deeper is the one it is pushed out of", () => {
    // A second box over the first one's front end: x 11 to 15.
    const two: Place = { ...field, solids: [box, { x: 13, y: 5, yaw: 0, length: 4, width: 2 }] };
    // 0.4 in from the first's front, 0.6 in from the second's back.
    const hit = pastBarrier(two, 11.6, 5);
    expect(hit.depth).toBeCloseTo(0.6, 6);
    expect(hit.nx).toBeCloseTo(-1, 6);
  });

  it("the deepest of it and the tyre wall wins", () => {
    // A round wall 50 m out, and a box against it reaching 1 m past its face: x 47 to 51.
    const walled: Place = { ...field, wall: { x: 0, y: 0, rx: 50, ry: 50 }, solids: [{ x: 49, y: 0, yaw: 0, length: 4, width: 6 }] };
    // 0.4 m past the wall's face, 0.6 m in from the box's far face: the box.
    const inBox = pastBarrier(walled, 50.4, 0, 0);
    expect(inBox.depth).toBeCloseTo(0.6, 6);
    expect(inBox.nx).toBeCloseTo(1, 6);
    // 0.9 m past the wall's face, 0.1 m from the box's: the wall, pushing back in.
    const inWall = pastBarrier(walled, 50.9, 0, 0);
    expect(inWall.depth).toBeCloseTo(0.9, 1);
    expect(inWall.nx).toBeCloseTo(-1, 6);
    // Inside the wall and in the box, 0.3 m from its near face.
    const near = pastBarrier(walled, 47.3, 1, 0);
    expect(near.depth).toBeCloseTo(0.3, 6);
    expect(near.nx).toBeCloseTo(-1, 6);
    // Clear of both.
    expect(pastBarrier(walled, 40, 0, 0).depth).toBeLessThan(0);
  });

  it("stands on a place with raised roads too, beside its bumpers and barriers", () => {
    // On the Stadium's floor, out in the open at the top middle left, well off every road.
    const spot = { x: -30, y: 50 };
    expect(surfaceAt(theTrack, spot.x, spot.y, 0)).toBe("concrete");
    expect(pastBarrier(theTrack, spot.x, spot.y, 0, [spot.x, spot.y]).depth).toBeLessThan(0);
    const parked = withSolids(theTrack, [{ x: spot.x, y: spot.y, yaw: 0, length: 4.4, width: 1.8 }]);
    const hit = pastBarrier(parked, spot.x + 2, spot.y, 0, [spot.x + 4, spot.y]);
    expect(hit.depth).toBeCloseTo(0.2, 6);
    expect(hit.nx).toBeCloseTo(1, 6);
    // And a bumper is still a bumper with a solid about (the first figure 8 has them).
    const [bx, by] = bumpers(figureEight)[0]![5]!;
    const far = withSolids(figureEight, [box]);
    expect(pastBarrier(far, bx, by).depth).toBeGreaterThan(0.7);
  });
});

describe("a place with other solids on it (a parked car has moved)", () => {
  const car: Solid = { x: -30, y: 50, yaw: 0.4, length: 4.4, width: 1.8 };

  it("is the same place with these solids in place of its own, and the first is left as it was", () => {
    const one = withSolids(field, [car]);
    expect(one.solids).toEqual([car]);
    expect(field.solids).toBeUndefined();
    const other: Solid = { ...car, x: 0 };
    const two = withSolids(one, [other]);
    expect(two.solids).toEqual([other]);
    expect(one.solids).toEqual([car]);
    expect(pastBarrier(two, car.x, car.y).depth).toBeLessThan(0);
    expect(pastBarrier(two, 0, 50).depth).toBeGreaterThan(0);
    const { solids: _, ...rest } = two;
    expect(rest).toEqual(field);
    expect(withSolids(theTrack, [car]).paths).toBe(theTrack.paths);
    expect(withSolids(theTrack, [car]).garage).toBe(theTrack.garage);
  });

  it("answers as the place it came from does, everywhere off the solids", () => {
    for (const place of [theTrack, figureEight]) {
      const next = withSolids(withSolids(place, [car]), [{ ...car, x: -32 }]);
      // The same lists, not ones worked out again.
      expect(columns(next)).toBe(columns(place));
      expect(bumpers(next)).toBe(bumpers(place));
      // With none on it, it is the place as it would be written out with none.
      const clear = withSolids(place, []), plain: Place = { ...place, solids: [] };
      // Every spot that answers otherwise, gathered: one check for the lot, not thousands.
      const differ: string[] = [];
      for (let x = -100; x <= 100; x += 4)
        for (let y = -60; y <= 60; y += 4)
          for (const z of [undefined, 0, 3]) {
            const [a, b] = [pastBarrier(clear, x, y, z, [x, y]), pastBarrier(plain, x, y, z, [x, y])];
            const same = surfaceAt(next, x, y, z) === surfaceAt(place, x, y, z) && heightAt(next, x, y, z) === heightAt(place, x, y, z) && a.depth === b.depth && a.nx === b.nx && a.ny === b.ny;
            if (!same) differ.push(`${x}, ${y} at height ${z}`);
          }
      expect(differ).toEqual([]);
    }
  });

  it("costs next to nothing: the roads' grid and the rest are kept, not worked out again", () => {
    // Asked once, so everything the Stadium keeps is already worked out.
    const ask = (place: Place, x: number) => [surfaceAt(place, x, 50, 0), heightAt(place, x, 50, 0), pastBarrier(place, x, 50, 0, [x, 50]).depth, columns(place).length, bumpers(place).length];
    const first = ask(theTrack, -60);
    const from = performance.now();
    let place = theTrack;
    const answers: ReturnType<typeof ask>[] = [];
    for (let i = 0; i < 1000; i++) {
      place = withSolids(place, [{ ...car, x: car.x + i * 0.01 }]);
      answers.push(ask(place, -60));
    }
    const took = performance.now() - from;
    // A thousand places worked out afresh take ten seconds and more; kept, a few milliseconds.
    expect(took).toBeLessThan(250);
    for (const answer of [answers[0], answers[499], answers[999]]) expect(answer).toEqual(first);
  });
});

/** A spot in a Garage: `ahead` metres towards its front from the middle of its floor, `left` metres to its left as it faces out. */
const inGarage = (g: Garage, ahead: number, left: number): [x: number, y: number] => [
  g.x + ahead * Math.cos(g.yaw) - left * Math.sin(g.yaw),
  g.y + ahead * Math.sin(g.yaw) + left * Math.cos(g.yaw),
];
/** The numbers from `from` to `to`, `step` apart. */
const span = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step + 1e-9) + 1 }, (_, i) => from + i * step);

describe("a Garage", () => {
  // Facing along x from the origin: its front is the side x grows towards, and y is its left.
  const g = garageAt(0, 0, 0);

  it("has four bays 3.6 m wide, a floor about 7.5 m deep, and a roof the Chase cam fits under", () => {
    expect(g.bays).toHaveLength(4);
    expect(g.width).toBeCloseTo(14.4, 6);
    expect(g.depth).toBeGreaterThanOrEqual(7);
    expect(g.depth).toBeLessThanOrEqual(8);
    expect(g.high).toBe(4);
    // The Chase cam's height is the scene's number, kept in the Tuning's file beside the sim's.
    expect(g.high).toBeGreaterThan(tuningJson.chase.height + 1);
    expect(garageAt(0, 0, 0, 2).width).toBeCloseTo(7.2, 6);
    expect(garageAt(0, 0, 0, 6).bays).toHaveLength(6);
  });

  it("its bays are side by side across it, numbered from the left as you look in, each car's nose out", () => {
    // Looking in is looking back down x, so the left is where y is least.
    expect(g.bays.map((b) => +b.y.toFixed(6))).toEqual([-5.4, -1.8, 1.8, 5.4]);
    for (const bay of g.bays) {
      expect(bay.x).toBeCloseTo(g.bays[0]!.x, 6);
      expect(bay.yaw).toBe(0);
    }
    // Turned to face up the page from (10, 20), three bays: its left is now where x is less.
    const up = garageAt(10, 20, Math.PI / 2, 3);
    expect(up.bays.map((b) => +b.x.toFixed(6))).toEqual([13.6, 10, 6.4]);
    for (const bay of up.bays) {
      expect(bay.y).toBeCloseTo(20, 6);
      expect(bay.yaw).toBe(Math.PI / 2);
    }
  });

  it("the longest car, 5.2 m with its weight up to half a metre off its middle, stands wholly inside, its tail clear of the back wall", () => {
    for (const garage of [g, garageAt(10, 20, 0.7, 3)]) {
      const place: Place = { ...field, solids: garage.walls };
      const [cos, sin] = [Math.cos(garage.yaw), Math.sin(garage.yaw)];
      for (const bay of garage.bays)
        // Put down by its middle it reaches 2.6 m each way; by its weight, 3.1 m one way. A metre to each side.
        for (const ahead of [-3.1, -2.6, 0, 2.6, 3.1])
          for (const left of [-1, 0, 1]) {
            const [x, y] = [bay.x + ahead * cos - left * sin, bay.y + ahead * sin + left * cos];
            // On the floor, front to back and side to side.
            const [fromMiddle, across] = [(x - garage.x) * cos + (y - garage.y) * sin, (y - garage.y) * cos - (x - garage.x) * sin];
            expect(Math.abs(fromMiddle)).toBeLessThan(garage.depth / 2 - 0.5);
            expect(Math.abs(across)).toBeLessThan(garage.width / 2 - 0.5);
            // And half a metre or more from every wall.
            expect(pastBarrier(place, x, y, 0).depth).toBeLessThan(-0.5);
          }
    }
  });

  it("has a wall across its back and one down each side, each pushing back into the room", () => {
    for (const garage of [g, garageAt(10, 20, 0.7, 3)]) {
      const place: Place = { ...field, solids: garage.walls };
      const [cos, sin] = [Math.cos(garage.yaw), Math.sin(garage.yaw)];
      const [back, side] = [garage.depth / 2, garage.width / 2];
      // 0.3 m into the back wall, all the way across: pushed forwards.
      for (const left of span(-side + 0.5, side - 0.5, 0.7)) {
        const hit = pastBarrier(place, ...inGarage(garage, -back - 0.3, left), 0);
        expect(hit.depth).toBeCloseTo(0.3, 6);
        expect(hit.nx * cos + hit.ny * sin).toBeCloseTo(1, 6);
      }
      // 0.3 m into each side wall, front to back: pushed across, into the room.
      for (const way of [1, -1])
        for (const ahead of span(-back + 0.5, back - 0.5, 0.5)) {
          const hit = pastBarrier(place, ...inGarage(garage, ahead, way * (side + 0.3)), 0);
          expect(hit.depth).toBeCloseTo(0.3, 6);
          expect(hit.ny * cos - hit.nx * sin).toBeCloseTo(-way, 6);
        }
      // In the room's back corners, a corner of a car in either wall is pushed towards the room, never along into the other wall.
      for (const way of [1, -1])
        for (const [behind, beside] of [[0.3, 0.2], [0.2, 0.3], [-0.1, 0.3], [0.3, -0.1]] as const) {
          const hit = pastBarrier(place, ...inGarage(garage, -back - behind, way * (side + beside)), 0);
          expect(hit.depth).toBeCloseTo(Math.max(behind, beside), 6);
          expect(hit.nx * cos + hit.ny * sin).toBeGreaterThan(-1e-9);
          expect((hit.ny * cos - hit.nx * sin) * way).toBeLessThan(1e-9);
        }
    }
  });

  it("its floor is clear from wall to wall, and its front is open", () => {
    for (const garage of [g, garageAt(10, 20, 0.7, 3)]) {
      const place: Place = { ...field, solids: garage.walls };
      const [back, side] = [garage.depth / 2, garage.width / 2];
      for (const left of span(-side + 0.05, side - 0.05, 0.5)) {
        for (const ahead of span(-back + 0.05, back - 0.05, 0.5)) expect(pastBarrier(place, ...inGarage(garage, ahead, left), 0).depth).toBeLessThan(0);
        // Across the front, and on out of it.
        for (const ahead of [back - 0.2, back, back + 0.2, back + 1, back + 6]) expect(pastBarrier(place, ...inGarage(garage, ahead, left), 0).depth).toBeLessThan(0);
      }
    }
  });

  it("its side walls are thick enough that a corner sunk the wall's give into one, and a little more, still comes back the way it went in", () => {
    const place: Place = { ...field, solids: g.walls };
    const [back, side] = [g.depth / 2, g.width / 2];
    const sunk = tuning.wall.give + 0.1;
    for (const way of [1, -1]) {
      // From inside the room, and from outside it: the wall is 1.2 m thick.
      const inner = pastBarrier(place, ...inGarage(g, 0, way * (side + sunk)), 0);
      expect(inner.ny * way).toBeCloseTo(-1, 6);
      const outer = pastBarrier(place, ...inGarage(g, 0, way * (side + 1.2 - sunk)), 0);
      expect(outer.depth).toBeCloseTo(sunk, 6);
      expect(outer.ny * way).toBeCloseTo(1, 6);
      expect(pastBarrier(place, ...inGarage(g, 0, way * (side + 1.25)), 0).depth).toBeLessThan(0);
      // The wall's front end, 1.2 m across: square on, a corner is sent back out the front.
      const end = pastBarrier(place, ...inGarage(g, back - 0.3, way * (side + 0.6)), 0);
      expect(end.depth).toBeCloseTo(0.3, 6);
      expect(end.nx).toBeCloseTo(1, 6);
    }
    // The back wall is thicker still: 1.2 m in, the way out is still forwards.
    const deep = pastBarrier(place, ...inGarage(g, -back - 1.2, 0), 0);
    expect(deep.depth).toBeCloseTo(1.2, 6);
    expect(deep.nx).toBeCloseTo(1, 6);
    // They stop a car on the ground, and whatever gives no height.
    expect(pastBarrier(place, ...inGarage(g, -back - 0.3, 0)).depth).toBeCloseTo(0.3, 6);
    expect(pastBarrier(place, ...inGarage(g, -back - 0.3, 0), 2.6).depth).toBeCloseTo(0.3, 6);
  });
});

describe("the Stadium's Garage, the repair shop (DSM-55)", () => {
  const g = theGarage;
  const [back, side] = [g.depth / 2, g.width / 2];
  /** How far the outside of each side wall's solid is from the floor's middle. */
  const outer = side + 0.85;

  it("is at the bottom middle, facing up into the Stadium, its walls solid on the track the game drives", () => {
    expect(theTrack.garage).toBe(theGarage);
    expect(theTrack.solids).toEqual(theGarage.walls);
    expect(g.x).toBe(0);
    expect(g.yaw).toBe(Math.PI / 2);
    expect(g.model).toBe(SHOP_MODEL);
    // A bay for each of the game's five cars, and a solid for each of the shop's.
    expect(g.bays).toHaveLength(5);
    expect(g.walls).toHaveLength(SHOP_SOLIDS.length);
    // The back wall's inner face, and its front 20 m up from it.
    expect(g.y - back).toBeCloseTo(-61.5, 6);
    expect(g.y + back).toBeCloseTo(-41.5, 6);
    // The lot the Map page draws on has it too; the lot before anything is built on it has not.
    expect(theLot.garage).toBe(theGarage);
    expect(emptyLot.garage).toBeUndefined();
    expect(emptyLot.solids).toBeUndefined();
    expect(withRoads(emptyLot, []).garage).toBeUndefined();
  });

  it("stands four cars on its lifts, numbered from the left as you look in, and the fifth on the apron, every one nose up the Stadium", () => {
    expect(g.bays.map((b) => +b.x.toFixed(6))).toEqual([8.81, 4.44, 0.06, -4.31, -8.75]);
    for (const bay of g.bays) expect(bay.yaw).toBe(Math.PI / 2);
    // The lifts are inside, half way and more towards the doors; the apron's car is outside them, in front of the reception.
    for (const bay of g.bays.slice(0, 4)) {
      expect(bay.y).toBeGreaterThan(g.y);
      expect(bay.y + 2.6).toBeLessThan(g.y + back);
    }
    expect(g.bays[4]!.y - 2.6).toBeGreaterThan(g.y + back + 0.25);
  });

  it("is inside the tyre wall, its back against it: nothing gets behind the Garage", () => {
    // Across the floor and into each side wall's solid.
    for (const left of span(-outer + 0.05, outer - 0.05, 0.5)) {
      for (const ahead of span(-back, back + 12, 0.5)) expect(insideWall(theTrack, ...inGarage(g, ahead, left))).toBe(true);
      // From the back wall's face back past the tyres, every spot is in the one or the other.
      for (const behind of span(0.05, 4, 0.1)) expect(pastBarrier(theTrack, ...inGarage(g, -back - behind, left), 0).depth, `${behind} m behind, ${left} m across`).toBeGreaterThan(0);
    }
  });

  it("its floor and 8 m of apron in front of it are flat concrete, clear of every road and every column, and nothing solid stands on the apron", () => {
    let [toRoad, toColumn] = [Infinity, Infinity];
    for (const left of span(-outer, outer, 0.6))
      for (const ahead of span(-back, back + 8, 0.5)) {
        const [x, y] = inGarage(g, ahead, left);
        for (const z of [undefined, 0]) expect(surfaceAt(theTrack, x, y, z)).toBe("concrete");
        expect(heightAt(theTrack, x, y)).toBe(0);
        expect(heightAt(theTrack, x, y, 0)).toBe(0);
        for (const path of theTrack.paths)
          stretches(path).forEach(([a, b], i) => (toRoad = Math.min(toRoad, distanceTo(x, y, a, b) - widthAt(path, i) / 2 - path.curb)));
        for (const c of columns(theTrack)) toColumn = Math.min(toColumn, Math.hypot(x - c.x, y - c.y) - COLUMN_RADIUS);
      }
    expect(toRoad).toBeGreaterThan(3);
    expect(toColumn).toBeGreaterThan(3);
    for (const left of span(-outer, outer, 0.5))
      for (const ahead of span(back + 1.2, back + 8, 0.5)) expect(pastBarrier(theTrack, ...inGarage(g, ahead, left), 0, [g.x, g.y + 30]).depth).toBeLessThan(0);
  });

  it("through each door a car has the way out: nothing solid between a lift and the apron", () => {
    for (const bay of g.bays.slice(0, 4))
      for (let out = 0; out < 12; out += 0.25)
        for (const across of [-1.2, 0, 1.2]) {
          const at: [number, number] = [bay.x - across * Math.sin(bay.yaw) + out * Math.cos(bay.yaw), bay.y + across * Math.cos(bay.yaw) + out * Math.sin(bay.yaw)];
          expect(pastBarrier(theTrack, ...at, 0, at).depth, `${out} m out of the bay at ${bay.x}, ${across} across`).toBeLessThan(0);
        }
  });
});

describe("driving at the Stadium's Garage", () => {
  const idle: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };
  const g = theGarage;
  const outer = g.width / 2 + 0.85;
  /** A car put down at `from` and driven straight with these controls for `seconds`. */
  const drive = (from: Spawn, controls: Partial<Controls>, seconds: number) => {
    let sim = createSim(tuning, theTrack, from);
    const shots = [readSim(sim)];
    for (let t = 0; t < seconds; t += 1 / 60) {
      sim = stepSim(sim, { ...idle, ...controls }, 1 / 60);
      shots.push(readSim(sim));
    }
    return shots;
  };

  it("a car standing in a bay touches nothing, and stays where it was put", () => {
    for (const bay of g.bays) {
      const shots = drive(bay, {}, 1);
      for (const s of shots) {
        expect(s.wall.touching).toBe(false);
        expect(s.position).toEqual({ x: bay.x, y: bay.y });
        expect(s.height).toBe(0);
      }
    }
  });

  it("a car driven straight out of a bay, Throttle down, touches nothing on its way out across the apron", () => {
    // Off the lifts for 2.5 s; off the apron, already outside, for one, short of the 8.
    g.bays.forEach((bay, i) => {
      const shots = drive(bay, { throttle: 1 }, i < 4 ? 2.5 : 1);
      for (const s of shots) {
        expect(s.wall.touching, `bay ${i + 1}`).toBe(false);
        expect(s.wall.impact).toBe(0);
        expect(Math.abs(s.position.x - bay.x)).toBeLessThan(1);
      }
      // Out through the doors and on.
      expect(shots.at(-1)!.position.y).toBeGreaterThan(g.y + g.depth / 2 + 3);
    });
  });

  it("a car driven at a side wall from outside is stopped by it, and never gets inside", () => {
    const { front } = footprint(tuning.car);
    for (const way of [1, -1]) {
      // The wall's outer face, and a car 12 m out from it, pointing at it. Slowly, then as fast as a car is likely to be going there.
      const face = way * outer;
      for (const [speed, seconds] of [[0, 4], [30, 1.5]] as const) {
        const shots = drive({ x: face + way * 12, y: g.y, yaw: way > 0 ? Math.PI : 0, speed }, { throttle: 1 }, seconds);
        expect(Math.max(...shots.map((s) => s.wall.impact)), `at ${speed} m/s`).toBeGreaterThan(1);
        for (const s of shots) {
          // Its nose goes no deeper into the wall than the wall gives, and a substep's travel: far short of the wall's middle.
          expect((s.position.x - way * front - face) * way, `at ${speed} m/s`).toBeGreaterThan(-0.58);
          expect(Math.abs(s.position.y - g.y)).toBeLessThan(1.5);
        }
        expect(pastBarrier(theTrack, shots.at(-1)!.position.x, shots.at(-1)!.position.y, 0).depth).toBeLessThan(0);
      }
    }
  });

  it("a car reversed at the back wall from its lift is stopped by it", () => {
    const { back } = footprint(tuning.car);
    const bay = g.bays[1]!;
    // Held Brake at a standstill drives backwards: 14 m back to the wall.
    const shots = drive(bay, { brake: 1 }, 12);
    expect(shots.some((s) => s.wall.touching)).toBe(true);
    for (const s of shots) expect(s.position.y + back).toBeGreaterThan(g.y - g.depth / 2 - 0.58);
  });
});

describe("the repair shop's look (DSM-55)", () => {
  it("is a group named garage where the map's Garage is, turned as it faces, holding the model turned so its doors are the front", () => {
    const group = makeGarage(theGarage);
    expect(group.name).toBe("garage");
    // The map's (x, y) is the scene's (x, -z).
    expect(group.position.toArray()).toEqual([theGarage.x, 0, -theGarage.y]);
    expect(group.rotation.y).toBe(theGarage.yaw);
    const model = group.getObjectByName("garage model")!;
    expect(model.rotation.y).toBeCloseTo(Math.PI / 2, 9);
    // The shop's doors face +z once exported: turned so, they face the Garage's own front, its x.
    model.updateMatrix();
    const doors = new Vector3(0, 0, 1).applyMatrix4(model.matrix);
    expect(doors.x).toBeCloseTo(1, 9);
    // Outside a page nothing is loaded: the tests read no file.
    expect(model.children).toHaveLength(0);
  });

  it("hides a wall that stands between the car and the camera, and shows it again once it does not", () => {
    const group = makeGarage(theGarage);
    const wall = new Mesh(new BoxGeometry(10, 4, 0.25));
    wall.name = "Wall_Back";
    wall.position.set(0, 2, 5);
    group.add(wall);
    group.userData.occluders.push(wall);
    group.updateMatrixWorld(true);
    const car = new Vector3().copy(group.position).add(new Vector3(0, 1, 0));
    const behind = new Vector3().copy(wall.getWorldPosition(new Vector3())).multiplyScalar(2).sub(car);
    cutAway(group, car, behind);
    expect(wall.visible).toBe(false);
    cutAway(group, car, car.clone().add(new Vector3(0, 2, 0)));
    expect(wall.visible).toBe(true);
    // A prop full of gaps, a rack the line passes between the bars of, is hidden all the same; the lift beside the car is not.
    const rack = new Mesh(new BoxGeometry(0.1, 2, 0.1));
    rack.position.set(0.5, 1, 7.5);
    const lift = new Mesh(new BoxGeometry(0.4, 4, 0.4));
    lift.position.set(0, 2, -1.4);
    group.add(rack, lift);
    group.userData.occluders.push(rack, lift);
    group.updateMatrixWorld(true);
    const far = new Vector3(0, 1, 10).applyMatrix4(group.matrixWorld);
    cutAway(group, car, far);
    expect(rack.visible).toBe(false);
    expect(lift.visible).toBe(true);
    // From across the Stadium only its far view is drawn, and none of its own parts.
    const farOff = new Group();
    group.add(farOff);
    group.userData.far = farOff;
    const across = car.clone().add(new Vector3(0, 3, INSIDE_SEEN + 5));
    cutAway(group, across, across);
    expect(farOff.visible).toBe(true);
    for (const part of [rack, lift, wall]) expect(part.visible).toBe(false);
    cutAway(group, car, car);
    expect(farOff.visible).toBe(false);
    // On foot the camera is the Player's eyes: nothing is hidden.
    wall.visible = false;
    cutAway(group, car, car);
    expect(wall.visible).toBe(true);
    // A Garage built in code has nothing to hide, and no Garage is no matter.
    expect(() => cutAway(makeGarage(garageAt(0, 0, 0)), car, behind)).not.toThrow();
    expect(() => cutAway(undefined, car, behind)).not.toThrow();
  });
});

describe("the repair shop's far view", () => {
  it("is a mesh for each material, each part where it stood under the model's root", () => {
    const [brick, glass] = [new MeshPhysicalMaterial(), new MeshPhysicalMaterial()];
    const root = new Group();
    root.position.set(100, 0, 0);
    const parts = [[brick, 0], [brick, 4], [glass, 8]].map(([material, x]) => {
      const mesh = new Mesh(new BoxGeometry(1, 1, 1), material as MeshPhysicalMaterial);
      mesh.position.x = x as number;
      root.add(mesh);
      return mesh;
    });
    const far = farView(parts, root);
    expect(far.name).toBe("garage far");
    expect(far.children).toHaveLength(2);
    // The two brick boxes in one, 0 and 4 along: from -0.5 to 4.5 in the root's own frame, not the world's.
    const bricks = far.children.find((c) => (c as Mesh).material === brick) as Mesh;
    bricks.geometry.computeBoundingBox();
    expect(bricks.geometry.boundingBox!.min.x).toBeCloseTo(-0.5, 6);
    expect(bricks.geometry.boundingBox!.max.x).toBeCloseTo(4.5, 6);
  });
});

describe("the repair shop's glass", () => {
  it("is plain see-through glass, not glass that bends the light, which draws the whole scene twice a frame", () => {
    const glass = new MeshPhysicalMaterial({ transmission: 1 });
    seeThrough(glass);
    expect(glass.transmission).toBe(0);
    expect(glass.transparent).toBe(true);
    expect(glass.opacity).toBeGreaterThan(0);
    expect(glass.opacity).toBeLessThan(1);
    // Anything else is left as it was.
    const paint = new MeshPhysicalMaterial({ color: "#d6262b" });
    seeThrough(paint);
    expect(paint.transparent).toBe(false);
    expect(paint.opacity).toBe(1);
  });
});

describe("a Garage's look, built in code", () => {
  // The plain box Garage the Stadium had before the repair shop: a Garage with no model of its own is drawn so.
  const g = garageAt(0, -57.75, Math.PI / 2, 5);
  const named = (group: Object3D, name: string) => {
    const mesh = group.children.find((c) => c.name === name);
    if (!mesh) throw new Error(`the Garage has no "${name}"`);
    return mesh as Mesh<BufferGeometry, Material>;
  };
  /** A mesh's triangles on the map: each corner as (x, y, z), the scene's (x, z, -y) undone. */
  const triangles = (mesh: Mesh<BufferGeometry, Material>) => {
    mesh.updateWorldMatrix(true, false);
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const pos = geometry.getAttribute("position");
    const corners = Array.from({ length: pos.count }, (_, i) => {
      const v = new Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      return new Vector3(v.x, -v.z, v.y);
    });
    return Array.from({ length: pos.count / 3 }, (_, i) => [corners[i * 3]!, corners[i * 3 + 1]!, corners[i * 3 + 2]!] as const);
  };
  const corners = (mesh: Mesh<BufferGeometry, Material>) => triangles(mesh).flat();
  const [back, front, side] = [g.y - g.depth / 2, g.y + g.depth / 2, g.width / 2];

  it("is a group named garage, of a few meshes", () => {
    const group = makeGarage(g);
    expect(group.name).toBe("garage");
    expect(group.children.length).toBeGreaterThanOrEqual(3);
    expect(group.children.length).toBeLessThanOrEqual(5);
  });

  it("the track has it when the place has a Garage, and not otherwise", () => {
    expect(makeTrack(theTrack).group.children.filter((c) => c.name === "garage")).toHaveLength(1);
    expect(makeTrack(figureEight).group.children.some((c) => c.name === "garage")).toBe(false);
    // Two whole tracks are built here, which takes seconds on a busy computer.
  }, 30_000);

  it("its painted floor lies where the Garage's floor is, a few centimetres over the concrete", () => {
    const floor = corners(named(makeGarage(g), "garage floor"));
    expect(Math.min(...floor.map((v) => v.x))).toBeCloseTo(-side, 3);
    expect(Math.max(...floor.map((v) => v.x))).toBeCloseTo(side, 3);
    expect(Math.min(...floor.map((v) => v.y))).toBeCloseTo(back, 3);
    expect(Math.max(...floor.map((v) => v.y))).toBeCloseTo(front, 3);
    for (const v of floor) {
      expect(v.z).toBeGreaterThan(0.01);
      expect(v.z).toBeLessThan(0.06);
    }
    // And the same turned another way: a Garage facing along x, its floor's middle at (30, 10).
    const other = garageAt(30, 10, 0, 2);
    const turned = corners(named(makeGarage(other), "garage floor"));
    expect(Math.min(...turned.map((v) => v.x))).toBeCloseTo(30 - other.depth / 2, 3);
    expect(Math.max(...turned.map((v) => v.x))).toBeCloseTo(30 + other.depth / 2, 3);
    expect(Math.min(...turned.map((v) => v.y))).toBeCloseTo(10 - 3.6, 3);
    expect(Math.max(...turned.map((v) => v.y))).toBeCloseTo(10 + 3.6, 3);
  });

  it("has a white line between each two bays, on the floor", () => {
    const paint = corners(named(makeGarage(g), "garage paint"));
    // Midway between each two bays that stand side by side.
    for (const x of g.bays.slice(1).map((bay, i) => (bay.x + g.bays[i]!.x) / 2)) {
      // A line there runs most of the floor's depth.
      const line = paint.filter((v) => Math.abs(v.x - x) < 0.15);
      expect(Math.max(...line.map((v) => v.y)) - Math.min(...line.map((v) => v.y)), `the line at ${x}`).toBeGreaterThan(g.depth - 1);
    }
    for (const v of paint) {
      expect(Math.abs(v.x)).toBeLessThanOrEqual(side + 1e-6);
      expect(v.y).toBeGreaterThanOrEqual(back - 1e-6);
      expect(v.y).toBeLessThanOrEqual(front + 1e-6);
      expect(v.z).toBeLessThan(0.08);
    }
  });

  it("its walls and roof are drawn on their inside faces only, so a camera outside sees in", () => {
    const inside = named(makeGarage(g), "garage inside");
    expect(inside.material.side).toBe(FrontSide);
    // Under the roof the only light on the ceiling is what the sky's light gives a face looking down, the dark green of grass: it glows a little of its own, so it is not black.
    expect((inside.material as MeshLambertMaterial).emissive.getHex()).toBeGreaterThan(0);
    const room = new Vector3(g.x, g.y, g.high / 2);
    const faces = triangles(inside);
    expect(faces.length).toBeGreaterThanOrEqual(8);
    for (const [a, b, c] of faces) {
      // The way the face looks, by how it is wound, is towards the middle of the room.
      const out = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
      const towards = new Vector3().subVectors(room, a.clone().add(b).add(c).divideScalar(3));
      expect(out.dot(towards)).toBeGreaterThan(0);
    }
    // They close the room: back to its back wall, out to each side wall, up to the roof's underside, and no further.
    const all = faces.flat();
    expect(Math.min(...all.map((v) => v.y))).toBeCloseTo(back, 2);
    expect(Math.min(...all.map((v) => v.x))).toBeCloseTo(-side, 2);
    expect(Math.max(...all.map((v) => v.x))).toBeCloseTo(side, 2);
    expect(Math.max(...all.map((v) => v.z))).toBeCloseTo(g.high, 2);
    expect(Math.min(...all.map((v) => v.z))).toBeCloseTo(0, 1);
    // A roof: faces at its height reaching from the back to the front.
    const roof = all.filter((v) => Math.abs(v.z - g.high) < 0.01);
    expect(Math.max(...roof.map((v) => v.y))).toBeCloseTo(front, 1);
  });

  it("its front is a beam across the top with a stripe of colour, and a pier each side: nothing hangs in the way out", () => {
    const frontMesh = named(makeGarage(g), "garage front");
    const all = corners(frontMesh);
    // The beam spans the whole front, walls and all.
    expect(Math.min(...all.map((v) => v.x))).toBeLessThanOrEqual(-side - 1.2 + 1e-6);
    expect(Math.max(...all.map((v) => v.x))).toBeGreaterThanOrEqual(side + 1.2 - 1e-6);
    // Over the opening, nothing is lower than the roof's underside; the Chase cam passes under it.
    for (const v of all) if (Math.abs(v.x) < side - 0.01) expect(v.z).toBeGreaterThanOrEqual(g.high - 1e-6);
    // The beam's underside is level with the roof's and stops where the roof begins: two faces on one another would flicker.
    const under = triangles(frontMesh).filter((face) => face.every((v) => Math.abs(v.z - g.high) < 1e-6));
    expect(under.length).toBeGreaterThan(0);
    for (const v of under.flat()) expect(v.y).toBeGreaterThanOrEqual(front - 1e-6);
    // Each pier stands on the ground beside the opening.
    for (const way of [1, -1]) expect(Math.min(...all.filter((v) => v.x * way > side).map((v) => v.z))).toBeCloseTo(0, 1);
    // More than one colour on it: the stripe.
    const colour = frontMesh.geometry.getAttribute("color");
    const seen = new Set(Array.from({ length: colour.count }, (_, i) => [colour.getX(i), colour.getY(i), colour.getZ(i)].map((c) => c.toFixed(3)).join()));
    expect(seen.size).toBeGreaterThanOrEqual(2);
  });
});

describe("the Garage from above (the Map page and the Style guide)", () => {
  const count = (hay: string, needle: string) => hay.split(needle).length - 1;

  it("the plan marks the Garage and each of its bays, so no road is drawn through it", () => {
    const svg = planOf(theTrack);
    expect(count(svg, "data-garage=")).toBe(1);
    expect(count(svg, "data-bay=")).toBe(5);
    for (const bay of [1, 2, 3, 4, 5]) expect(svg).toContain(`data-bay="${bay}"`);
    // Its floor, corner to corner: 11 m either side, from y -41.5 back to -61.5 (down the page is more).
    const floor = svg.match(/data-garage="[^"]*" d="([^"]+)"/)![1]!;
    for (const corner of ["11,41.5", "-11,41.5", "11,61.5", "-11,61.5"]) expect(floor).toContain(corner);
    // And whatever of it is solid, drawn over the floor.
    expect(count(svg, "data-garage-wall")).toBe(SHOP_SOLIDS.length);
    expect(svg.indexOf("data-garage-wall")).toBeGreaterThan(svg.indexOf("data-garage="));
    // The Map page draws on the lot, with whatever roads there are.
    expect(count(planOf(withRoads(theLot, []), theLot), "data-garage=")).toBe(1);
  });

  it("a place with no Garage has none on its plan", () => {
    expect(planOf(figureEight)).not.toContain("data-garage");
    expect(planOf(figureEight)).not.toContain("data-bay");
    expect(planOf(withRoads(emptyLot, []))).not.toContain("data-garage");
  });
});
