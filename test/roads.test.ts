import { describe, expect, it } from "vitest";
import { Mesh, type BufferGeometry } from "three";
import { drawnRoads, emptyLot, outlineOf, pathOf, theTrack, withRoads } from "../src/parts/map/drawn";
import { BARRIER_FROM, BRIDGE_FROM, BUMPER_DEPTH, bumpers, columns, edgeLines, figureEight, groundFor, handleAt, heightAt, insideOutline, isOpen, pastBarrier, junctionMarks, onRoad, smooth, surfaceAt, widthAt, type Place, type Point } from "../src/parts/map/place";
import { barriers } from "../src/parts/map/raised";
import { pathFacts, planOf } from "../src/parts/map/plan";
import { nextName, parseRoads, ROAD_KINDS, roadsText, type Road } from "../src/parts/map/roads";
import { makeTrack } from "../src/parts/map/track";

/** An empty field inside a wall, so a road's own surface is all there is. */
const field: Place = { paths: [], grassGrip: 0.55, cones: [], spawn: { x: 0, y: 0, yaw: 0 }, wall: { x: 0, y: 0, rx: 100, ry: 60 }, ground: "grass" };
const lane: Road = { name: "concrete road 1", kind: "concrete", through: [[-40, 0], [0, 0], [40, 0]] };
const strip: Road = { name: "asphalt road 1", kind: "asphalt", through: [[0, -40], [0, 0], [0, 40]] };
const lawn: Road = { name: "grass patch 1", kind: "grass", through: [[-30, 5], [30, 5], [30, 35], [-30, 35]] };

describe("a drawn road", () => {
  it("is a smooth open path through its points, about a metre apart, as wide as its kind", () => {
    const path = pathOf({ ...lane, through: [[-40, 0], [0, 10], [40, 0]] });
    expect(path.closed).toBe(false);
    expect(path.width).toBe(ROAD_KINDS.concrete.width);
    expect(path.points[0]).toEqual([-40, 0]);
    expect(path.points.at(-1)).toEqual([40, 0]);
    expect(path.points.some(([x, y]) => Math.hypot(x, y - 10) < 0.6)).toBe(true);
    for (let i = 1; i < path.points.length; i++) {
      const [a, b] = [path.points[i - 1]!, path.points[i]!];
      expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeLessThan(1.5);
    }
  });

  it("is still two real points when it is shorter than half a metre", () => {
    const path = pathOf({ ...lane, through: [[0, 0], [0.2, 0]] });
    expect(path.points).toEqual([[0, 0], [0.2, 0]]);
  });

  it("leaves the plan's view where it was when the plan is framed on the place without it", () => {
    const view = (svg: string) => svg.match(/viewBox="([^"]+)"/)![1];
    const far: Road = { ...lane, through: [[0, 0], [0, 150]] };
    expect(view(planOf(withRoads(field, [far]), field))).toBe(view(planOf(field)));
    expect(view(planOf(withRoads(field, [far])))).not.toBe(view(planOf(field)));
  });

  it("is concrete under the tyres when concrete, and tarmac when asphalt", () => {
    const place = withRoads(field, [lane]);
    expect(surfaceAt(place, 10, 0)).toBe("concrete");
    expect(surfaceAt(place, 10, 2.9)).toBe("concrete");
    expect(surfaceAt(place, 10, 3.2)).toBe("grass");
    expect(onRoad(place, 10, 0)).toBe(false);
    expect(surfaceAt(withRoads(field, [strip]), 8.9, 10)).toBe("tarmac");
  });

  it("is tarmac where an asphalt road crosses a concrete one, whichever was drawn first", () => {
    for (const roads of [[lane, strip], [strip, lane]]) expect(surfaceAt(withRoads(field, roads), 0, 0)).toBe("tarmac");
  });

  it("is laid after the place's own paths, so the 8 stays the main road and is dashed where the road crosses it", () => {
    const across: Road = { name: "concrete road 1", kind: "concrete", through: [[-20, 30], [20, -30]] };
    const place = withRoads(figureEight, [across]);
    expect(place.paths.slice(0, figureEight.paths.length)).toEqual(figureEight.paths);
    expect(place.paths.at(-1)!.name).toBe("concrete road 1");
    expect(junctionMarks(place).length).toBeGreaterThan(junctionMarks(figureEight).length);
  });
});

describe("the roads kept in roads.json", () => {
  it("are read as they were written", () => {
    expect(parseRoads(JSON.parse(roadsText([lane, strip])))).toEqual([lane, strip]);
    expect(roadsText([])).toBe("[]\n");
  });

  it("are refused when the shape is wrong, saying what is", () => {
    const bad: [unknown, RegExp][] = [
      [{}, /not a list/],
      [[{ ...lane, kind: "gravel" }], /not asphalt, concrete or grass/],
      [[{ ...lane, closed: true, through: [[0, 0], [9, 0]] }], /needs 3 to/],
      [[{ ...lane, closed: true, through: [[0, 0], [9, 0], [0, 0]] }], /same spot/],
      [[{ ...lawn, through: [[0, 0], [9, 0]] }], /needs 3 to/],
      [[{ ...lawn, width: 6 }], /grass, which has no width/],
      [[{ ...lane, width: 1 }], /width of 2 to 40/],
      [[{ ...lane, closed: "yes" }], /neither closed nor open/],
      [[{ ...lane, through: [[0, 0]] }], /needs 2 to/],
      [[{ ...lane, through: [[0, 0], [1, "2"]] }], /not two numbers/],
      [[{ ...lane, through: [[0, 0], [9999, 0]] }], /not two numbers/],
      [[{ ...lane, name: "../x" }], /no plain name/],
      [[lane, lane], /two roads are named/],
      // A double-click's two points, the same once rounded: a road with no length.
      [[{ ...lane, through: [[5, 5], [5, 5.04]] }], /same spot/],
      [[{ ...lane, through: [[0, 0], [5, 5], [5, 5], [9, 0]] }], /same spot/],
    ];
    for (const [value, says] of bad) expect(() => parseRoads(value)).toThrow(says);
  });

  it("round each point to a tenth of a metre", () => {
    expect(parseRoads([{ ...lane, through: [[0.04, 1.26], [10, 0]] }])[0]!.through[0]).toEqual([0, 1.3]);
  });

  it("name a new road with the first number its kind has free", () => {
    expect(nextName([], "asphalt")).toBe("asphalt road 1");
    expect(nextName([lane, { ...lane, name: "concrete road 3" }], "concrete")).toBe("concrete road 2");
  });

  it("keep a road's own width, curb, bumpers and joined ends, and name a patch of grass", () => {
    const eight: Road = { name: "figure 8", kind: "asphalt", closed: true, width: 12, curb: 1, bumpers: 5, through: [[0, 0], [30, 20], [0, 40], [-30, 20]] };
    expect(parseRoads(JSON.parse(roadsText([eight, lawn])))).toEqual([eight, lawn]);
    // Grass always goes round, so it never says so; an open road doesn't either.
    expect(parseRoads([{ ...lawn, closed: true }, { ...lane, closed: false }])).toEqual([lawn, lane]);
    expect(nextName([lawn], "grass")).toBe("grass patch 2");
  });

  it("make the game's track: the empty lot, the Stadium's concrete floor inside its wall, with everything drawn laid on it", () => {
    expect(emptyLot.paths).toEqual([]);
    expect(emptyLot.ground).toBe("concrete");
    expect(emptyLot.wall).toEqual({ x: 0, y: 0, rx: 108, ry: 64 });
    expect(theTrack.wall).toEqual(emptyLot.wall);
    expect(theTrack.paths.map((p) => p.name)).toEqual(drawnRoads.filter((r) => r.kind !== "grass").map((r) => r.name));
    expect(theTrack.paths[0]!.name).toBe("the 8");
    expect(theTrack.grass!.length).toBe(drawnRoads.filter((r) => r.kind === "grass").length);
    expect(theTrack.spawn).toEqual(emptyLot.spawn);
    expect(surfaceAt(withRoads(emptyLot, []), 0, 0)).toBe("concrete");
    // The old flat figure 8 is still there for the tests that drive it, with its own wall and spawn.
    expect(figureEight.wall).toEqual({ x: 0, y: 0, rx: 104, ry: 60 });
    expect(figureEight.paths[0]!.heights).toBeUndefined();
  });
});

