import { describe, expect, it } from "vitest";
import { figureEight, onRoad, type Path } from "../src/place";

/** A point `off` metres to the left of a path 15% of the way along, clear of crossings and joins. */
const beside = (path: Path, off: number) => {
  const i = Math.floor(path.points.length * 0.15);
  const [x0, y0] = path.points[i]!, [x1, y1] = path.points[i + 1]!;
  const len = Math.hypot(x1 - x0, y1 - y0);
  return [x0 - ((y1 - y0) / len) * off, y0 + ((x1 - x0) / len) * off] as const;
};

const eight = figureEight.paths.find((p) => p.name === "figure 8")!;
const inner = figureEight.paths.filter((p) => p.curb > 0);

describe("the figure-8 track", () => {
  it("a point on the 8's centreline is road, and one 10 m outside it is grass", () => {
    expect(onRoad(figureEight, ...beside(eight, 0))).toBe(true);
    expect(onRoad(figureEight, ...beside(eight, 10))).toBe(false);
    expect(onRoad(figureEight, ...beside(eight, -10))).toBe(false);
  });

  it("the road is 12 m wide: just inside its edge is road, just past it grass", () => {
    expect(eight.width).toBe(12);
    expect(onRoad(figureEight, ...beside(eight, 5.9))).toBe(true);
    expect(onRoad(figureEight, ...beside(eight, 6.1))).toBe(false);
  });

  it("the 8 crosses itself in the middle, and the crossing is road", () => {
    expect(onRoad(figureEight, 0, 0)).toBe(true);
    // Square to the x axis through the crossing, both straights run away from it: road up and down.
    expect(onRoad(figureEight, 30, 20)).toBe(true);
    expect(onRoad(figureEight, -30, 20)).toBe(true);
  });

  it("is about 300 m long end to end", () => {
    const xs = eight.points.map(([x]) => x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(280);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(320);
  });

  it("each loop holds an 8 m inner track, whose curb is road", () => {
    expect(inner).toHaveLength(2);
    for (const track of inner) {
      expect(track.width).toBe(8);
      expect(onRoad(figureEight, ...beside(track, track.width / 2 + track.curb / 2))).toBe(true);
      expect(onRoad(figureEight, ...beside(track, -(track.width / 2 + track.curb / 2)))).toBe(true);
      expect(onRoad(figureEight, ...beside(track, track.width / 2 + track.curb + 1))).toBe(false);
    }
  });

  it("the car spawns on one of the 8's straights, pointing along it", () => {
    const { x, y, yaw } = figureEight.spawn;
    expect(onRoad(figureEight, x, y)).toBe(true);
    expect(Math.hypot(x, y)).toBeGreaterThan(20);
    // Ahead along its heading, still road: it points down the straight.
    expect(onRoad(figureEight, x + Math.cos(yaw) * 30, y + Math.sin(yaw) * 30)).toBe(true);
  });
});
