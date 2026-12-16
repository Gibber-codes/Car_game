import { describe, expect, it } from "vitest";
import { emptyLot, theTrack, withRoads } from "../src/parts/map/drawn";
import { heightAt, type Place } from "../src/parts/map/place";
import { raisedRoads, type Piece, type RaisedRoad } from "../src/parts/map/raised";
import { parseRoads, type Road } from "../src/parts/map/roads";
import { planOf } from "../src/parts/map/plan";

// One reading of a Raised road (DSM-52): its edges, its Bank, a Bridge's walls and where a road beneath cuts
// them, worked out once, for the 3D look and the plan to draw and for the sim to agree with.
const field: Place = { paths: [], grassGrip: 0.55, cones: [], wall: { x: 0, y: 0, rx: 150, ry: 100 }, ground: "concrete", spawn: { x: 0, y: 0, yaw: 0 } };
const TAN10 = Math.tan((10 * Math.PI) / 180);
/** 18 m wide, east along y = 0, 3 m up, its left (north) edge up 10°. */
const leaning: Road = { name: "leaning", kind: "asphalt", width: 18, through: [[-60, 0, { z: 3, t: 10 }], [0, 0, { z: 3, t: 10 }], [60, 0, { z: 3, t: 10 }]] };
/** 12 m wide, north along x = 0, 6 m up, over a lane on the floor along y = 0. */
const flyover: Road = { name: "flyover", kind: "asphalt", width: 12, through: [[0, -60, { z: 6 }], [0, 0, { z: 6 }], [0, 60, { z: 6 }]] };
const lane: Road = { name: "lane", kind: "concrete", width: 8, through: [[-60, 0], [60, 0]] };
/** A Bridge 5 m up at its west end, coming down to the floor at its east. */
const ramp: Road = { name: "ramp", kind: "asphalt", bridge: true, through: [[-60, 0, { z: 5 }], [0, 0, { z: 5 }], [60, 0, { z: 0 }]] };

const one = (place: Place, name: string): RaisedRoad => {
  const road = raisedRoads(place).find((r) => r.path.name === name);
  if (!road) throw new Error(`no raised road "${name}"`);
  return road;
};
/** How far out from y = 0 a piece's foot is, at its middle. */
const footOut = (p: Piece) => Math.abs((p.foot[0][1] + p.foot[1][1]) / 2);