describe("a road with its ends joined", () => {
  const ring: Road = { name: "asphalt road 1", kind: "asphalt", closed: true, width: 10, through: [[30, 0], [0, 30], [-30, 0], [0, -30]] };

  it("is a closed path through its points, as wide as it says", () => {
    const path = pathOf(ring);
    expect(path.closed).toBe(true);
    expect(path.width).toBe(10);
    const [first, last] = [path.points[0]!, path.points.at(-1)!];
    expect(Math.hypot(last[0] - first[0], last[1] - first[1])).toBeLessThan(1.5);
    // Road all the way round, the stretch from its last point back to its first included.
    const place = withRoads(field, [ring]);
    for (const [x, y] of [[30, 0], [0, 30], [-30, 0], [0, -30], [21, -21]] as const) expect(surfaceAt(place, x, y), `${x}, ${y}`).toBe("tarmac");
    expect(surfaceAt(place, 0, 0)).toBe("grass");
  });

  it("is worked out once: the same road gives the same path", () => {
    expect(pathOf(ring)).toBe(pathOf(ring));
  });
});

describe("a road outlined in yellow", () => {
  const lined: Road = { ...strip, lines: "yellow" };

  it("has its two edge lines drawn yellow on the plan, and painted yellow in the game", () => {
    const svg = planOf(withRoads(field, [lined]));
    expect(svg.split(`data-edge-line="asphalt road 1"`).length - 1).toBe(2);
    expect(svg).not.toContain("data-curb");
    expect(planOf(withRoads(field, [strip]))).not.toContain("data-edge-line");
    expect(pathFacts(withRoads(field, [lined]))[0]!.lines).toBe("yellow");
    // The yellow paint is a mesh of its own; a white-lined road alone has none.
    const meshes = (place: Place) => makeTrack(place).group.children.filter((c) => c instanceof Mesh).length;
    expect(meshes(withRoads(field, [lined]))).toBe(meshes(withRoads(field, [strip])) + 1);
  });

  it("has its lines broken where another road lies over them", () => {
    const across: Road = { name: "asphalt road 2", kind: "asphalt", through: [[-40, 0], [40, 0]] };
    const place = withRoads(field, [lined, across]);
    const runs = edgeLines(place, place.paths[0]!);
    // Each edge is cut in two by the crossing, and no piece lies on the road across.
    expect(runs).toHaveLength(4);
    for (const run of runs) for (const [, y] of run) expect(Math.abs(y)).toBeGreaterThan(9);
  });

  it("is kept in roads.json, and only asphalt can be", () => {
    expect(parseRoads(JSON.parse(roadsText([lined])))).toEqual([lined]);
    for (const bad of [{ ...lined, lines: "blue" }, { ...lane, lines: "yellow" }, { ...lawn, lines: "yellow" }]) expect(() => parseRoads([bad])).toThrow(/yellow lines, on asphalt/);
  });
});

describe("a dot's curve handle", () => {
  const line = (through: Road["through"]) => smooth(through, false);
  const highest = (points: readonly (readonly [number, number])[]) => Math.max(...points.map((p) => p[1]));

  it("turns the line the handle's way through the dot, and holds it there longer the longer it is", () => {
    const flat = line([[-20, 0], [0, 0], [20, 0]]);
    expect(highest(flat)).toBeLessThan(0.01);
    // A handle pointing up at the middle dot: the line climbs through it, then comes back down to its end.
    const turned = line([[-20, 0], [0, 0, 0, 6], [20, 0]]);
    const i = turned.reduce((best, [x, y], k) => (Math.hypot(x, y) < Math.hypot(...turned[best]!) ? k : best), 0);
    const [a, b] = [turned[i - 1]!, turned[i + 1]!];
    expect(b[1] - a[1]).toBeGreaterThan(Math.abs(b[0] - a[0]) * 2);
    expect(turned.at(-1)).toEqual([20, 0]);
    expect(highest(line([[-20, 0], [0, 0, 0, 18], [20, 0]]))).toBeGreaterThan(highest(turned) * 2);
  });

  it("is shown as the line's own way through a dot that has none, and given back, leaves the line where it was", () => {
    expect(handleAt([[-20, 0], [0, 0], [20, 0]], 1, false)).toEqual([expect.closeTo(20 / 3, 5), expect.closeTo(0, 5)]);
    expect(handleAt([[-20, 0], [0, 0, 3, 4], [20, 0]], 1, false)).toEqual([3, 4]);
    // Evenly spaced round a ring, a dot's reach back and its reach on are the same, so the handle it is shown is its curve exactly.
    const ring: [number, number][] = Array.from({ length: 12 }, (_, k) => [30 * Math.cos((k * Math.PI) / 6), 30 * Math.sin((k * Math.PI) / 6)]);
    const [hx, hy] = handleAt(ring, 3, true);
    const was = smooth(ring, true), now = smooth(ring.map((p, k) => (k === 3 ? [p[0], p[1], hx, hy] : p)), true);
    expect(now.length).toBe(was.length);
    now.forEach((p, k) => expect(Math.hypot(p[0] - was[k]![0], p[1] - was[k]![1])).toBeLessThan(0.01));
  });

  it("is kept in roads.json after the dot's x and y, rounded like them, and refused when it is half there", () => {
    const bent: Road = { ...lane, through: [[-40, 0], [0, 0, 5.5, -12], [40, 0]] };
    expect(parseRoads(JSON.parse(roadsText([bent])))).toEqual([bent]);
    expect(parseRoads([{ ...lane, through: [[0, 0, 1.26, 0.04], [9, 0]] }])[0]!.through[0]).toEqual([0, 0, 1.3, 0]);
    expect(() => parseRoads([{ ...lane, through: [[0, 0, 5], [9, 0]] }])).toThrow(/not two numbers/);
    expect(() => parseRoads([{ ...lane, through: [[0, 0, 5, "up"], [9, 0]] }])).toThrow(/curve handle/);
    expect(pathOf(bent).points.some(([, y]) => y < -3)).toBe(true);
  });
});

