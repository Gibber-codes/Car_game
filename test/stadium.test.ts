import { describe, expect, it } from "vitest";
import { createSim, readSim, stepSim, type Controls, type Snapshot, type Tuning } from "../src/parts/car/sim";
import { emptyLot, theTrack } from "../src/parts/map/drawn";
import { barriers, BARRIER_FROM, distanceTo, groundFor, heightAt, insideWall, pastBarrier, stretches, surfaceAt, widthAt, type Path, type Point } from "../src/parts/map/place";
import { pathFacts, planOf } from "../src/parts/map/plan";
import { makeTrack } from "../src/parts/map/track";
import tuningJson from "../src/tuning.json";

// The Stadium (decision 0015, DSM-43): what the game drives. The 8 raised and crossing itself on a
// bridge, two Ramps down to a concrete floor, and the pit apron the car starts on.
const tuning = tuningJson as Tuning;
const road = (name: string): Path => {
  const path = theTrack.paths.find((p) => p.name === name);
  if (!path) throw new Error(`the Stadium has no "${name}"`);
  return path;
};
/** How far (x, y) is from a road's centreline. */
const offLine = (path: Path, x: number, y: number) => Math.min(...stretches(path).map(([a, b]) => distanceTo(x, y, a, b)));

describe("the Stadium's 8", () => {
  it("is 12 m wide and about 250 m end to end", () => {
    const eight = road("the 8");
    expect(eight.closed).toBe(true);
    expect(eight.width).toBe(12);
    expect(eight.widths).toBeUndefined();
    const xs = eight.points.map(([x]) => x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(245);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(255);
  });

  it("crosses itself on a bridge: at the crossing the floor's answer and the bridge's are both road, about 6 m apart", () => {
    const under = heightAt(theTrack, 0, 0, 0), over = heightAt(theTrack, 0, 0, 6);
    expect(under).toBeCloseTo(0, 1);
    expect(over - under).toBeGreaterThan(5.5);
    expect(over - under).toBeLessThan(6.5);
    expect(surfaceAt(theTrack, 0, 0, under)).toBe("tarmac");
    expect(surfaceAt(theTrack, 0, 0, over)).toBe("tarmac");
    // The top there is the bridge; a car put down with no height given is on the road beneath it.
    expect(heightAt(theTrack, 0, 0)).toBeCloseTo(over, 5);
    expect(groundFor(theTrack, 0, 0)).toBeCloseTo(under, 5);
    expect(groundFor(theTrack, 0, 0, 5)).toBeCloseTo(over, 5);
    // Either side of the bridge a car on the road beneath stays down there, clear under the deck.
    for (const d of [-9, -4, 4, 9]) {
      const [x, y] = [d * Math.cos(0.904), d * Math.sin(0.904)];
      expect(surfaceAt(theTrack, x, y, 0.3)).toBe("tarmac");
      expect(heightAt(theTrack, x, y, 0.3)).toBeLessThan(0.6);
    }
  });

  it("has its banks cut open where it dives under its own bridge", () => {
    const { group } = makeTrack(theTrack);
    // A bank's top is at its road's own height (the tarmac is 2 cm over it). The bridge's, at 6 m: none over the road beneath, plenty beside it.
    const [ux, uy] = [Math.cos(Math.asin(55 / 70)), 55 / 70];
    let over = 0, beside = 0;
    group.traverse((o) => {
      // The bridge's barriers stand on its edges, over the road beneath: they are not its bank.
      if (o.name === "barriers") return;
      const at = (o as unknown as { geometry?: { getAttribute(n: string): { count: number; getX(v: number): number; getY(v: number): number; getZ(v: number): number } | undefined } }).geometry?.getAttribute("position");
      for (let v = 0; at && v < at.count; v++) {
        if (Math.abs(at.getY(v) - 6) > 0.001) continue;
        // The scene's z is the map's -y; the road beneath runs through the crossing along (ux, uy).
        const [x, y] = [at.getX(v), -at.getZ(v)];
        if (Math.hypot(x, y) > 30) continue;
        Math.abs(x * uy - y * ux) < 5 ? over++ : beside++;
      }
    });
    expect(over).toBe(0);
    expect(beside).toBeGreaterThan(20);
  });

  it("crests at the bridge and dips to about 3 m at each loop's far end", () => {
    const eight = road("the 8");
    expect(Math.max(...eight.heights!)).toBeCloseTo(6, 1);
    expect(heightAt(theTrack, 125, 0)).toBeCloseTo(3, 1);
    expect(heightAt(theTrack, -125, 0)).toBeCloseTo(3, 1);
    // Round each loop the road never sinks below that: only the dive under the bridge does.
    eight.points.forEach(([x, y], i) => {
      if (Math.hypot(x, y) > 50) expect(eight.heights![i]).toBeGreaterThan(2.5);
    });
  });

  it("never rises or falls faster than about 1 in 8", () => {
    for (const name of ["the 8", "ramp up", "ramp down"]) {
      const path = road(name);
      stretches(path).forEach(([a, b], i) => {
        const rise = Math.abs(path.heights![(i + 1) % path.points.length]! - path.heights![i]!);
        expect(rise / Math.hypot(b[0] - a[0], b[1] - a[1])).toBeLessThan(0.125);
      });
    }
  });
});

describe("the Stadium's Ramps", () => {
  it("are 8 m roads from the floor up to the 8, level with it where they meet", () => {
    for (const [name, foot, top] of [["ramp up", 0, -1], ["ramp down", -1, 0]] as const) {
      const ramp = road(name);
      expect(ramp.width).toBe(8);
      expect(ramp.heights!.at(foot)).toBe(0);
      const [x, y] = ramp.points.at(top)!;
      expect(ramp.heights!.at(top)).toBeCloseTo(6, 1);
      expect(offLine(road("the 8"), x, y)).toBeLessThan(0.5);
      // Wherever a Ramp's road lies on the 8's (their centrelines under 10 m apart), the two are the same height: no step between them.
      const eight = road("the 8");
      let shared = 0;
      ramp.points.forEach(([px, py], i) => {
        // The 8's nearest point on the bridge's side of it, not the strand that dives under.
        const near = eight.points.map((p, k) => ({ d: Math.hypot(p[0] - px, p[1] - py), z: eight.heights![k]! })).filter((p) => p.z > 4).sort((p, q) => p.d - q.d)[0]!;
        if (near.d > 10) return;
        shared++;
        expect(Math.abs(near.z - ramp.heights![i]!)).toBeLessThan(0.05);
      });
      expect(shared).toBeGreaterThan(15);
    }
  });

  it("climb about 60 m at about 1 in 10", () => {
    for (const name of ["ramp up", "ramp down"]) {
      const ramp = road(name);
      const sloped = stretches(ramp).filter((_, i) => Math.abs(ramp.heights![i + 1]! - ramp.heights![i]!) > 0.01);
      const run = sloped.reduce((sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
      expect(run).toBeGreaterThan(50);
      expect(run).toBeLessThan(70);
    }
  });
});

describe("the Stadium's barriers (DSM-42 on the Stadium)", () => {
  /** Each of a road's points with the way across it there (to its left, a metre long), its height and half its width. */
  const spots = (path: Path) => {
    const n = path.points.length;
    return path.points.map(([x, y], i) => {
      const a = path.points[path.closed ? (i - 1 + n) % n : Math.max(0, i - 1)]!, b = path.points[path.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return { x, y, ax: -(b[1] - a[1]) / len, ay: (b[0] - a[0]) / len, z: path.heights?.[i] ?? 0, half: widthAt(path, i) / 2 + path.curb };
    });
  };
  /** Whether another road at about the height z comes within `within` metres of (x, y): a join, where a barrier opens. */
  const joinNear = (path: Path, x: number, y: number, z: number, within: number) =>
    theTrack.paths.some((o) => o !== path && stretches(o).some(([a, b], j) => Math.abs((o.heights?.[j] ?? 0) - z) <= 1.5 && distanceTo(x, y, a, b) < widthAt(o, j) / 2 + within));
  const RAISED = ["the 8", "ramp up", "ramp down"];

  it("the bridge holds a car up on it at each edge, and is nothing to a car on the road beneath", () => {
    // The bridge runs up and to the left through the crossing; across it is (0.785, 0.619).
    const [ax, ay] = [55 / 70, Math.cos(Math.asin(55 / 70))];
    for (const side of [1, -1]) {
      const edge = pastBarrier(theTrack, side * 6.3 * ax, side * 6.3 * ay, 6);
      expect(edge.depth).toBeCloseTo(0.3, 1);
      expect(edge.nx * side).toBeCloseTo(-ax, 1);
      expect(edge.ny * side).toBeCloseTo(-ay, 1);
      // A car thrown well past it is still held.
      expect(pastBarrier(theTrack, side * 8 * ax, side * 8 * ay, 6).depth).toBeCloseTo(2, 1);
      // Beneath, that spot is the road that dives under: nothing in the way.
      expect(pastBarrier(theTrack, side * 6.3 * ax, side * 6.3 * ay, 0).depth).toBeLessThan(0);
    }
    expect(pastBarrier(theTrack, 0, 0, 6).depth).toBeLessThan(0);
    expect(pastBarrier(theTrack, 0, 0, 0).depth).toBeLessThan(0);
  });

  it("under the bridge the road that dives has a wall each side (a Tunnel's walls)", () => {
    // Across the road beneath is (-0.785, 0.619): 30 cm past its edge, under the deck and in the bridge's bank.
    const [ax, ay] = [-55 / 70, Math.cos(Math.asin(55 / 70))];
    for (const along of [-10, 0, 10])
      for (const side of [1, -1]) {
        const [x, y] = [along * ay + side * 6.3 * ax, -along * ax + side * 6.3 * ay];
        const wall = pastBarrier(theTrack, x, y, heightAt(theTrack, along * ay, -along * ax, 0));
        expect(wall.depth).toBeCloseTo(0.3, 1);
        expect(wall.nx * side).toBeCloseTo(-ax, 1);
        expect(wall.ny * side).toBeCloseTo(-ay, 1);
      }
  });

  it("every raised road holds a car at each edge, wherever it is a metre up or more, pushing it back onto the road", () => {
    let held = 0;
    for (const name of RAISED) {
      const path = road(name);
      for (const { x, y, ax, ay, z, half } of spots(path)) {
        // Clear of the joins: there a car between two roads is put back on the nearer one.
        if (z < BARRIER_FROM + 0.2 || joinNear(path, x, y, z, 12)) continue;
        for (const side of [1, -1])
          for (const past of [0.3, 1.5, 2.5]) {
            const out = half + past;
            const hit = pastBarrier(theTrack, x + side * out * ax, y + side * out * ay, z);
            expect(hit.depth, `${name} at ${x.toFixed(0)}, ${y.toFixed(0)}, ${past} m past`).toBeGreaterThan(past - 0.15);
            expect(hit.depth).toBeLessThan(past + 0.15);
            expect((hit.nx * ax + hit.ny * ay) * side, `${name} at ${x.toFixed(0)}, ${y.toFixed(0)}, ${past} m past`).toBeLessThan(-0.9);
            held++;
          }
      }
    }
    expect(held).toBeGreaterThan(2500);
  });

  it("a car whose middle is on any road up there is never taken for one from outside, at the joins too: its corner is put back, not pushed out", () => {
    for (const name of RAISED) {
      const path = road(name);
      for (const { x, y, ax, ay, z, half } of spots(path)) {
        if (z < BARRIER_FROM + 0.2) continue;
        for (const side of [1, -1])
          for (const past of [0.3, 0.8]) {
            const [cx, cy] = [x + side * (half + past) * ax, y + side * (half + past) * ay];
            // The car's middle is on this road's line; the corner's nearest road may be the other one at a join.
            const hit = pastBarrier(theTrack, cx, cy, z, [x, y]), plain = pastBarrier(theTrack, cx, cy, z);
            expect(hit.depth, `${name} at ${x.toFixed(0)}, ${y.toFixed(0)}, ${past} m past`).toBeCloseTo(plain.depth, 6);
            if (plain.depth > 0) expect(hit.nx * plain.nx + hit.ny * plain.ny, `${name} at ${x.toFixed(0)}, ${y.toFixed(0)}, ${past} m past`).toBeGreaterThan(0.99);
          }
      }
    }
  });

  it("nothing stands on a road: along each one, edge to edge, a car at its height is clear, through the joins and under the bridge", () => {
    for (const path of theTrack.paths)
      for (const { x, y, ax, ay, z, half } of spots(path))
        for (const across of [-(half - 0.5), 0, half - 0.5]) expect(pastBarrier(theTrack, x + across * ax, y + across * ay, z).depth, `${path.name} at ${x.toFixed(0)}, ${y.toFixed(0)}`).toBeLessThan(0);
  });

  it("where a Ramp shares its road with the 8 the way between them is open, both ways", () => {
    for (const name of ["ramp up", "ramp down"]) {
      const ramp = road(name), eight = road("the 8");
      const top = name === "ramp up" ? ramp.points.slice(-20) : ramp.points.slice(0, 20);
      for (const [x, y] of top) {
        // From the Ramp's line across to the 8's nearest point up there, a car at 6 m meets nothing.
        const [ex, ey] = eight.points.map((p, k) => ({ p, d: Math.hypot(p[0] - x, p[1] - y), z: eight.heights![k]! })).filter((o) => o.z > 5).sort((a, b) => a.d - b.d)[0]!.p;
        for (let t = 0; t <= 1; t += 0.1) expect(pastBarrier(theTrack, x + (ex - x) * t, y + (ey - y) * t, 6).depth, `${name} at ${x.toFixed(0)}, ${y.toFixed(0)}`).toBeLessThan(0);
      }
    }
  });

  it("are drawn along every raised edge, at the road's edge where it is, and not across a join", () => {
    const all = barriers(theTrack);
    let length = 0;
    for (const { line, heights, outward } of all) {
      line.forEach(([x, y], k) => {
        expect(heights[k]).toBeGreaterThanOrEqual(BARRIER_FROM);
        // Just outside it there is no road at its height: it never stands across one.
        expect(surfaceAt(theTrack, x + outward[k]![0] * 0.3, y + outward[k]![1] * 0.3, heights[k])).not.toBe("tarmac");
        // And it stands on an edge: half a road's width from that road's line, where the road is at its height.
        const off = (path: Path) => Math.min(...stretches(path).map(([a, b], j) => (Math.abs(path.heights![j]! - heights[k]!) > 0.5 ? Infinity : distanceTo(x, y, a, b))));
        expect(Math.min(...RAISED.map((name) => Math.abs(off(road(name)) - road(name).width / 2)))).toBeLessThan(0.2);
        if (k > 0) length += Math.hypot(x - line[k - 1]![0], y - line[k - 1]![1]);
      });
    }
    // Both edges of the 8 (717 m round, less the dive's foot) and of each Ramp above a metre.
    expect(length).toBeGreaterThan(1450);
    // The bridge's carry on over the road beneath: at 6 m, within 8 m of the crossing.
    expect(all.some(({ line, heights }) => line.some(([x, y], k) => Math.hypot(x, y) < 8 && heights[k]! > 5.9))).toBe(true);
    const { group } = makeTrack(theTrack);
    expect(group.children.some((c) => c.name === "barriers")).toBe(true);
  });
});

describe("the Stadium's floor", () => {
  it("is concrete inside the outer wall, about 320 m by 190 m, with no grass anywhere", () => {
    const wall = theTrack.wall!;
    expect(wall.rx * 2).toBeGreaterThan(300);
    expect(wall.rx * 2).toBeLessThan(340);
    expect(wall.ry * 2).toBeGreaterThan(180);
    expect(wall.ry * 2).toBeLessThan(210);
    expect(theTrack.ground).toBe("concrete");
    expect(theTrack.grass).toEqual([]);
    for (const path of theTrack.paths) expect(path.grass).toBe(0);
    for (let x = -wall.rx; x <= wall.rx; x += 3)
      for (let y = -wall.ry; y <= wall.ry; y += 3) {
        if (!insideWall(theTrack, x, y)) continue;
        for (const z of [undefined, 0, 3, 6]) expect(surfaceAt(theTrack, x, y, z)).not.toBe("grass");
      }
  });

  it("holds every road inside the wall, bank and all", () => {
    for (const path of theTrack.paths)
      path.points.forEach(([x, y], i) => {
        const out = widthAt(path, i) / 2 + 1.5 * (path.heights?.[i] ?? 0) + 2;
        const far = Math.hypot(x, y) || 1;
        expect(insideWall(theTrack, x + (x / far) * out, y + (y / far) * out)).toBe(true);
      });
  });
});

describe("the pit apron", () => {
  const apron = () => road("pit apron");

  it("is concrete on the floor, and the car starts on it facing the Ramp up", () => {
    const { x, y, yaw } = theTrack.spawn;
    expect(emptyLot.spawn).toEqual(theTrack.spawn);
    expect(apron().surface).toBe("concrete");
    expect(apron().heights).toBeUndefined();
    expect(offLine(apron(), x, y)).toBeLessThan(apron().width / 2 - 2);
    expect(surfaceAt(theTrack, x, y)).toBe("concrete");
    expect(heightAt(theTrack, x, y)).toBe(0);
    // The Ramp's foot is straight ahead, 20 to 40 m off.
    const [fx, fy] = road("ramp up").points[0]!;
    const ahead = (fx - x) * Math.cos(yaw) + (fy - y) * Math.sin(yaw), aside = -(fx - x) * Math.sin(yaw) + (fy - y) * Math.cos(yaw);
    expect(ahead).toBeGreaterThan(20);
    expect(ahead).toBeLessThan(40);
    expect(Math.abs(aside)).toBeLessThan(1);
  });

  it("is where a car is put down: Reset car makes the car again at the spawn", () => {
    const snap = readSim(createSim(tuning, theTrack, theTrack.spawn));
    expect(snap.position).toEqual({ x: theTrack.spawn.x, y: theTrack.spawn.y });
    expect(snap.height).toBe(0);
    for (const w of ["frontLeft", "frontRight", "rearLeft", "rearRight"] as const) expect(snap.wheels[w].surface).toBe("concrete");
  });

  it("has the start line across it, ahead of the car", () => {
    const { group } = makeTrack(theTrack);
    group.updateMatrixWorld(true);
    const line = group.children.find((c) => c.name === "start line")!;
    expect(line).toBeDefined();
    const pos = (line as unknown as { geometry: { getAttribute(n: string): { array: ArrayLike<number>; count: number } } }).geometry.getAttribute("position");
    const { x, y, yaw } = theTrack.spawn;
    for (let i = 0; i < pos.count; i++) {
      // The scene's z is the map's -y.
      const [px, py] = [pos.array[i * 3]!, -pos.array[i * 3 + 2]!];
      const ahead = (px - x) * Math.cos(yaw) + (py - y) * Math.sin(yaw);
      expect(ahead).toBeGreaterThan(5);
      expect(offLine(apron(), px, py)).toBeLessThan(apron().width / 2 + 0.01);
    }
  });
});

describe("the Stadium from above (the Map page and the Style guide)", () => {
  const count = (hay: string, needle: string) => hay.split(needle).length - 1;

  it("draws every road once, and the raised ones on their banks: the floor's roads have none", () => {
    const svg = planOf(theTrack);
    for (const path of theTrack.paths) expect(count(svg, `data-road="${path.name}"`), path.name).toBe(1);
    for (const name of ["the 8", "ramp up", "ramp down"]) expect(count(svg, `data-bank="${name}"`), name).toBe(1);
    expect(count(svg, 'data-bank="pit apron"')).toBe(0);
    // A bank lies under the roads, so it shows only beside them.
    expect(svg.indexOf('data-bank="the 8"')).toBeLessThan(svg.indexOf('data-road="pit apron"'));
    expect(svg.indexOf('data-bank="ramp down"')).toBeLessThan(svg.indexOf('data-road="the 8"'));
  });

  it("draws the bridge over the road beneath it, once, at the crossing", () => {
    const svg = planOf(theTrack);
    expect(count(svg, 'data-bridge="the 8"')).toBe(1);
    expect(count(svg, "data-bridge=")).toBe(1);
    expect(svg.indexOf('data-bridge="the 8"')).toBeGreaterThan(svg.lastIndexOf("data-centre="));
    // It is the stretch over the crossing and no more: every corner of it within 20 m of the middle.
    const d = svg.match(/data-bridge="the 8" d="([^"]+)"/)![1]!;
    const spots = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => Math.hypot(+m[1]!, +m[2]!));
    expect(spots.length).toBeGreaterThan(8);
    expect(Math.max(...spots)).toBeLessThan(20);
  });

  it("a flat place is drawn with no banks and no bridges", () => {
    const svg = planOf({ ...theTrack, paths: theTrack.paths.map(({ heights: _, ...p }) => p) });
    expect(count(svg, "data-bank=")).toBe(0);
    expect(count(svg, "data-bridge=")).toBe(0);
  });

  it("each road's facts say how high it climbs", () => {
    const facts = pathFacts(theTrack);
    expect(facts.find((f) => f.name === "the 8")!.highest).toBeCloseTo(6, 1);
    expect(facts.find((f) => f.name === "ramp up")!.highest).toBeCloseTo(6, 1);
    expect(facts.find((f) => f.name === "pit apron")!.highest).toBe(0);
  });
});

describe("driving the Stadium (the plan's finish line, first half)", () => {
  const WHEELS = ["frontLeft", "frontRight", "rearLeft", "rearRight"] as const;
  const idle: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };

  /** A road's points from its point nearest `from` on to its point nearest `to`, round its join if it has one, each with its height. */
  const along = (path: Path, from?: Point, to?: Point, zFrom?: number, zTo?: number) => {
    const n = path.points.length;
    const nearest = (p: Point | undefined, z: number | undefined, fallback: number) =>
      p === undefined
        ? fallback
        : path.points.reduce((best, q, k) => {
            if (z !== undefined && Math.abs((path.heights?.[k] ?? 0) - z) > 1) return best;
            return best < 0 || Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(path.points[best]![0] - p[0], path.points[best]![1] - p[1]) ? k : best;
          }, -1);
    const a = nearest(from, zFrom, 0), b = nearest(to, zTo, n - 1);
    const out: { x: number; y: number; z: number; half: number }[] = [];
    for (let k = a; ; k = (k + 1) % n) {
      out.push({ x: path.points[k]![0], y: path.points[k]![1], z: path.heights?.[k] ?? 0, half: widthAt(path, k) / 2 });
      if (k === b && out.length > 1) break;
    }
    return out;
  };

  /** The drive: the pit apron, the Ramp up, a full lap of the 8 and on over the bridge again, the Ramp down. */
  const route = () => {
    const [up, down, eight] = [road("ramp up"), road("ramp down"), road("the 8")];
    const [joins, leaves] = [up.points.at(-1)!, down.points[0]!];
    const apron = along(road("pit apron"), [theTrack.spawn.x, theTrack.spawn.y]);
    const lap = along(eight, joins, joins, 6, 6);
    return { apron: apron.length, line: [...apron, ...along(up), ...lap, ...along(eight, joins, leaves, 6, 6).slice(1), ...along(down)] };
  };

  /** A Player following `line`: the wheel turned towards a spot 9 m on, the Throttle feathered to hold about 11 m/s. */
  const follow = (line: ReturnType<typeof route>["line"], most = 240) => {
    let sim = createSim(tuning, theTrack, theTrack.spawn);
    let at = 0;
    const shots: { snap: Snapshot; at: number }[] = [{ snap: readSim(sim), at }];
    for (let t = 0; t < most && at < line.length - 3; t += 1 / 60) {
      const snap = shots.at(-1)!.snap;
      const { x, y } = snap.position;
      // On along the line, never back: the 8 passes each spot of its crossing twice.
      while (at < line.length - 1 && Math.hypot(line[at + 1]!.x - x, line[at + 1]!.y - y) <= Math.hypot(line[at]!.x - x, line[at]!.y - y)) at++;
      const aim = line[Math.min(line.length - 1, at + 9)]!;
      let turn = Math.atan2(aim.y - y, aim.x - x) - snap.yaw;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      const controls = { ...idle, steer: Math.max(-1, Math.min(1, turn * 4)), throttle: snap.speed < 11 ? 0.6 : 0, brake: snap.speed > 14 ? 0.5 : 0 };
      sim = stepSim(sim, controls, 1 / 60);
      shots.push({ snap: readSim(sim), at });
    }
    return shots;
  };

  it("from the pit a car goes up the Ramp, laps the 8 over the bridge and under it, and comes down the other Ramp: always on road, its height never jumping", () => {
    const { apron, line } = route();
    const shots = follow(line);
    // It reached the foot of the Ramp down, on the floor.
    const last = shots.at(-1)!;
    expect(last.at).toBeGreaterThanOrEqual(line.length - 3);
    expect(last.snap.height).toBeLessThan(0.5);

    let highest = 0;
    shots.forEach(({ snap, at }, i) => {
      const here = line[at]!;
      // On the road it is following, at that road's height, wheels and all.
      const [before, after] = [line[Math.max(0, at - 1)]!, line[Math.min(line.length - 1, at + 1)]!];
      const off = Math.min(distanceTo(snap.position.x, snap.position.y, [before.x, before.y], [here.x, here.y]), distanceTo(snap.position.x, snap.position.y, [here.x, here.y], [after.x, after.y]));
      expect(off).toBeLessThan(here.half - 1.5);
      expect(Math.abs(snap.height - here.z)).toBeLessThan(0.3);
      for (const w of WHEELS) {
        // Concrete on the apron, tarmac from the Ramp's foot on (its road reaches a few metres back over the apron).
        if (at < apron - 7) expect(snap.wheels[w].surface).toBe("concrete");
        else if (at > apron + 7) expect(snap.wheels[w].surface).toBe("tarmac");
        else expect(snap.wheels[w].surface).not.toBe("grass");
        expect(Math.abs(snap.wheels[w].z - snap.height)).toBeLessThan(0.5);
      }
      if (i > 0) expect(Math.abs(snap.height - shots[i - 1]!.snap.height)).toBeLessThan(0.15);
      highest = Math.max(highest, snap.height);
    });
    expect(highest).toBeCloseTo(6, 1);
    // Never inside a barrier: not the bridge's, a Ramp's, the join's or the Tunnel's walls.
    for (const { snap } of shots) {
      expect(snap.wall.touching).toBe(false);
      expect(snap.wall.impact).toBe(0);
    }

    // At the crossing: over the bridge, round a loop, under it, round the other, and over it again.
    const passes: number[] = [];
    let inside = false;
    for (const { snap } of shots) {
      const near = Math.hypot(snap.position.x, snap.position.y) < 3;
      if (near && !inside) passes.push(Math.round(snap.height));
      inside = near;
    }
    expect(passes).toEqual([6, 0, 6]);
  });

  /** A car put down at `from` and driven straight, Throttle down, for `seconds`. */
  const charge = (from: { x: number; y: number; yaw: number; z: number }, seconds: number) => {
    let sim = createSim(tuning, theTrack, from);
    const shots = [readSim(sim)];
    for (let t = 0; t < seconds; t += 1 / 60) {
      sim = stepSim(sim, { ...idle, throttle: 0.8 }, 1 / 60);
      shots.push(readSim(sim));
    }
    return shots;
  };

  it("a car driven at a raised edge is stopped by the barrier: it stays up on its road", () => {
    const [eight, up] = [road("the 8"), road("ramp up")];
    const mid = Math.floor(up.points.length / 2);
    const starts = [
      // Off the far end of the right loop, 3 m up, out towards the wall and in towards the infield.
      { path: eight, x: 125, y: 0, yaw: 0, z: 3 },
      { path: eight, x: 125, y: 0, yaw: Math.PI, z: 3 },
      // Across the bridge at the crossing, each way: the road beneath is 6 m down.
      { path: eight, x: 0, y: 0, yaw: Math.atan2(Math.cos(Math.asin(55 / 70)), 55 / 70), z: 6 },
      { path: eight, x: 0, y: 0, yaw: Math.atan2(Math.cos(Math.asin(55 / 70)), 55 / 70) + Math.PI, z: 6 },
      // Half way up the Ramp, at each edge.
      ...[Math.PI / 2, -Math.PI / 2].map((turn) => {
        const [[ax, ay], [bx, by]] = [up.points[mid - 1]!, up.points[mid + 1]!];
        return { path: up, x: up.points[mid]![0], y: up.points[mid]![1], yaw: Math.atan2(by - ay, bx - ax) + turn, z: up.heights![mid]! };
      }),
    ];
    for (const { path, ...from } of starts) {
      const shots = charge(from, 5);
      const what = `${path.name} from ${from.x.toFixed(0)}, ${from.y.toFixed(0)} heading ${from.yaw.toFixed(2)}`;
      expect(shots[0]!.height, what).toBeCloseTo(from.z, 1);
      expect(Math.max(...shots.map((s) => s.wall.impact)), what).toBeGreaterThan(1);
      shots.forEach((s, i) => {
        // Its middle never reaches the edge, and it neither drops down the bank nor falls to the road beneath.
        expect(offLine(path, s.position.x, s.position.y), what).toBeLessThan(widthAt(path, 0) / 2);
        if (i > 0) expect(Math.abs(s.height - shots[i - 1]!.height), what).toBeLessThan(0.15);
        expect(Math.abs(s.height - from.z), what).toBeLessThan(1);
      });
    }
  });
});