describe("a Raised road, read once (DSM-52)", () => {
  it("is every road off the floor somewhere along it, and no road on the floor", () => {
    const place = withRoads(field, parseRoads([leaning, lane, flyover]));
    expect(raisedRoads(place).map((r) => r.path.name).sort()).toEqual(["flyover", "leaning"]);
    expect(raisedRoads(field)).toEqual([]);
  });

  it("is worked out once for a place and kept", () => {
    const place = withRoads(field, parseRoads([leaning]));
    expect(raisedRoads(place)).toBe(raisedRoads(place));
  });

  it("has each edge at its own height: on a road that leans, the left is up and the right down", () => {
    const { edges } = one(withRoads(field, parseRoads([leaning])), "leaning");
    const [left, right] = edges;
    const mid = Math.floor(left.heights.length / 2);
    expect(left.side).toBe(1);
    expect(left.line[mid]![1]).toBeCloseTo(9, 3);
    expect(left.heights[mid]).toBeCloseTo(3 + 9 * TAN10, 3);
    expect(right.line[mid]![1]).toBeCloseTo(-9, 3);
    expect(right.heights[mid]).toBeCloseTo(3 - 9 * TAN10, 3);
  });

  it("runs its Bank out further on the high side, BANK_RUN for each metre its edge stands", () => {
    const { bank } = one(withRoads(field, parseRoads([leaning])), "leaning");
    const high = bank.filter((p) => p.side === 1), low = bank.filter((p) => p.side === -1);
    expect(high.length).toBeGreaterThan(0);
    expect(low.length).toBe(high.length);
    const mid = (ps: Piece[]) => ps[Math.floor(ps.length / 2)]!;
    expect(footOut(mid(high))).toBeCloseTo(9 + 1.5 * (3 + 9 * TAN10), 2);
    expect(footOut(mid(low))).toBeCloseTo(9 + 1.5 * (3 - 9 * TAN10), 2);
    for (const p of bank) expect(p.foot[0][2]).toBe(0);
  });

  it("agrees with the ground the car drives on: half way down its Bank, heightAt is half the edge's height", () => {
    for (const roads of [[leaning], [flyover]]) {
      const place = withRoads(field, parseRoads(roads));
      for (const { bank } of raisedRoads(place))
        for (const p of bank.filter((_, i) => i % 7 === 3)) {
          const top = [(p.top[0][0] + p.top[1][0]) / 2, (p.top[0][1] + p.top[1][1]) / 2, (p.top[0][2] + p.top[1][2]) / 2];
          const foot = [(p.foot[0][0] + p.foot[1][0]) / 2, (p.foot[0][1] + p.foot[1][1]) / 2];
          expect(heightAt(place, (top[0]! + foot[0]!) / 2, (top[1]! + foot[1]!) / 2)).toBeCloseTo(top[2]! / 2, 1);
        }
    }
  });

  it("is cut where a road on the floor passes beneath it, and whole beside it", () => {
    const { bank } = one(withRoads(field, parseRoads([flyover, lane])), "flyover");
    const nearLane = bank.filter((p) => Math.abs(p.top[0][1] + p.top[1][1]) / 2 < 3);
    const away = bank.filter((p) => Math.abs(p.top[0][1] + p.top[1][1]) / 2 > 20);
    expect(nearLane).toEqual([]);
    expect(away.length).toBeGreaterThan(0);
    expect(one(withRoads(field, parseRoads([flyover])), "flyover").bank.length).toBeGreaterThan(bank.length);
  });

  it("knows which of its stretches pass over a road", () => {
    const { over } = one(withRoads(field, parseRoads([flyover, lane])), "flyover");
    expect(over.some(Boolean)).toBe(true);
    expect(over.filter(Boolean).length).toBeLessThan(over.length / 4);
    expect(one(withRoads(field, parseRoads([flyover])), "flyover").over.some(Boolean)).toBe(false);
  });

  it("as a Bridge has no Bank: walls straight down from its edges where it is low, open stretches where it is high, and a wall across where they meet", () => {
    const r = one(withRoads(field, parseRoads([ramp])), "ramp");
    expect(r.bank).toEqual([]);
    expect(r.open.some(Boolean) && !r.open.every(Boolean)).toBe(true);
    expect(r.walls.length).toBeGreaterThan(0);
    for (const w of r.walls) {
      expect(w.foot[0][0]).toBeCloseTo(w.top[0][0], 6);
      expect(w.foot[0][1]).toBeCloseTo(w.top[0][1], 6);
      expect(w.foot[0][2]).toBe(0);
    }
    // One wall across, made of pieces from edge to edge (~19 m with the curbs), at the last open stretch.
    expect(r.endWalls.length).toBeGreaterThanOrEqual(18);
    const xs = r.endWalls.map((p) => p.top[0][0]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(0.5);
  });

  it("leaves out the piece of a Bridge's end wall over a road on the floor, as the sim lets a car on it through", () => {
    const alone = one(withRoads(field, parseRoads([ramp])), "ramp").endWalls;
    const x = alone[0]!.top[0][0];
    // Along beneath the Bridge's middle, through its end wall.
    const under: Road = { name: "under", kind: "concrete", width: 6, through: [[x - 20, 0], [x + 20, 0]] };
    const crossed = one(withRoads(field, parseRoads([ramp, under])), "ramp").endWalls;
    expect(crossed.length).toBeLessThan(alone.length);
    expect(crossed.length).toBeGreaterThan(0);
  });

  it("has its Barriers along the edges that stand BARRIER_FROM or more, cut where another road at that height carries on", () => {
    const r = one(withRoads(field, parseRoads([leaning])), "leaning");
    expect(r.barriers.length).toBe(2);
    expect(r.barriers.every((b) => b.heights.every((h) => h >= 1))).toBe(true);
  });

  it("reads the Stadium's 8 as a Bridge: open stretches round each loop's far end, its walls where it is low, no Bank", () => {
    const r = one(theTrack, "the 8");
    expect(r.bank).toEqual([]);
    expect(r.open.some(Boolean)).toBe(true);
    expect(r.walls.length).toBeGreaterThan(0);
    expect(r.endWalls.length).toBeGreaterThan(0);
    expect(raisedRoads(emptyLot)).toEqual([]);
  });
});

describe("the plan draws a Raised road as the 3D look does (DSM-52)", () => {
  it("shades a leaning road's Bank wider on its high side", () => {
    const svg = planOf(withRoads(field, parseRoads([leaning])));
    const d = svg.match(/data-bank="leaning" d="([^"]*)"/)![1]!;
    const ys = [...d.matchAll(/-?[\d.]+,(-?[\d.]+)/g)].map((m) => -Number(m[1]));
    expect(Math.max(...ys)).toBeCloseTo(9 + 1.5 * (3 + 9 * TAN10), 1);
    expect(Math.min(...ys)).toBeCloseTo(-(9 + 1.5 * (3 - 9 * TAN10)), 1);
  });

  it("leaves the Bank open where a road passes beneath", () => {
    const d = (roads: Road[]) => planOf(withRoads(field, parseRoads(roads))).match(/data-bank="flyover" d="([^"]*)"/)![1]!;
    expect(d([flyover, lane]).length).toBeLessThan(d([flyover]).length);
  });

  it("draws a Bridge's walls as lines, not as a Bank", () => {
    const svg = planOf(withRoads(field, parseRoads([ramp])));
    expect(svg).toContain('data-bank="ramp" d=""');
    expect(svg).toMatch(/data-side-wall="ramp" d="M/);
  });
});