describe("a patch of grass", () => {
  const lot: Place = { ...field, ground: "concrete" };

  it("is grass inside its outline and the ground outside it", () => {
    const place = withRoads(lot, [lawn]);
    expect(place.paths).toEqual([]);
    expect(place.grass).toHaveLength(1);
    expect(surfaceAt(place, 0, 20)).toBe("grass");
    expect(surfaceAt(place, 0, 45)).toBe("concrete");
    expect(surfaceAt(place, 60, 20)).toBe("concrete");
    expect(insideOutline(outlineOf(lawn), 0, 20)).toBe(true);
  });

  it("lies under the roads: a road over it is still road", () => {
    const place = withRoads(lot, [lawn, { ...lane, through: [[-40, 20], [40, 20]] }, { ...strip, through: [[10, -40], [10, 40]] }]);
    expect(surfaceAt(place, -15, 20)).toBe("concrete");
    expect(surfaceAt(place, 10, 20)).toBe("tarmac");
    expect(surfaceAt(place, -15, 28)).toBe("grass");
  });

  it("is drawn on the plan over the ground and under every road, and is a mesh of its own in the game", () => {
    const place = withRoads(lot, [strip, lawn]);
    const svg = planOf(place);
    expect(svg.split("data-patch").length - 1).toBe(1);
    expect(svg.indexOf(`data-ground="concrete"`)).toBeLessThan(svg.indexOf("data-patch"));
    expect(svg.indexOf("data-patch")).toBeLessThan(svg.indexOf(`data-road="asphalt road 1"`));
    const meshes = (p: Place) => makeTrack(p).group.children.filter((c) => c instanceof Mesh).length;
    expect(meshes(place)).toBe(meshes(withRoads(lot, [strip])) + 1);
  });

  it("builds a place with nothing but grass on it", () => {
    expect(() => makeTrack(withRoads(lot, [lawn]))).not.toThrow();
    expect(() => planOf(withRoads(lot, []))).not.toThrow();
  });
});

describe("a concrete road's look", () => {
  it("is drawn on the plan in concrete with yellow dashes along both edges and no centreline", () => {
    const svg = planOf(withRoads(field, [lane, strip]));
    expect(svg).toMatch(/data-road="concrete road 1"[^>]*stroke="#9d9c97"[^>]*stroke-width="6"/);
    expect(svg.split(`data-edge-dash="concrete road 1"`).length - 1).toBe(2);
    expect(svg).not.toContain(`data-centre="concrete road 1"`);
    expect(svg).toMatch(/data-road="asphalt road 1"[^>]*stroke="#3b3c40"[^>]*stroke-width="18"/);
    expect(svg).toContain(`data-centre="asphalt road 1"`);
    // Concrete under tarmac.
    expect(svg.indexOf(`data-road="concrete road 1"`)).toBeLessThan(svg.indexOf(`data-road="asphalt road 1"`));
    expect(pathFacts(withRoads(field, [lane]))[0]!.surface).toBe("concrete");
  });

  it("is a mesh of its own in the game, and yellow paint with it", () => {
    const meshes = (place: Place) => makeTrack(place).group.children.filter((c) => c instanceof Mesh).length;
    // The concrete road and its yellow dashes: a field with only an asphalt road has neither.
    expect(meshes(withRoads(field, [strip, lane]))).toBe(meshes(withRoads(field, [strip])) + 2);
  });
});

describe("a road with heights (DSM-39)", () => {
  const humped: Road = { name: "asphalt road 1", kind: "asphalt", width: 10, through: [[-40, 0], [-20, 0], [0, 0, { z: 3 }], [20, 0], [40, 0]] };

  it("keeps a dot's height through the file, after its place and its curve handle", () => {
    const [road] = parseRoads([{ ...humped, through: [[-40, 0], [0, 0, { z: 3.04 }], [20, 5, 4, 1, { z: 1.5 }], [40, 0, { z: 0 }]] }]);
    expect(road!.through).toEqual([[-40, 0], [0, 0, { z: 3 }], [20, 5, 4, 1, { z: 1.5 }], [40, 0]]);
    expect(parseRoads(JSON.parse(roadsText([road!])))).toEqual([road]);
  });

  it("refuses a height that is not a number from 0 to 30 m, and any height on grass", () => {
    const withDot = (dot: unknown) => [{ ...humped, through: [[-40, 0], dot, [40, 0]] }];
    expect(() => parseRoads(withDot([0, 0, { z: "3" }]))).toThrow(/height of 0 to 30 m/);
    expect(() => parseRoads(withDot([0, 0, { z: -1 }]))).toThrow(/height of 0 to 30 m/);
    expect(() => parseRoads(withDot([0, 0, { z: 31 }]))).toThrow(/height of 0 to 30 m/);
    expect(() => parseRoads(withDot([0, 0, 3]))).toThrow(/not two numbers/);
    expect(() => parseRoads([{ ...lawn, through: [[-30, 5], [30, 5, { z: 2 }], [30, 35]] }])).toThrow(/grass, which has no height/);
  });

  it("rises smoothly to its dot's height and back, and is flat where no dot is raised", () => {
    const path = pathOf(humped);
    const zAt = (x: number) => path.heights![path.points.findIndex((p) => Math.abs(p[0] - x) < 0.51)]!;
    expect(path.heights).toHaveLength(path.points.length);
    expect(zAt(0)).toBeCloseTo(3, 1);
    expect(zAt(-10)).toBeGreaterThan(1);
    expect(zAt(-10)).toBeLessThan(2);
    expect(zAt(-30)).toBe(0);
    expect(zAt(40)).toBe(0);
    // Never a step: 3 m eased over 20 m is at most 22.5 cm a metre at its steepest; never below the ground or above the dot.
    path.heights!.forEach((z, i) => {
      expect(z).toBeGreaterThanOrEqual(0);
      expect(z).toBeLessThanOrEqual(3.001);
      if (i) expect(Math.abs(z - path.heights![i - 1]!)).toBeLessThan(0.24);
    });
    expect(pathOf(lane).heights).toBeUndefined();
  });

  it("the ground is the road's height on it, falls away down a bank beside it, and is 0 elsewhere", () => {
    const place = withRoads(field, [humped]);
    expect(heightAt(place, 0, 0)).toBeCloseTo(3, 1);
    expect(heightAt(place, 0, 4.9)).toBeCloseTo(3, 1);
    expect(heightAt(place, -30, 0)).toBe(0);
    // Past the edge (5 m out) the bank drops 1 m for each 1.5 m.
    expect(heightAt(place, 0, 6.5)).toBeCloseTo(2, 1);
    expect(heightAt(place, 0, 12)).toBe(0);
    expect(heightAt(withRoads(field, [lane]), 0, 0)).toBe(0);
  });
});

