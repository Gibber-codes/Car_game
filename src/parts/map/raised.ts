import { edgeHigh, holdsFrom, isOpen, offsetLine, roadBelow, roadsAt, runs, widthAt, type Path, type Place, type Point, BANK_RUN } from "./place";

/** A spot on the map with its height: x, y and metres up. */
export type Spot = readonly [x: number, y: number, z: number];

/** One edge of a Raised road, past its curb: where it runs and how high it stands at each of the road's points. */
export interface Edge {
  /** 1 the left (as its points run), -1 the right. */
  side: 1 | -1;
  line: Point[];
  heights: number[];
}

/**
 * A slab beside a Raised road, from its top along the edge down to its foot on the floor, over one stretch
 * (from the road's point i to i + 1): a piece of its Bank, of a Bridge's wall, or of the wall across a Bridge's end.
 */
export interface Piece {
  /** Which side of the road it stands on: 1 the left, -1 the right (an end wall's pieces say 0). */
  side: 1 | -1 | 0;
  /** Its top, from the first end to the second. */
  top: readonly [Spot, Spot];
  /** Its foot, under each end of its top. */
  foot: readonly [Spot, Spot];
}

/** A barrier to draw: a line along a Raised road's edge, and how high the road is at each of its points. */
export interface Barrier {
  line: Point[];
  heights: number[];
  /** Which way is away from the road at each point, a metre long. */
  outward: Point[];
}

/** A Raised road, read once: everything about it the 3D look and the plan draw. */
export interface RaisedRoad {
  path: Path;
  /** Its left edge and its right. */
  edges: readonly [Edge, Edge];
  /** Its Bank, cut where a road passes beneath it: none on a Bridge. */
  bank: Piece[];
  /** A Bridge's walls straight down from its edges where it is too low to be open, cut the same way. */
  walls: Piece[];
  /** The walls across a Bridge where its walled part ends and its open stretches begin, a piece about a metre wide at a time, none over a road on the floor. */
  endWalls: Piece[];
  /** For each stretch, whether it is a Bridge's open one: on columns, the floor running on beneath. */
  open: boolean[];
  /** For each stretch, whether it passes over a road (another, or itself come round again). */
  over: boolean[];
  /** The Barriers along its edges, each where that edge stands high enough to hold a car and no road at its height carries on. */
  barriers: Barrier[];
}

/** Whether a path is off the floor anywhere: up somewhere, or leaning, which lifts an edge. */
const isRaised = (path: Path) => !!path.heights?.some((z) => z > 0) || !!path.tilts;

/**
 * The shares across a slab, from its top (0) to its foot (1), at which a road beneath cuts it: just off the
 * edge, half way and at the foot. A road lies there more than a level below the edge, and the piece is left out.
 */
const CUT_AT = [0.02, 0.5, 1];

