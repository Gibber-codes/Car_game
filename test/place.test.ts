import { describe, expect, it } from "vitest";
import { BUMPER_DEPTH, bumpers, eightTurns, figureEight, insideWall, junctionMarks, offsetLine, onRoad, pastBarrier, surfaceAt, type Path, type Place, type Point } from "../src/parts/map/place";

/** A point `off` metres to the left of a path `share` of the way along it. */
const beside = (path: Path, off: number, share = 0.15) => {
  const i = Math.floor(path.points.length * share);
  const [x0, y0] = path.points[i]!, [x1, y1] = path.points[i + 1]!;
  const len = Math.hypot(x1 - x0, y1 - y0);
  return [x0 - ((y1 - y0) / len) * off, y0 + ((x1 - x0) / len) * off] as const;
};

const eight = figureEight.paths.find((p) => p.name === "figure 8")!;
const course = figureEight.paths.find((p) => p.name === "drift course")!;
const sideRoads = figureEight.paths.filter((p) => p.name.endsWith("side road"));
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** How far a point is from a path's centreline points. */
const nearestOn = (path: Path, p: Point) => Math.min(...path.points.map((q) => gap(p, q)));
/** How tightly a path bends at each point: the radius of the circle through the points two either side of it. */
const radii = (path: Path) => {
  const n = path.points.length;
  const at = (i: number) => path.points[path.closed ? (i + n) % n : i]!;
  const from = path.closed ? 0 : 2, to = path.closed ? n : n - 2;
  const out: number[] = [];
  for (let i = from; i < to; i++) {
    const [a, b, c] = [at(i - 2), at(i), at(i + 2)];
    const cross = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    out.push(cross < 1e-9 ? Infinity : (gap(a, b) * gap(b, c) * gap(c, a)) / (2 * cross));
  }
  return out;
};