describe("a road over a road (DSM-40)", () => {
  // A concrete lane along x on the ground, and a 12 m asphalt road along y that climbs to 6 m over it.
  const under: Road = { name: "concrete road 1", kind: "concrete", width: 8, through: [[-60, 0], [0, 0], [60, 0]] };
  const over: Road = { name: "asphalt road 1", kind: "asphalt", width: 12, through: [[0, -80], [0, -65], [0, -20, { z: 6 }], [0, 20, { z: 6 }], [0, 65], [0, 80]] };
  const place = withRoads(field, [under, over]);

  it("the ground under the car is the road nearest its own height: the lane for a car on the ground, the flyover for one up on it", () => {
    expect(heightAt(place, 0, 0, 0)).toBe(0);
    expect(heightAt(place, 0, 0, 6)).toBeCloseTo(6, 2);
    expect(heightAt(place, 3, 2, 0.2)).toBe(0);
    expect(heightAt(place, 3, 2, 5.5)).toBeCloseTo(6, 2);
    // With no car's height to go by, it is the top.
    expect(heightAt(place, 0, 0)).toBeCloseTo(6, 2);
  });

  it("the surface is that road's too: concrete below, tarmac above", () => {
    expect(surfaceAt(place, 0, 0, 0)).toBe("concrete");
    expect(surfaceAt(place, 0, 0, 6)).toBe("tarmac");
    // Out along the lane, clear of the flyover and its banks, it is concrete whatever is asked.
    expect(surfaceAt(place, 50, 0, 0)).toBe("concrete");
  });

  it("the lane cuts through the flyover's bank: a car coming along it stays on the ground", () => {
    for (let x = -40; x <= 40; x += 0.5) expect(heightAt(place, x, 0, 0)).toBe(0);
    // Beside the lane, a car driven in from the bank's foot still climbs the bank, a step at a time.
    let z = 0;
    for (let x = 20; x >= 9; x -= 0.25) z = heightAt(place, x, 30, z);
    expect(z).toBeGreaterThan(2);
  });

  it("a car is never lifted onto a road far above it, nor dropped from one: with nothing near its height, the ground stays where it was", () => {
    // Under the flyover but off the lane.
    expect(heightAt(place, 0, 10, 0)).toBe(0);
    expect(heightAt(place, 0, 10, 0.3)).toBe(0.3);
  });

  it("a road climbing from the ground is followed up it, a step at a time", () => {
    const path = pathOf(over);
    let z = 0;
    path.points.forEach(([x, y], i) => {
      z = heightAt(place, x, y, z);
      expect(z).toBeCloseTo(path.heights![i]!, 2);
    });
  });

  it("paint is hidden only by a road at its own height: the flyover keeps its lines over the lane, and the lane its dashes under it", () => {
    const [low, high] = [place.paths[0]!, place.paths[1]!];
    // Each edge line in one unbroken run.
    expect(edgeLines(place, high)).toHaveLength(2);
    expect(edgeLines(place, low)).toHaveLength(2);
    // On the ground, two roads that cross still break each other's lines.
    const flat = withRoads(field, [under, { ...over, through: [[0, -80], [0, 80]] }]);
    expect(edgeLines(flat, flat.paths[1]!).length).toBeGreaterThan(2);
  });

  describe("barriers at their own height (DSM-42)", () => {
    /** How far into something solid a car at height z is at (x, y), and the way it is pushed back. */
    const hit = (x: number, y: number, z: number, at: Place = place, middle?: Point) => pastBarrier(at, x, y, z, middle);

    it("a raised road has a barrier along each edge, for a car up on it and not for one on the ground beneath", () => {
      // The flyover is 12 m wide and 6 m up here: 30 cm past its right edge, and its left.
      const right = hit(6.3, 10, 6), left = hit(-6.3, 10, 6);
      expect(right.depth).toBeCloseTo(0.3, 1);
      expect([right.nx, right.ny]).toEqual([expect.closeTo(-1, 2), expect.closeTo(0, 2)]);
      expect(left.depth).toBeCloseTo(0.3, 1);
      expect(left.nx).toBeCloseTo(1, 2);
      expect(hit(6.3, 10, 0).depth).toBeLessThan(0);
      // On the road itself, up or under, nothing is in the way.
      expect(hit(0, 10, 6).depth).toBeLessThan(0);
      expect(hit(0, 0, 0).depth).toBeLessThan(0);
      expect(hit(5.5, 0, 6).depth).toBeLessThan(0);
    });

    it("a car well past the edge is still held, so one thrown at it never comes out the far side", () => {
      expect(hit(8, 10, 6).depth).toBeCloseTo(2, 1);
    });

    it("the foot of a bank stops a car on the ground, pushing it back out, and not a car up on the road", () => {
      // At y = 10 the road is 6 m up, so its bank's foot is 9 m out from its edge: x = 15.
      const foot = hit(14.6, 10, 0);
      expect(foot.depth).toBeCloseTo(0.4, 1);
      expect(foot.nx).toBeCloseTo(1, 2);
      expect(hit(15.5, 10, 0).depth).toBeLessThan(0);
      expect(hit(14.6, 10, 6).depth).toBeLessThan(0);
    });

    it("where the lane cuts through the bank and passes under, it has a wall each side, and none out in the open", () => {
      // The lane is 8 m wide: 30 cm past its edge, in the bank (x = 9) and under the road (x = 0).
      for (const x of [9, 0, -9]) {
        const wall = hit(x, 4.3, 0);
        expect(wall.depth).toBeCloseTo(0.3, 1);
        expect(wall.ny).toBeCloseTo(-1, 2);
        expect(hit(x, -4.3, 0).ny).toBeCloseTo(1, 2);
      }
      expect(hit(40, 4.3, 0).depth).toBeLessThan(0);
      // The bank's foot is open where the lane runs through it.
      expect(hit(14.6, 0, 0).depth).toBeLessThan(0);
      expect(hit(14.6, 3, 0).depth).toBeLessThan(0);
    });

    it("a barrier leaves a gap where a road joins at the same height", () => {
      const ramp: Road = { name: "asphalt road 2", kind: "asphalt", width: 8, through: [[0, 10, { z: 6 }], [30, 10, { z: 6 }], [70, 10]] };
      const joined = withRoads(field, [under, over, ramp]);
      expect(hit(6.3, 10, 6, joined).depth).toBeLessThan(0);
      expect(hit(6.3, 12, 6, joined).depth).toBeLessThan(0);
      // Clear of the join it still stands, as does the other side.
      expect(hit(6.3, -10, 6, joined).depth).toBeCloseTo(0.3, 1);
      expect(hit(-6.3, 10, 6, joined).depth).toBeCloseTo(0.3, 1);
      // And the ramp has its own, up where it is raised.
      expect(hit(20, 14.3, 6, joined).depth).toBeCloseTo(0.3, 1);
    });

    it("a road under a metre up has none: its low bank is driven over, as the test hump's shoulders are", () => {
      const low: Road = { name: "asphalt road 3", kind: "asphalt", width: 10, through: [[-40, 0], [0, 0, { z: 0.8 }], [40, 0]] };
      const at = withRoads(field, [low]);
      expect(hit(0, 5.3, 0.8, at).depth).toBeLessThan(0);
      expect(hit(0, 6, 0, at).depth).toBeLessThan(0);
    });

    it("on a raised road that widens, the barrier stands at the edge where the edge is (DSM-41)", () => {
      // 8 m wide opening to 11 m, 6 m up all the way.
      const funnel: Road = { name: "asphalt road 1", kind: "asphalt", width: 8, through: [[-40, 0, { z: 6 }], [-20, 0, { z: 6 }], [20, 0, { z: 6, w: 11 }], [40, 0, { z: 6, w: 11 }]] };
      const at = withRoads(field, [funnel]);
      const yAt = (line: readonly (readonly [number, number])[], x: number) => Math.abs(line.find((p) => Math.abs(p[0] - x) < 0.51)![1]);
      const drawn = barriers(at);
      expect(drawn).toHaveLength(2);
      for (const { line } of drawn) {
        expect(yAt(line, -38)).toBeCloseTo(4, 1);
        expect(yAt(line, 38)).toBeCloseTo(5.5, 1);
      }
      // And it holds the car there: on the road 5 m out at the wide end, 30 cm into the barrier at 5.8 m.
      expect(hit(38, 5, 6, at).depth).toBeLessThan(0);
      expect(hit(38, 5.8, 6, at).depth).toBeCloseTo(0.3, 1);
      expect(hit(-38, 4.3, 6, at).depth).toBeCloseTo(0.3, 1);
    });

    it("from outside, a barrier is a wall too: a car whose middle is out on the bank is pushed away from the road, never pulled onto it", () => {
      // 10 m wide and 1.5 m up all the way: its bank is within a car's reach of the road's height.
      const shelf: Road = { name: "asphalt road 1", kind: "asphalt", width: 10, through: [[-40, 0, { z: 1.5 }], [0, 0, { z: 1.5 }], [40, 0, { z: 1.5 }]] };
      const at = withRoads(field, [shelf]);
      /** A corner at (0, y) of a car whose middle is half a metre further out on the bank. */
      const onBank = (y: number, where: Place = at) => hit(0, y, heightAt(where, 0, y, 0), where, [0, y + Math.sign(y) * 0.5]);
      // A metre and more out it is clear of the barrier; lower down the bank, a metre below the road, the bank's own wall pushes it out to the foot.
      expect(onBank(6.2).depth).toBeLessThanOrEqual(0);
      expect(onBank(7).depth).toBeCloseTo(0.25, 1);
      expect(onBank(7).ny).toBeCloseTo(1, 2);
      // Closer than a metre it is in the barrier's back, which pushes it out, away from the road, on either side, right up to the edge.
      const near = onBank(5.6), far = onBank(-5.6);
      expect(near.depth).toBeCloseTo(0.4, 1);
      expect(near.ny).toBeCloseTo(1, 2);
      expect(far.depth).toBeCloseTo(0.4, 1);
      expect(far.ny).toBeCloseTo(-1, 2);
      expect(onBank(5.1).depth).toBeCloseTo(0.9, 1);
      expect(onBank(5.1).ny).toBeCloseTo(1, 2);
      // A car whose middle is up on the road is held from inside, as far out as the wall gives (0.45 m) and thrown well past the edge.
      for (const y of [5.2, 5.45, 7]) {
        expect(hit(0, y, 1.5, at, [0, 4]).depth).toBeCloseTo(y - 5, 1);
        expect(hit(0, y, 1.5, at, [0, 4]).ny).toBeCloseTo(-1, 2);
      }
      // Where a road is only just a metre up the back is thin, so a car riding a climbing road's bank is eased out, not thrown.
      const low = withRoads(field, [{ ...shelf, through: shelf.through.map(([x, y]) => [x, y, { z: 1.1 }]) }]);
      expect(onBank(5.6, low).depth).toBeLessThanOrEqual(0);
      expect(onBank(5.4, low).depth).toBeCloseTo(0.05, 1);
    });

    it("on a raised road that climbs, a car leaning on the barrier is held on the road, its uphill corners too", () => {
      // 6 m up in 30 m: the corner 1.8 m up the road from the car's middle is some 0.4 m higher than the height the car gives.
      const ramp: Road = { name: "asphalt road 1", kind: "asphalt", width: 10, through: [[-60, 0], [-30, 0, { z: 6 }], [30, 0, { z: 6 }]] };
      const at = withRoads(field, [ramp]);
      for (const x of [-52, -45, -40])
        for (const along of [1.8, -1.8])
          for (const out of [0.2, 0.35, 0.45]) {
            const held = hit(x + along, 5 + out, heightAt(at, x, 3), at, [x, 3]);
            expect([x, along, out, held.depth]).toEqual([x, along, out, expect.closeTo(out, 1)]);
            expect(held.ny).toBeCloseTo(-1, 1);
          }
    });

    it("where one road passes over itself, a car beside its lower part is still held out of the bank above and by the Tunnel's walls", () => {
      // One road: an 8 m lane along x on the ground, round the far side and back over itself, 12 m wide and 6 m up, along y.
      const xs = Array.from({ length: 121 }, (_, i) => i - 60), ys = Array.from({ length: 161 }, (_, i) => i - 80);
      const points: Point[] = [...xs.map((x): Point => [x, 0]), [80, -40], [40, -100], ...ys.map((y): Point => [0, y])];
      const heights = [...xs.map(() => 0), 0, 0, ...ys.map(() => 6)];
      const knot: Place = { ...field, ground: "concrete", paths: [{ name: "knot", points, heights, closed: false, width: 8, widths: [...xs.map(() => 8), 8, 12, ...ys.map(() => 12)], curb: 0, grass: 0 }] };
      // In the bank and under the deck, 30 cm past the lane's edge: its wall, pushing back onto the lane.
      for (const x of [9, 0, -9]) {
        expect(hit(x, 4.3, 0, knot).depth).toBeCloseTo(0.3, 1);
        expect(hit(x, 4.3, 0, knot).ny).toBeCloseTo(-1, 2);
      }
      // The bank's foot, 9 m out from the deck's edge, stops a car on the ground clear of the lane.
      expect(hit(14.6, 10, 0, knot).depth).toBeCloseTo(0.4, 1);
      expect(hit(14.6, 10, 0, knot).nx).toBeCloseTo(1, 2);
      expect(hit(15.5, 10, 0, knot).depth).toBeLessThan(0);
      // Out in the open the lane has no wall.
      expect(hit(40, 4.3, 0, knot).depth).toBeLessThan(0);
    });

    it("beside a road that climbs, a car on its low bank is never pulled onto it by the higher road further along", () => {
      const climb: Road = { name: "asphalt road 1", kind: "asphalt", width: 10, through: [[-14, 0], [-6, 0], [0, 0, { z: 1.5 }], [6, 0], [14, 0]] };
      const at = withRoads(field, [climb]);
      for (let x = -13; x <= 13; x += 0.25)
        for (const y of [5.4, 5.8, 6.5, 7.5]) {
          const { depth, ny } = hit(x, y, heightAt(at, x, y, 0), at, [x, y + 0.5]);
          // Anything it is in pushes it away from the road (up the page here).
          if (depth > 0.01) expect([x, y, ny]).toEqual([x, y, expect.closeTo(1, 0)]);
        }
    });

    it("round a closed raised road the barrier to draw is closed too, with no gap at the road's first point", () => {
      const ring: Road = { name: "asphalt road 1", kind: "asphalt", width: 8, closed: true, through: [[30, 0, { z: 3 }], [0, 30, { z: 3 }], [-30, 0, { z: 3 }], [0, -30, { z: 3 }]] };
      const drawn = barriers(withRoads(field, [ring]));
      expect(drawn).toHaveLength(2);
      for (const { line, heights, outward } of drawn) {
        expect(line.at(-1)).toEqual(line[0]);
        expect(heights).toHaveLength(line.length);
        expect(outward).toHaveLength(line.length);
      }
      // Cut by a road joining at its height, each side's barrier is still one piece where it runs through the first point.
      const spur: Road = { name: "asphalt road 2", kind: "asphalt", width: 8, through: [[-30, 0, { z: 3 }], [-60, 0, { z: 3 }]] };
      const cut = barriers(withRoads(field, [ring, spur])).filter((b) => b.line.some(([x, y]) => Math.hypot(x, y) > 31 && x > 0));
      expect(cut).toHaveLength(1);
    });

    it("on flat ground, and with no car's height given, nothing changes: only the tyre wall and the bumpers", () => {
      const flat = withRoads(field, [under, { ...over, through: [[0, -80], [0, 80]] }]);
      expect(barriers(flat)).toEqual([]);
      expect(pastBarrier(flat, 6.3, 10).depth).toBeLessThan(0);
      expect(barriers(place).length).toBeGreaterThan(0);
    });
  });
});

