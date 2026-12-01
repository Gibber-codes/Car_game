import { describe, expect, it } from "vitest";
import { eightTurns, figureEight, insideWall, onRoad, surfaceAt, type Path } from "../src/parts/map/place";

/** A point `off` metres to the left of a path `share` of the way along it. */
const beside = (path: Path, off: number, share = 0.15) => {
  const i = Math.floor(path.points.length * share);
  const [x0, y0] = path.points[i]!, [x1, y1] = path.points[i + 1]!;
  const len = Math.hypot(x1 - x0, y1 - y0);
  return [x0 - ((y1 - y0) / len) * off, y0 + ((x1 - x0) / len) * off] as const;
};

const eight = figureEight.paths.find((p) => p.name === "figure 8")!;
const twisty = figureEight.paths.find((p) => p.name === "twisty track")!;

describe("the figure-8 track", () => {
  it("a point on the 8's centreline is road, and one 12 m outside it is concrete, not grass", () => {
    expect(onRoad(figureEight, ...beside(eight, 0))).toBe(true);
    expect(surfaceAt(figureEight, ...beside(eight, 12))).toBe("concrete");
    expect(surfaceAt(figureEight, ...beside(eight, -12))).toBe("concrete");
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
      expect(Math.min(...eight.points.map(([x, y]) => Math.hypot(x - p[0], y - p[1])))).toBeLessThan(1);
    }
  });

  it("one loop holds the twisty track, its curb is road and beyond the curb is a grass edge, then concrete", () => {
    const loop = eightTurns.find((t) => Math.sign(t.centre[0]) === Math.sign(twisty.points[0]![0]))!;
    expect(loop).toBeDefined();
    expect(twisty.curb).toBeGreaterThan(0);
    expect(twisty.grass).toBeGreaterThan(0);
    for (const share of [0.1, 0.3, 0.6, 0.85])
      for (const side of [1, -1]) {
        expect(surfaceAt(figureEight, ...beside(twisty, side * (twisty.width / 2 + twisty.curb / 2), share))).toBe("tarmac");
        expect(surfaceAt(figureEight, ...beside(twisty, side * (twisty.width / 2 + twisty.curb + twisty.grass / 2), share))).toBe("grass");
      }
    // Its middle, well inside the loop and clear of the track, is concrete.
    expect(surfaceAt(figureEight, loop.centre[0], loop.centre[1])).toBe("concrete");
  });

  it("the other loop is plain concrete inside", () => {
    const plain = eightTurns.find((t) => Math.sign(t.centre[0]) !== Math.sign(twisty.points[0]![0]))!;
    for (const [dx, dy] of [[0, 0], [10, 10], [-15, 0], [0, -20]] as const)
      expect(surfaceAt(figureEight, plain.centre[0] + dx, plain.centre[1] + dy)).toBe("concrete");
  });

  it("a wall of tyres rings the whole track, clear of the road", () => {
    expect(figureEight.wall).toBeDefined();
    for (const path of figureEight.paths)
      for (const off of [0, path.width / 2 + path.curb + path.grass + 2, -(path.width / 2 + path.curb + path.grass + 2)])
        for (const share of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) expect(insideWall(figureEight, ...beside(path, off, share))).toBe(true);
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