describe("the figure-8 track", () => {
  it("a point on the 8's centreline is road, and grass runs right up to its edges: no concrete anywhere", () => {
    expect(onRoad(figureEight, ...beside(eight, 0))).toBe(true);
    for (const side of [1, -1]) for (const off of [9.5, 12, 14]) expect(surfaceAt(figureEight, ...beside(eight, side * off, 0.8))).toBe("grass");
    expect(figureEight.paths.every((p) => !p.apron)).toBe(true);
    for (const off of [9.5, -9.5]) for (const p of offsetLine(eight, off)) expect(surfaceAt(figureEight, ...p)).not.toBe("concrete");
  });

  it("the road is 18 m wide: just inside its edge is road, just past it not", () => {
    expect(eight.width).toBe(18);
    expect(onRoad(figureEight, ...beside(eight, 8.9))).toBe(true);
    expect(onRoad(figureEight, ...beside(eight, 9.1))).toBe(false);
  });

  it("the 8 crosses itself in the middle, and the crossing is road", () => {
    expect(onRoad(figureEight, 0, 0)).toBe(true);
    expect(onRoad(figureEight, 15, 15)).toBe(true);
    expect(onRoad(figureEight, -15, 15)).toBe(true);
  });

  it("is about 160 m long end to end", () => {
    const xs = eight.points.map(([x]) => x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(150);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(170);
  });

  it("its two turns are arcs that can be found by where they are, one each side", () => {
    expect(eightTurns).toHaveLength(2);
    const [left, right] = [...eightTurns].sort((a, b) => a.centre[0] - b.centre[0]);
    expect(left!.centre[0]).toBeLessThan(0);
    expect(right!.centre[0]).toBeGreaterThan(0);
    for (const turn of eightTurns) {
      // The middle of the turn's sweep is on the 8's centreline.
      const mid = turn.from + turn.sweep / 2;
      const p = [turn.centre[0] + turn.radius * Math.cos(mid), turn.centre[1] + turn.radius * Math.sin(mid)] as const;
      expect(nearestOn(eight, p)).toBeLessThan(1);
    }
  });

  it("a wall of tyres rings the whole track: every path, its curbs, edges and apron, and a metre more, inside it", () => {
    expect(figureEight.wall).toBeDefined();
    for (const path of figureEight.paths) {
      const out = path.width / 2 + path.curb + path.grass + (path.apron ?? 0) + 1;
      for (const off of [out, -out]) for (const [x, y] of offsetLine(path, off)) expect(insideWall(figureEight, x, y), `${path.name} at ${x}, ${y}`).toBe(true);
    }
    expect(insideWall(figureEight, 200, 0)).toBe(false);
    expect(insideWall(figureEight, 0, 100)).toBe(false);
    expect(surfaceAt(figureEight, 0, 100)).toBe("grass");
  });

  it("the car spawns on one of the 8's straights, pointing along it", () => {
    const { x, y, yaw } = figureEight.spawn;
    expect(onRoad(figureEight, x, y)).toBe(true);
    expect(Math.hypot(x, y)).toBeGreaterThan(15);
    expect(onRoad(figureEight, x + Math.cos(yaw) * 20, y + Math.sin(yaw) * 20)).toBe(true);
  });
});

describe("the ground", () => {
  it("inside the wall, away from the roads, is grass", () => {
    expect(figureEight.ground).toBe("grass");
    for (const [x, y] of [[-97, 0], [97, 0], [0, -57], [-45, 20], [45, -20], [0, 35]] as const) expect(surfaceAt(figureEight, x, y), `${x}, ${y}`).toBe("grass");
  });

  it("a place that doesn't say keeps concrete inside its wall, as the physics tests' yard does", () => {
    const yard: Place = { paths: [], grassGrip: 0.55, cones: [], spawn: { x: 0, y: 0, yaw: 0 }, wall: { x: 0, y: 0, rx: 60, ry: 40 } };
    expect(surfaceAt(yard, 0, 0)).toBe("concrete");
  });
});

describe("the drift course", () => {
  it("is one long route from the 8 back to the 8, its points about a metre apart with no gaps", () => {
    expect(course.closed).toBe(false);
    const n = course.points.length;
    for (let i = 0; i + 1 < n; i++) expect(gap(course.points[i]!, course.points[i + 1]!)).toBeLessThan(1.5);
    expect(n).toBeGreaterThan(300);
    expect(nearestOn(eight, course.points[0]!)).toBeLessThan(1);
    expect(nearestOn(eight, course.points.at(-1)!)).toBeLessThan(1);
  });

  it("is wide enough to slide through, with curbs, and never bends so tight that its inside edge folds", () => {
    expect(course.width).toBeGreaterThanOrEqual(10);
    expect(course.curb).toBeGreaterThan(0);
    expect(Math.min(...radii(course))).toBeGreaterThan(course.width / 2 + course.curb + 1);
  });

  it("runs into itself only once, at the loop where it crosses its own way in, inside the right loop", () => {
    const n = course.points.length;
    const clear = course.width + 2 * course.curb + 1;
    const close: [number, number][] = [];
    for (let i = 0; i < n; i++)
      for (let j = i + 40; j < n; j++) if (gap(course.points[i]!, course.points[j]!) < clear) close.push([i, j]);
    expect(close.length).toBeGreaterThan(0);
    // Every close pass is part of the one crossing: within a road's width or so of it, both ways.
    const [i0, j0] = close[0]!;
    for (const [i, j] of close) {
      expect(Math.abs(i - i0), `points ${i} and ${j}`).toBeLessThan(40);
      expect(Math.abs(j - j0), `points ${i} and ${j}`).toBeLessThan(40);
    }
    const right = eightTurns.find((t) => t.centre[0] > 0)!;
    expect(gap(course.points[i0]!, right.centre)).toBeLessThan(right.radius - eight.width / 2);
  });

  it("crosses the 8 three times between its ends, and winds through both loops, the top and the bottom", () => {
    const onEight = course.points.map((p) => nearestOn(eight, p) <= eight.width / 2);
    // Leaving the 8 at the start and joining it at the end are not crossings.
    const from = onEight.indexOf(false), to = onEight.lastIndexOf(false);
    const crossings = course.points.filter((_, i) => i > from && i <= to && onEight[i] && !onEight[i - 1]);
    expect(crossings).toHaveLength(3);
    for (const turn of eightTurns) expect(nearestOn(course, turn.centre)).toBeLessThan(16);
    expect(Math.max(...course.points.map(([, y]) => y))).toBeGreaterThan(48);
    expect(Math.min(...course.points.map(([, y]) => y))).toBeLessThan(-45);
  });
});

describe("the side roads", () => {
  it("there is one from each loop, each leaving the 8's centreline and ending on the course's, all of it road", () => {
    expect(sideRoads).toHaveLength(2);
    for (const turn of eightTurns) {
      const road = sideRoads.find((r) => Math.sign(r.points[0]![0]) === Math.sign(turn.centre[0]))!;
      expect(road, turn.name).toBeDefined();
      expect(nearestOn(eight, road.points[0]!)).toBeLessThan(1);
      expect(nearestOn(course, road.points.at(-1)!)).toBeLessThan(1);
      for (const [x, y] of road.points) expect(onRoad(figureEight, x, y)).toBe(true);
      expect(Math.min(...radii(road))).toBeGreaterThan(road.width / 2 + 1);
    }
  });
});

describe("the junctions and bumpers", () => {
  it("yellow dashes carry the 8's edges over every crossing and join, each on the 8's road and on another", () => {
    const marks = junctionMarks(figureEight);
    // Three crossings, each over both edges; the course's two ends and the two side roads, each over an edge.
    expect(marks.length).toBeGreaterThanOrEqual(10);
    for (const m of marks)
      for (const p of m) {
        expect(nearestOn(eight, p)).toBeLessThan(eight.width / 2);
        expect(figureEight.paths.slice(1).some((o) => nearestOn(o, p) <= o.width / 2 + o.curb + 0.6)).toBe(true);
      }
  });

  it("bumpers stand off the outside of the 8's loops, on grass, clear of every road and of the wall", () => {
    const lines = bumpers(figureEight);
    const points = lines.flat();
    expect(points.length).toBeGreaterThan(100);
    const off = eight.width / 2 + eight.bumpers! + BUMPER_DEPTH / 2;
    for (const p of points) {
      expect(surfaceAt(figureEight, ...p)).toBe("grass");
      expect(insideWall(figureEight, ...p)).toBe(true);
      expect(nearestOn(eight, p)).toBeGreaterThan(off - 0.6);
      for (const o of figureEight.paths.slice(1)) expect(nearestOn(o, p)).toBeGreaterThan(o.width / 2 + o.curb + BUMPER_DEPTH / 2);
    }
    // Outside each loop, never inside one.
    for (const turn of eightTurns) {
      const mine = points.filter(([x]) => Math.sign(x) === Math.sign(turn.centre[0]));
      expect(mine.length).toBeGreaterThan(20);
      for (const [x, y] of mine) expect(Math.hypot(x - turn.centre[0], y - turn.centre[1])).toBeGreaterThan(turn.radius + eight.width / 2);
    }
  });

  it("are solid: pastBarrier finds a point on a bumper's middle line inside it, pointing out, and one clear of it outside", () => {
    const line = bumpers(figureEight)[0]!;
    const [a, b] = [line[2]!, line[3]!];
    const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const inside = pastBarrier(figureEight, ...mid);
    expect(inside.depth).toBeCloseTo(BUMPER_DEPTH / 2, 1);
    // Two metres to one side, square to the line: clear.
    const len = gap(a, b);
    const side: Point = [mid[0] - ((b[1] - a[1]) / len) * 2, mid[1] + ((b[0] - a[0]) / len) * 2];
    expect(pastBarrier(figureEight, ...side).depth).toBeLessThan(0);
    // Half a metre to that side, in it, pushed that way.
    const near: Point = [mid[0] - ((b[1] - a[1]) / len) * 0.5, mid[1] + ((b[0] - a[0]) / len) * 0.5];
    const push = pastBarrier(figureEight, ...near);
    expect(push.depth).toBeCloseTo(BUMPER_DEPTH / 2 - 0.5, 1);
    expect(push.nx * (near[0] - mid[0]) + push.ny * (near[1] - mid[1])).toBeGreaterThan(0);
  });
});