describe("a road with widths (DSM-41)", () => {
  // 8 m wide to its second dot, opening to 11 m by its third.
  const funnel: Road = { name: "asphalt road 1", kind: "asphalt", width: 8, through: [[-40, 0], [-20, 0], [20, 0, { w: 11 }], [40, 0, { w: 11 }]] };
  const curbed: Road = { ...funnel, curb: 1 };
  /** The most the line turns from one piece to the next, degrees. */
  const sharpest = (line: Point[]) => {
    let most = 0;
    for (let i = 2; i < line.length; i++) {
      const a = Math.atan2(line[i - 1]![1] - line[i - 2]![1], line[i - 1]![0] - line[i - 2]![0]), b = Math.atan2(line[i]![1] - line[i - 1]![1], line[i]![0] - line[i - 1]![0]);
      most = Math.max(most, (Math.abs(b - a) * 180) / Math.PI);
    }
    return most;
  };

  it("keeps a dot's width through the file, beside its height", () => {
    const [road] = parseRoads([{ ...funnel, through: [[-40, 0], [0, 0, { w: 11.04 }], [20, 5, 4, 1, { z: 1.5, w: 9 }], [40, 0]] }]);
    expect(road!.through).toEqual([[-40, 0], [0, 0, { w: 11 }], [20, 5, 4, 1, { z: 1.5, w: 9 }], [40, 0]]);
    expect(parseRoads(JSON.parse(roadsText([road!])))).toEqual([road]);
  });

  it("refuses a width that is not a number from 2 to 40 m, and any width on grass", () => {
    const withDot = (dot: unknown) => [{ ...funnel, through: [[-40, 0], dot, [40, 0]] }];
    expect(() => parseRoads(withDot([0, 0, { w: "11" }]))).toThrow(/"asphalt road 1" has a point that needs a width of 2 to 40 m/);
    expect(() => parseRoads(withDot([0, 0, { w: 0 }]))).toThrow(/width of 2 to 40 m/);
    expect(() => parseRoads(withDot([0, 0, { w: -8 }]))).toThrow(/width of 2 to 40 m/);
    expect(() => parseRoads(withDot([0, 0, { w: 41 }]))).toThrow(/width of 2 to 40 m/);
    expect(() => parseRoads(withDot([0, 0, { w: null }]))).toThrow(/width of 2 to 40 m/);
    expect(() => parseRoads([{ ...lawn, through: [[-30, 5], [30, 5, { w: 4 }], [30, 35]] }])).toThrow(/grass, which has no width/);
  });

  it("is as wide as each dot says, a dot that says nothing as wide as the road, easing between them and never past either", () => {
    const path = pathOf(funnel);
    const at = (x: number) => widthAt(path, path.points.findIndex((p) => Math.abs(p[0] - x) < 0.51));
    expect(path.widths).toHaveLength(path.points.length);
    expect(at(-40)).toBe(8);
    expect(at(-20)).toBeCloseTo(8, 1);
    expect(at(0)).toBeCloseTo(9.5, 1);
    expect(at(20)).toBeCloseTo(11, 1);
    expect(at(40)).toBe(11);
    // Never a step: 3 m eased over 40 m is at most 11.3 cm a metre at its fastest.
    path.widths!.forEach((w, i) => {
      expect(w).toBeGreaterThanOrEqual(8);
      expect(w).toBeLessThanOrEqual(11);
      if (i) expect(Math.abs(w - path.widths![i - 1]!)).toBeLessThan(0.12);
    });
    // A road whose dots say nothing has one width, as before.
    expect(pathOf(strip).widths).toBeUndefined();
    expect(widthAt(pathOf(strip), 5)).toBe(18);
  });

  it("a point 5 m off the centreline is off the road at the narrow end and on it at the wide end", () => {
    const place = withRoads(field, [funnel]);
    for (const side of [1, -1]) {
      expect(surfaceAt(place, -38, side * 5)).toBe("grass");
      expect(surfaceAt(place, -38, side * 3.9)).toBe("tarmac");
      expect(surfaceAt(place, 38, side * 5)).toBe("tarmac");
      expect(surfaceAt(place, 38, side * 5.4)).toBe("tarmac");
      expect(surfaceAt(place, 38, side * 5.6)).toBe("grass");
      // Half way along it is half way between: 9.5 m wide.
      expect(surfaceAt(place, 0, side * 4.6)).toBe("tarmac");
      expect(surfaceAt(place, 0, side * 4.9)).toBe("grass");
    }
  });

  it("its curb is road too, out from the edge where the edge is", () => {
    const place = withRoads(field, [curbed]);
    expect(surfaceAt(place, -38, 4.9)).toBe("tarmac");
    expect(surfaceAt(place, -38, 5.2)).toBe("grass");
    expect(surfaceAt(place, 38, 6.4)).toBe("tarmac");
    expect(surfaceAt(place, 38, 6.7)).toBe("grass");
  });

  it("raised, its bank falls away from the edge where the edge is", () => {
    const high: Road = { ...funnel, through: funnel.through.map(([x, y, more]) => [x, y, { ...(more as object), z: 3 }]) };
    const place = withRoads(field, [high]);
    // 5 m out is on the bank at the narrow end (1 m past the edge: 3 m less 1 / 1.5), and on the road at the wide end.
    expect(heightAt(place, -30, 5)).toBeCloseTo(3 - 1 / 1.5, 1);
    expect(heightAt(place, 30, 5)).toBeCloseTo(3, 1);
  });

  it("its edge lines run along the true edge, with no kink where the width changes", () => {
    const place = withRoads(field, [funnel]);
    const runs = edgeLines(place, place.paths[0]!);
    expect(runs).toHaveLength(2);
    for (const run of runs) {
      const yAt = (x: number) => Math.abs(run.find((p) => Math.abs(p[0] - x) < 0.51)![1]);
      // 0.35 m in from the edge: 4 m out at the narrow end, 5.5 m at the wide one.
      expect(yAt(-38)).toBeCloseTo(3.65, 1);
      expect(yAt(38)).toBeCloseTo(5.15, 1);
      // The edge leans out at most 5.7 cm a metre (3.2 degrees), turning by under a degree from one metre to the next.
      expect(sharpest(run)).toBeLessThan(1);
    }
  });

  it("is laid in the game as wide as it is: the road, its lines and its curbs", () => {
    /** The furthest from the centreline (the world's z) any mesh of the track reaches between x0 and x1, at about road height. */
    const reach = (place: Place, x0: number, x1: number, pick: (mesh: Mesh) => boolean) => {
      let most = 0;
      for (const mesh of makeTrack(place).group.children.filter((c): c is Mesh => c instanceof Mesh && pick(c))) {
        const pos = (mesh.geometry as BufferGeometry).getAttribute("position");
        for (let i = 0; i < pos.count; i++) if (pos.getX(i) >= x0 && pos.getX(i) <= x1 && pos.getY(i) > 0.019) most = Math.max(most, Math.abs(pos.getZ(i)));
      }
      return most;
    };
    const any = () => true;
    // Without a curb the widest thing laid is the road itself.
    const plain = withRoads(field, [funnel]);
    expect(reach(plain, -39, -36, any)).toBeCloseTo(4, 1);
    expect(reach(plain, 36, 39, any)).toBeCloseTo(5.5, 1);
    // With a 1 m curb, the curb's outer edge.
    const withCurb = withRoads(field, [curbed]);
    expect(reach(withCurb, -39, -36, any)).toBeCloseTo(5, 1);
    expect(reach(withCurb, 36, 39, any)).toBeCloseTo(6.5, 1);
    // Its white edge lines, the only white paint here beside the centre dashes: 0.35 m in from the edge, 0.12 m either side.
    const white = (m: Mesh) => (m.material as { color?: { getHexString(): string } }).color?.getHexString() === "eeeeee";
    expect(reach(plain, -39, -36, white)).toBeCloseTo(3.77, 1);
    expect(reach(plain, 36, 39, white)).toBeCloseTo(5.27, 1);
  });

  it("is drawn on the plan as wide as it is, once, with its curb outside it, and its facts say how its width runs", () => {
    const svg = planOf(withRoads(field, [curbed]));
    expect(svg.split(`data-road="asphalt road 1"`).length - 1).toBe(1);
    expect(svg.split(`data-curb="asphalt road 1"`).length - 1).toBe(1);
    /** How far from the centreline the drawing of `attr` reaches between x0 and x1 (the plan's y is the place's, turned over). */
    const reach = (attr: string, x0: number, x1: number) => {
      const d = svg.match(new RegExp(`${attr}="asphalt road 1" d="([^"]+)"`))![1]!;
      const spots = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
      return Math.max(...spots.filter(([x]) => x >= x0 && x <= x1).map(([, y]) => Math.abs(y)));
    };
    expect(reach("data-road", -39, -36)).toBeCloseTo(4, 1);
    expect(reach("data-road", 36, 39)).toBeCloseTo(5.5, 1);
    expect(reach("data-curb", -39, -36)).toBeCloseTo(5, 1);
    expect(reach("data-curb", 36, 39)).toBeCloseTo(6.5, 1);
    expect(svg).toMatch(/data-label="asphalt road 1"[^>]*>8 to 11 m</);
    expect(pathFacts(withRoads(field, [curbed]))[0]).toMatchObject({ width: 8, narrowest: 8, widest: 11 });
    // A road of one width is drawn as it was: one stroke along its centreline.
    expect(planOf(withRoads(field, [strip]))).toMatch(/data-road="asphalt road 1"[^>]*stroke-width="18"/);
    expect(pathFacts(withRoads(field, [strip]))[0]).toMatchObject({ width: 18, narrowest: 18, widest: 18 });
  });

  it("its bumpers stand off the edge where the edge is", () => {
    // Half a circle of 30 m about the middle, 8 m wide going in and 14 m coming out: its bumper stands 2 m past the outer edge all the way.
    const bend: Road = { name: "asphalt road 1", kind: "asphalt", width: 8, bumpers: 2, through: [[-30, 0], [-21.2, 21.2], [0, 30, { w: 11 }], [21.2, 21.2, { w: 14 }], [30, 0, { w: 14 }]] };
    const place = withRoads(field, [bend]);
    const path = place.paths[0]!;
    const [line] = bumpers(place);
    expect(line).toBeDefined();
    for (const [x, y] of line!) {
      // From the nearest centreline point: half the width there, the gap, and half the bumper's depth.
      let near = 0;
      path.points.forEach((p, i) => Math.hypot(p[0] - x, p[1] - y) < Math.hypot(path.points[near]![0] - x, path.points[near]![1] - y) && (near = i));
      expect(Math.hypot(path.points[near]![0] - x, path.points[near]![1] - y)).toBeCloseTo(widthAt(path, near) / 2 + 2 + BUMPER_DEPTH / 2, 0);
    }
    // By the wide end that is 39.8 m from the middle; a road 8 m wide throughout would have kept it at 36.8 m.
    expect(Math.max(...line!.map(([x, y]) => Math.hypot(x, y)))).toBeGreaterThan(39);
    expect(Math.min(...line!.map(([x, y]) => Math.hypot(x, y)))).toBeLessThan(37.5);
  });
});