const read = (place: Place, path: Path): RaisedRoad => {
  const n = path.points.length;
  const last = path.closed ? n : n - 1;
  const out = (k: number) => widthAt(path, k) / 2 + path.curb;
  // A Bridge has no Bank: a wall straight down from each edge.
  const run = path.bridge ? 0 : BANK_RUN;
  const at = (side: number, foot: boolean) => offsetLine(path, (k) => side * (out(k) + (foot ? run * edgeHigh(path, k, side) : 0)));
  const edgeOf = (side: 1 | -1): Edge => ({ side, line: at(side, false), heights: path.points.map((_, k) => edgeHigh(path, k, side)) });
  const edges: readonly [Edge, Edge] = [edgeOf(1), edgeOf(-1)];
  const open = Array.from({ length: last }, (_, i) => isOpen(path, i));

  const bank: Piece[] = [], walls: Piece[] = [];
  for (const edge of edges) {
    const { side, line: top, heights: z } = edge;
    const foot = at(side, true);
    for (let i = 0; i < last; i++) {
      const j = (i + 1) % n;
      if (open[i] || (z[i]! <= 0 && z[j]! <= 0)) continue;
      const mid = (z[i]! + z[j]!) / 2;
      const cut = CUT_AT.some((share) => {
        const x = (top[i]![0] + top[j]![0]) / 2, y = (top[i]![1] + top[j]![1]) / 2;
        const fx = (foot[i]![0] + foot[j]![0]) / 2, fy = (foot[i]![1] + foot[j]![1]) / 2;
        return roadBelow(place, path, x + (fx - x) * share, y + (fy - y) * share, mid);
      });
      if (cut) continue;
      (path.bridge ? walls : bank).push({
        side,
        top: [[top[i]![0], top[i]![1], z[i]!], [top[j]![0], top[j]![1], z[j]!]],
        foot: [[foot[i]![0], foot[i]![1], 0], [foot[j]![0], foot[j]![1], 0]],
      });
    }
  }

  // Where a Bridge's walled part meets its open stretches, a wall across, under the road, in pieces about a metre
  // wide: a piece over a road on the floor is left out, as the sim lets a car on that road through.
  const endWalls: Piece[] = [];
  if (path.bridge) {
    const left = offsetLine(path, 1);
    for (let i = path.closed ? 0 : 1; i < last; i++) {
      if (open[i] === open[(i - 1 + last) % last]) continue;
      const [x, y] = path.points[i]!;
      const ax = left[i]![0] - x, ay = left[i]![1] - y;
      const count = Math.ceil(2 * out(i));
      const off = (k: number) => -out(i) + (2 * out(i) * k) / count;
      const high = (k: number) => Math.max(0, (path.heights?.[i] ?? 0) + off(k) * (path.tilts?.[i] ?? 0));
      const spot = (k: number, foot: boolean): Spot => [x + ax * off(k), y + ay * off(k), foot ? 0 : high(k)];
      for (let k = 0; k < count; k++) {
        if (roadBelow(place, path, x + ax * off(k + 0.5), y + ay * off(k + 0.5), high(k + 0.5))) continue;
        endWalls.push({ side: 0, top: [spot(k, false), spot(k + 1, false)], foot: [spot(k, true), spot(k + 1, true)] });
      }
    }
  }

  const up = (k: number) => path.heights?.[k] ?? 0;
  const over = Array.from({ length: last }, (_, i) => {
    const j = (i + 1) % n;
    return (up(i) > 0 || up(j) > 0) && roadBelow(place, path, (path.points[i]![0] + path.points[j]![0]) / 2, (path.points[i]![1] + path.points[j]![1]) / 2, (up(i) + up(j)) / 2);
  });

  // The Barriers: each edge where it stands high enough to hold a car (a Bridge's from lower, having no Bank to
  // climb), cut where another road at that height carries on just outside it.
  const from = holdsFrom(path);
  const barriers = edges.flatMap(({ line, heights }): Barrier[] => {
    if (!heights.some((z) => z >= from)) return [];
    const outward = line.map(([px, py], i): Point => [(px - path.points[i]![0]) / out(i), (py - path.points[i]![1]) / out(i)]);
    const keep = line.map(([px, py], i) => heights[i]! >= from && roadsAt(place, path, px + outward[i]![0] * 0.3, py + outward[i]![1] * 0.3, heights[i]!).length === 0);
    // Round a closed road a run through its first point is one piece, and an unbroken one comes back to its start.
    const all = line.map((_, i) => i);
    const kept = keep.every(Boolean) ? [path.closed ? [...all, 0] : all] : runs(all, path.closed, keep);
    return kept.filter((r) => r.length > 1).map((r) => ({ line: r.map((i) => line[i]!), heights: r.map((i) => heights[i]!), outward: r.map((i) => outward[i]!) }));
  });

  return { path, edges, bank, walls, endWalls, open, over, barriers };
};

const cache = new WeakMap<Place, RaisedRoad[]>();

/**
 * Every Raised road on a place, read once and kept: its edges at their own heights, its Bank (or a Bridge's
 * walls) cut where a road passes beneath, a Bridge's open stretches and end walls, which stretches pass over a
 * road, and its Barriers. The 3D look and the plan draw from this; the sim's `heightAt` and `pastBarrier`
 * answer by the same rules (`edgeHigh`, `isOpen`, `holdsFrom`), and `test/raised.test.ts` holds them to it.
 */
export const raisedRoads = (place: Place): RaisedRoad[] => {
  let all = cache.get(place);
  if (!all) cache.set(place, (all = place.paths.filter(isRaised).map((path) => read(place, path))));
  return all;
};

/** Every Raised road's Barriers, for drawing. */
export const barriers = (place: Place): Barrier[] => raisedRoads(place).flatMap((r) => r.barriers);
