import { describe, expect, it } from "vitest";
import { bumpers, eightTurns, figureEight, insideWall, junctionMarks, offsetLine, onRoad, surfaceAt, type Path, type Place, type Point } from "../src/parts/map/place";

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
  it("a point on the 8's centreline is road; just past its edge is its concrete apron, and past that grass", () => {
    expect(onRoad(figureEight, ...beside(eight, 0))).toBe(true);
    // A quarter of the way round, on one of its loops: the inside of the bend has the plain apron.
    const turn = eightTurns.find((t) => Math.sign(t.centre[0]) === Math.sign(beside(eight, 0)[0]))!;
    const farther = (off: number) => Math.hypot(beside(eight, off)[0] - turn.centre[0], beside(eight, off)[1] - turn.centre[1]);
    const outside = farther(1) > farther(-1) ? 1 : -1;
    expect(surfaceAt(figureEight, ...beside(eight, -outside * 10.5))).toBe("concrete");
    expect(surfaceAt(figureEight, ...beside(eight, -outside * 14))).toBe("grass");
    // The outside of the bend has the run-off too, then grass before the wall.
    const out = eight.width / 2 + eight.apron! + eight.runOff!;
    expect(surfaceAt(figureEight, ...beside(eight, outside * 10.5))).toBe("concrete");
    expect(surfaceAt(figureEight, ...beside(eight, outside * (out - 0.5)))).toBe("concrete");
    expect(surfaceAt(figureEight, ...beside(eight, outside * (out + 0.5)))).toBe("grass");
  });

  it("the run-off is only on the outside of the loops: round the far end and the tops, not inside, nor on the straights", () => {
    expect(eight.runOff).toBeGreaterThan(0);
    for (const turn of eightTurns) {
      const away = Math.sign(turn.centre[0]);
      const r = turn.radius + eight.width / 2 + eight.apron! + 2;
      // Outside the loop at its far end and its top and bottom: concrete.
      for (const deg of [0, 90, -90]) {
        const a = (deg * Math.PI) / 180;
        expect(surfaceAt(figureEight, turn.centre[0] + away * r * Math.cos(a), turn.centre[1] + r * Math.sin(a)), `${turn.name} ${deg}°`).toBe("concrete");
      }
      // Inside the loop, as far in: grass.
      const inner = turn.radius - eight.width / 2 - eight.apron! - 2;
      expect(surfaceAt(figureEight, turn.centre[0] + away * inner, turn.centre[1])).toBe("grass");
    }
    // Beside a straight, past its apron, between the loops: grass.
    expect(surfaceAt(figureEight, 0, 30)).toBe("grass");
  });

  it("the road is 18 m wide: just inside its edge is road, just past it concrete", () => {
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
  it("inside the wall, away from the roads and the 8's apron, is grass", () => {
    expect(figureEight.ground).toBe("grass");
    for (const [x, y] of [[-97, 0], [97, 0], [0, 57], [0, -57], [-45, 0], [45, 0]] as const) expect(surfaceAt(figureEight, x, y), `${x}, ${y}`).toBe("grass");
  });

  it("a place that doesn't say keeps concrete inside its wall, as the physics tests' yard does", () => {
    const yard: Place = { paths: [], grassGrip: 0.55, cones: [], spawn: { x: 0, y: 0, yaw: 0 }, wall: { x: 0, y: 0, rx: 60, ry: 40 } };
    expect(surfaceAt(yard, 0, 0)).toBe("concrete");
  });
});

describe("the drift course", () => {
  it("is one closed route, its points about a metre apart with no gaps, a few hundred metres round", () => {
    expect(course.closed).toBe(true);
    const n = course.points.length;
    for (let i = 0; i < n; i++) expect(gap(course.points[i]!, course.points[(i + 1) % n]!)).toBeLessThan(1.5);
    expect(n).toBeGreaterThan(300);
    expect(n).toBeLessThan(900);
  });

  it("is wide enough to slide through, with curbs, and never bends so tight that its inside edge folds", () => {
    expect(course.width).toBeGreaterThanOrEqual(10);
    expect(course.curb).toBeGreaterThan(0);
    expect(Math.min(...radii(course))).toBeGreaterThan(course.width / 2 + course.curb + 1);
  });

  it("never runs into itself: parts far apart along it are more than a road apart on the ground", () => {
    const n = course.points.length;
    const clear = course.width + 2 * course.curb + 1;
    for (let i = 0; i < n; i += 2)
      for (let j = i + 1; j < n; j += 2) {
        const along = Math.min(j - i, n - (j - i));
        if (along > 40) expect(gap(course.points[i]!, course.points[j]!), `points ${i} and ${j}`).toBeGreaterThan(clear);
      }
  });

  it("crosses the 8 four times, once in each quarter, and winds through both loops, the top and the bottom", () => {
    const onEight = course.points.map((p) => nearestOn(eight, p) <= eight.width / 2);
    const crossings = course.points.filter((_, i) => onEight[i] && !onEight[(i - 1 + onEight.length) % onEight.length]);
    expect(crossings).toHaveLength(4);
    expect(new Set(crossings.map(([x, y]) => `${Math.sign(x)},${Math.sign(y)}`)).size).toBe(4);
    for (const turn of eightTurns) expect(nearestOn(course, turn.centre)).toBeLessThan(16);
    expect(Math.max(...course.points.map(([, y]) => y))).toBeGreaterThan(40);
    expect(Math.min(...course.points.map(([, y]) => y))).toBeLessThan(-40);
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
    // Four crossings, each over both edges, and two side roads, each over the inside edge.
    expect(marks).toHaveLength(10);
    for (const m of marks)
      for (const p of m) {
        expect(nearestOn(eight, p)).toBeLessThan(eight.width / 2);
        expect(figureEight.paths.slice(1).some((o) => nearestOn(o, p) <= o.width / 2 + o.curb + 0.6)).toBe(true);
      }
  });

  it("bumpers line the 8's apron inside and outside its loops, at the apron's outer edge, never on a road or past the wall", () => {
    const points = bumpers(figureEight).flat();
    expect(points.length).toBeGreaterThan(400);
    const edge = eight.width / 2 + (eight.apron ?? 0);
    for (const p of points) {
      expect(surfaceAt(figureEight, ...p)).not.toBe("tarmac");
      expect(insideWall(figureEight, ...p)).toBe(true);
      expect(nearestOn(eight, p)).toBeGreaterThan(edge - 0.6);
    }
    for (const turn of eightTurns) {
      expect(points.some(([x, y]) => Math.hypot(x - turn.centre[0], y - turn.centre[1]) > 40)).toBe(true);
      expect(points.some(([x, y]) => Math.hypot(x - turn.centre[0], y - turn.centre[1]) < 30)).toBe(true);
    }
  });
});