describe("a bridge (DSM-49)", () => {
  const flat: Place = { paths: [], grassGrip: 0.55, cones: [], wall: { x: 0, y: 0, rx: 150, ry: 100 }, ground: "concrete", spawn: { x: 0, y: 0, yaw: 0 } };
  const deck: Road = { name: "deck", kind: "asphalt", bridge: true, through: [[-60, 0, { z: 5 }], [0, 0, { z: 5 }], [60, 0, { z: 5 }]] };

  it("is kept by the roads file, and refused on grass or as anything but true", () => {
    expect(parseRoads([deck])[0]!.bridge).toBe(true);
    expect(parseRoads([{ ...deck, bridge: undefined }])[0]).not.toHaveProperty("bridge");
    expect(() => parseRoads([{ ...deck, bridge: "yes" }])).toThrow('"deck" can only be a bridge as a road');
    expect(() => parseRoads([{ name: "lawn", kind: "grass", bridge: true, through: [[0, 0], [10, 0], [10, 10]] }])).toThrow("can only be a bridge");
  });

  it("has no bank and open floor beneath, where the same road without it stands on a bank", () => {
    const bridge = withRoads(flat, parseRoads([deck])), banked = withRoads(flat, parseRoads([{ ...deck, bridge: undefined }]));
    expect(heightAt(bridge, 3, 0)).toBe(5);
    expect(heightAt(bridge, 3, 0, 0)).toBe(0);
    expect(heightAt(bridge, 3, 10)).toBe(0);
    expect(heightAt(banked, 3, 10)).toBeGreaterThan(4);
    expect(heightAt(banked, 3, 0, 0)).toBe(0);
    expect(pastBarrier(bridge, 3, 4, 0, [3, 4]).depth).toBeLessThan(0);
    expect(pastBarrier(banked, 3, 14, 0, [3, 15]).depth).toBeGreaterThan(0);
    // Up on it, its edges still hold a car.
    expect(pastBarrier(bridge, 3, 9.4, 5, [3, 7]).depth).toBeCloseTo(0.4, 1);
  });

  it("stands on columns under its middle, which stop a car on the floor and not one on the road; a road beneath clears its own way", () => {
    const bridge = withRoads(flat, parseRoads([deck]));
    const posts = columns(bridge);
    expect(posts.length).toBeGreaterThanOrEqual(6);
    const post = posts[0]!;
    expect(post.y).toBeCloseTo(0, 5);
    expect(post.top).toBe(5);
    expect(pastBarrier(bridge, post.x + 0.4, 0, 0).depth).toBeCloseTo(0.6, 5);
    expect(pastBarrier(bridge, post.x + 0.4, 0, 0).nx).toBeCloseTo(1, 5);
    expect(pastBarrier(bridge, post.x + 0.4, 0, 5).depth).toBeLessThan(0);
    const crossed = withRoads(flat, parseRoads([deck, { name: "under", kind: "concrete", through: [[post.x, -40], [post.x, 40]] }]));
    expect(columns(crossed).some((c) => Math.abs(c.x - post.x) < 3)).toBe(false);
    expect(columns(crossed).length).toBe(posts.length - 1);
  });

  // A deck that comes down to the floor: open on its columns, then walled, then low enough to step onto.
  const ramp: Road = { name: "ramp", kind: "asphalt", bridge: true, through: [[-60, 0, { z: 5 }], [0, 0, { z: 5 }], [60, 0, { z: 0 }]] };
  /** Where the ramp's open stretches give way to its wall: the point, and the way on along the road. */
  const wallStart = (place: Place) => {
    const path = place.paths[0]!;
    const i = path.points.findIndex((_, k) => k > 0 && isOpen(path, k - 1) && !isOpen(path, k));
    const [x, y] = path.points[i]!, [bx, by] = path.points[i + 1]!;
    const len = Math.hypot(bx - x, by - y);
    return { x, y, ux: (bx - x) / len, uy: (by - y) / len };
  };

  it("is walled across the end of its low part too: a car come in under the columns is turned back, not let inside", () => {
    const place = withRoads(flat, parseRoads([ramp]));
    const { x, y, ux, uy } = wallStart(place);
    for (const across of [0, 4, -4]) {
      const [px, py] = [x + 0.5 * ux - across * uy, y + 0.5 * uy + across * ux];
      const hit = pastBarrier(place, px, py, 0, [px - 3 * ux, py - 3 * uy]);
      expect(hit.depth).toBeCloseTo(0.5, 1);
      expect(hit.nx * ux + hit.ny * uy).toBeLessThan(-0.9);
      // Just short of it, under the open stretches, nothing holds the car.
      expect(pastBarrier(place, px - ux, py - uy, 0, [px - 3 * ux, py - 3 * uy]).depth).toBeLessThan(0);
    }
  });

  it("lets a road on the floor through that wall: a car on it is clear, and the wall is drawn with a gap for it", () => {
    const place = withRoads(flat, parseRoads([ramp]));
    const { x, y, ux, uy } = wallStart(place);
    const under: Road = { name: "under", kind: "concrete", through: [[x - 30 * ux, y - 30 * uy], [x + 12 * ux, y + 12 * uy]] };
    const crossed = withRoads(flat, parseRoads([ramp, under]));
    expect(pastBarrier(crossed, x + 0.5 * ux, y + 0.5 * uy, 0, [x - 3 * ux, y - 3 * uy]).depth).toBeLessThan(0);
    /** The end wall's pieces: triangles standing in the plane across the road at the wall's start, by how far across each is. */
    const endWall = (of: Place) => {
      const out: number[] = [];
      makeTrack(of).group.traverse((o) => {
        const at = (o as Mesh).geometry?.getAttribute("position");
        if (!at || (o as Mesh).geometry.index) return;
        for (let k = 0; k + 2 < at.count; k += 3) {
          const tri = [0, 1, 2].map((c) => [at.getX(k + c), at.getY(k + c), -at.getZ(k + c)] as const);
          if (tri.every(([px, , py]) => Math.abs((px - x) * ux + (py - y) * uy) < 1e-3) && tri.some(([, h]) => h > 1)) out.push(tri.reduce((sum, [px, , py]) => sum + (-(px - x) * uy + (py - y) * ux) / 3, 0));
        }
      });
      return out;
    };
    expect(endWall(place).some((across) => Math.abs(across) < 2)).toBe(true);
    expect(endWall(crossed).some((across) => Math.abs(across) < 2)).toBe(false);
    expect(endWall(crossed).some((across) => Math.abs(across) > 5)).toBe(true);
  });

  it("holds a car at its edge from a kerb's height up, with no bank to climb: on the floor beside it, and up on it", () => {
    const place = withRoads(flat, parseRoads([ramp]));
    const path = place.paths[0]!;
    const i = path.heights!.findIndex((z) => z > 0.5 && z < 0.8);
    const [x, y] = path.points[i]!, z = path.heights![i]!;
    const edge = 9 + path.curb, side = path.points[i + 1]![0] > x ? 1 : -1;
    // On the floor, a corner come within 0.1 m of the edge: stopped short of it, pushed away from the road.
    const floor = pastBarrier(place, x, y + side * (edge + 0.1), 0, [x, y + side * (edge + 2)]);
    expect(floor.depth).toBeCloseTo(0.2, 1);
    expect(floor.ny * side).toBeGreaterThan(0.9);
    // Up on it, a corner 0.2 m past the edge: held, pushed back onto the road.
    const up = pastBarrier(place, x, y + side * (edge + 0.2), z, [x, y + side * (edge - 2)]);
    expect(up.depth).toBeCloseTo(0.2, 1);
    expect(up.ny * side).toBeLessThan(-0.9);
    // Lower than a kerb, the deck is stepped onto: nothing holds.
    const low = path.heights!.findIndex((h, k) => k > i && h < BRIDGE_FROM - 0.1 && h > 0);
    expect(pastBarrier(place, path.points[low]![0], side * (edge + 0.2), path.heights![low]!, [path.points[low]![0], side * (edge - 2)]).depth).toBeLessThan(0);
    expect(barriers(place).every((b) => b.heights.every((h) => h >= BRIDGE_FROM))).toBe(true);
    expect(barriers(place).some((b) => b.heights.some((h) => h < BARRIER_FROM))).toBe(true);
  });

  it("is drawn with its columns, in the game and on the plan", () => {
    const bridge = withRoads(flat, parseRoads([deck]));
    expect(makeTrack(bridge).group.children.some((c) => c.name === "columns")).toBe(true);
    expect(planOf(bridge).split("data-column").length - 1).toBe(columns(bridge).length);
    expect(planOf(bridge)).toContain('data-bank="deck" d=""');
  });
});
