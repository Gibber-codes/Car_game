import { describe, expect, it } from "vitest";
import { createSim, readSim, stepSim, type Controls, type Snapshot, type Tuning } from "../src/parts/car/sim";
import { emptyLot, theTrack } from "../src/parts/map/drawn";
import { BARRIER_FROM, BRIDGE_FROM, CLEAR, columns, distanceTo, heightAt, insideWall, pastBarrier, stretches, surfaceAt, widthAt, type Path } from "../src/parts/map/place";
import { barriers } from "../src/parts/map/raised";
import { pathFacts, planOf } from "../src/parts/map/plan";
import { makeTrack } from "../src/parts/map/track";
import tuningJson from "../src/cars/drift-car.json";

// The Stadium as re-laid (DSM-48, decision 0017): what the game drives. The 8 at the first figure 8's
// size, flat on the floor where it crosses itself, each loop rising to its far end and leaning inward
// like a race track's banking. No Ramps. Since DSM-49 it is a bridge: its loops stand on columns, 5 m up
// at their far ends, with the floor open beneath them for a smaller track.
const tuning = tuningJson as Tuning;
const road = (name: string): Path => {
  const path = theTrack.paths.find((p) => p.name === name);
  if (!path) throw new Error(`the Stadium has no "${name}"`);
  return path;
};
/** How far (x, y) is from a road's centreline. */
const offLine = (path: Path, x: number, y: number) => Math.min(...stretches(path).map(([a, b]) => distanceTo(x, y, a, b)));
const TAN10 = Math.tan((10 * Math.PI) / 180);
/** Each of a road's points with the way across it there (to its left, a metre long), its middle's height, its lean and half its width. */
const spots = (path: Path) => {
  const n = path.points.length;
  return path.points.map(([x, y], i) => {
    const a = path.points[(i - 1 + n) % n]!, b = path.points[(i + 1) % n]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return { x, y, ax: -(b[1] - a[1]) / len, ay: (b[0] - a[0]) / len, z: path.heights?.[i] ?? 0, tilt: path.tilts?.[i] ?? 0, half: widthAt(path, i) / 2 + path.curb };
  });
};

describe("the Stadium's 8", () => {
  // Roads drawn on the Map page may run beside it or under it (decision 0020); the 8 stays the first, the main road.
  it("is the first road, 18 m wide and about 160 m end to end", () => {
    expect(theTrack.paths[0]!.name).toBe("the 8");
    const eight = road("the 8");
    expect(eight.closed).toBe(true);
    expect(eight.width).toBe(18);
    expect(eight.widths).toBeUndefined();
    const xs = eight.points.map(([x]) => x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(155);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(165);
  });

  it("crosses itself flat on the floor: no bridge, one level", () => {
    expect(heightAt(theTrack, 0, 0)).toBe(0);
    expect(surfaceAt(theTrack, 0, 0, 0)).toBe("tarmac");
    for (const { x, y, z, tilt } of spots(road("the 8"))) {
      if (Math.hypot(x, y) > 14) continue;
      expect(z).toBe(0);
      expect(tilt).toBe(0);
    }
  });

  it("where its two strands lie on each other they are the same height, to a few centimetres", () => {
    const eight = road("the 8");
    for (const { x, y, ax, ay, half } of spots(eight)) {
      if (Math.hypot(x, y) > 30) continue;
      for (const across of [-(half - 0.2), 0, half - 0.2]) {
        const [px, py] = [x + across * ax, y + across * ay];
        // The top of whatever is there, and what a car on the floor is given: no step between them.
        expect(heightAt(theTrack, px, py) - heightAt(theTrack, px, py, 0), `at ${px.toFixed(0)}, ${py.toFixed(0)}`).toBeLessThan(0.08);
      }
    }
  });

  it("rises to about 5 m at each loop's far end, and leans inward there: the outside edge about 3 m over the inside", () => {
    for (const side of [1, -1]) {
      expect(heightAt(theTrack, side * 80, 0)).toBeCloseTo(5, 1);
      const outer = heightAt(theTrack, side * 88.5, 0), inner = heightAt(theTrack, side * 71.5, 0);
      expect(outer).toBeCloseTo(5 + 8.5 * TAN10, 1);
      expect(inner).toBeCloseTo(5 - 8.5 * TAN10, 1);
      expect(outer - inner).toBeGreaterThan(2.8);
    }
  });

  it("leans no more than 10 degrees, climbs no faster than 1 in 10, and no edge is under the floor", () => {
    const all = spots(road("the 8"));
    all.forEach(({ z, tilt, half }, i) => {
      expect(Math.abs(tilt)).toBeLessThan(TAN10 + 0.002);
      expect(z - half * Math.abs(tilt)).toBeGreaterThanOrEqual(0);
      expect(Math.abs(all[(i + 1) % all.length]!.z - z)).toBeLessThan(0.1);
    });
    // The right loop turns right, so its left edge is up; the left loop the other way.
    expect(all.filter((s) => s.x > 45).every((s) => s.tilt > 0)).toBe(true);
    expect(all.filter((s) => s.x < -45).every((s) => s.tilt < 0)).toBe(true);
  });
});

describe("the Stadium's barriers", () => {
  it("every edge a metre up or more holds a car, pushing it back onto the road", () => {
    let held = 0;
    for (const { x, y, ax, ay, z, tilt, half } of spots(road("the 8")))
      for (const side of [1, -1]) {
        const edge = z + side * half * tilt;
        if (edge < BARRIER_FROM + 0.2) continue;
        for (const past of [0.3, 1.5]) {
          // The car's middle is a couple of metres in from the edge its corner went over.
          const hit = pastBarrier(theTrack, x + side * (half + past) * ax, y + side * (half + past) * ay, edge, [x + side * (half - 2) * ax, y + side * (half - 2) * ay]);
          expect(hit.depth, `at ${x.toFixed(0)}, ${y.toFixed(0)}, ${past} m past`).toBeGreaterThan(past - 0.15);
          expect(hit.depth).toBeLessThan(past + 0.15);
          expect((hit.nx * ax + hit.ny * ay) * side).toBeLessThan(-0.9);
          held++;
        }
      }
    expect(held).toBeGreaterThan(300);
  });

  it("nothing stands on the road: edge to edge, a car at the height the road has there is clear, through the crossing too", () => {
    for (const { x, y, ax, ay, half } of spots(road("the 8")))
      for (const across of [-(half - 0.5), 0, half - 0.5]) {
        const [px, py] = [x + across * ax, y + across * ay];
        expect(pastBarrier(theTrack, px, py, heightAt(theTrack, px, py)).depth, `at ${px.toFixed(0)}, ${py.toFixed(0)}`).toBeLessThan(0);
        expect(surfaceAt(theTrack, px, py, heightAt(theTrack, px, py))).toBe("tarmac");
      }
  });

  it("are drawn round the outside and the inside of each loop, at the edge's own height", () => {
    const drawn = barriers(theTrack);
    expect(drawn).toHaveLength(4);
    for (const b of drawn) {
      expect(b.line.length).toBeGreaterThan(60);
      // A bridge's barrier starts lower than a banked road's: it has no bank beside it.
      b.heights.forEach((z) => expect(z).toBeGreaterThanOrEqual(BRIDGE_FROM));
    }
    // Two outside, two inside: the inside ones are the shorter.
    expect(drawn.filter((b) => b.line.every(([x, y]) => Math.hypot(Math.abs(x) - 45, y) < 30))).toHaveLength(2);
  });
});

describe("the Stadium's bridge (DSM-49)", () => {
  it("stands on columns round the far half of each loop, clear of the floor by 2.5 m or more", () => {
    // Counted on the 8 alone: a road drawn on the floor beneath takes away the columns that would stand on it.
    const posts = columns({ ...theTrack, paths: [road("the 8")] });
    expect(posts.length).toBeGreaterThanOrEqual(10);
    expect(columns(theTrack).length).toBeLessThanOrEqual(posts.length);
    for (const side of [1, -1]) expect(posts.filter((c) => c.x * side > 0).length).toBeGreaterThanOrEqual(5);
    for (const c of posts) {
      expect(Math.abs(c.x)).toBeGreaterThan(45);
      expect(c.top).toBeGreaterThan(CLEAR + 1.5);
      expect(offLine(road("the 8"), c.x, c.y)).toBeLessThan(0.01);
    }
  });

  it("has open floor beneath each loop's far end: a car down there is on concrete, at 0, held by nothing", () => {
    for (const side of [1, -1])
      for (const x of [71, 76, 84, 89, 93]) {
        expect(heightAt(theTrack, side * x, 3, 0)).toBe(0);
        expect(surfaceAt(theTrack, side * x, 3, 0)).toBe("concrete");
        expect(pastBarrier(theTrack, side * x, 3, 0, [side * x, 3]).depth).toBeLessThan(0);
      }
    // And no bank beside it: just outside the road's edge the ground is the floor.
    expect(heightAt(theTrack, 91, 0)).toBe(0);
  });

  it("has no bank anywhere: the floor runs to the foot of its wall, which holds a car on the floor out", () => {
    for (const { x, y, ax, ay, half } of spots(road("the 8")))
      for (const side of [1, -1]) {
        if (Math.hypot(x, y) < 30) continue;
        expect(heightAt(theTrack, x + side * (half + 0.5) * ax, y + side * (half + 0.5) * ay)).toBe(0);
      }
    // Beside the 8 where it is about 2.4 m up, on its climb: half a metre in under its high edge.
    const at = spots(road("the 8")).find((s) => s.x > 30 && s.y > 0 && s.z > 2.2 && s.z < 2.6)!;
    const [px, py] = [at.x + (at.half - 0.5) * at.ax, at.y + (at.half - 0.5) * at.ay];
    const hit = pastBarrier(theTrack, px, py, 0, [px + 3 * at.ax, py + 3 * at.ay]);
    expect(hit.depth).toBeCloseTo(0.5, 1);
    expect(hit.nx * at.ax + hit.ny * at.ay).toBeGreaterThan(0.9);
  });
});

describe("the Stadium's floor", () => {
  it("is concrete inside the outer wall, about 216 m by 128 m, with no grass anywhere", () => {
    const wall = theTrack.wall!;
    expect(wall.rx * 2).toBeGreaterThan(200);
    expect(wall.rx * 2).toBeLessThan(230);
    expect(wall.ry * 2).toBeGreaterThan(120);
    expect(wall.ry * 2).toBeLessThan(140);
    expect(theTrack.ground).toBe("concrete");
    expect(theTrack.grass).toEqual([]);
    for (const path of theTrack.paths) expect(path.grass).toBe(0);
    for (let x = -wall.rx; x <= wall.rx; x += 3)
      for (let y = -wall.ry; y <= wall.ry; y += 3) {
        if (!insideWall(theTrack, x, y)) continue;
        for (const z of [undefined, 0, 2, 4]) expect(surfaceAt(theTrack, x, y, z)).not.toBe("grass");
      }
  });

  it("holds the 8 inside the wall, bank and all", () => {
    for (const { x, y, z, tilt, half } of spots(road("the 8"))) {
      const out = half + 1.5 * (z + half * Math.abs(tilt)) + 2;
      const far = Math.hypot(x, y) || 1;
      expect(insideWall(theTrack, x + (x / far) * out, y + (y / far) * out)).toBe(true);
    }
  });
});

describe("where the car starts", () => {
  it("is on the 8, low down on the straight into the left loop, tarmac under every wheel", () => {
    expect(emptyLot.spawn).toEqual(theTrack.spawn);
    const { x, y } = theTrack.spawn;
    expect(offLine(road("the 8"), x, y)).toBeLessThan(1);
    const snap = readSim(createSim(tuning, theTrack, theTrack.spawn));
    expect(snap.position).toEqual({ x, y });
    expect(snap.height).toBeLessThan(0.5);
    for (const w of ["frontLeft", "frontRight", "rearLeft", "rearRight"] as const) expect(snap.wheels[w].surface).toBe("tarmac");
  });

  it("has the start line across the road, ahead of the car", () => {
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
      expect(offLine(road("the 8"), px, py)).toBeLessThan(road("the 8").width / 2 + 0.01);
    }
  });
});

describe("the Stadium from above (the Map page and the Style guide)", () => {
  const count = (hay: string, needle: string) => hay.split(needle).length - 1;

  it("draws the 8 once, on its columns with no bank: it crosses itself on one level", () => {
    // The 8 alone: where it passes over a road drawn under it, that is a bridge, and rightly drawn as one.
    const alone = { ...theTrack, paths: [road("the 8")] };
    const svg = planOf(alone);
    expect(count(svg, 'data-road="the 8"')).toBe(1);
    expect(count(svg, 'data-bank="the 8" d=""')).toBe(1);
    expect(count(svg, "data-bridge=")).toBe(0);
    expect(count(svg, "data-column")).toBe(columns(alone).length);
  });

  it("the 8's facts say how high it climbs", () => {
    expect(pathFacts(theTrack).find((f) => f.name === "the 8")!.highest).toBeCloseTo(5, 1);
  });
});

describe("driving the Stadium", () => {
  const WHEELS = ["frontLeft", "frontRight", "rearLeft", "rearRight"] as const;
  const idle: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };

  /** The 8's points from the one nearest the spawn, once round and a little further, each with its height. */
  const lap = () => {
    const eight = road("the 8"), n = eight.points.length;
    const { x, y } = theTrack.spawn;
    const from = eight.points.reduce((best, q, k) => (Math.hypot(q[0] - x, q[1] - y) < Math.hypot(eight.points[best]![0] - x, eight.points[best]![1] - y) ? k : best), 0);
    return Array.from({ length: n + 30 }, (_, k) => {
      const i = (from + k) % n;
      return { x: eight.points[i]![0], y: eight.points[i]![1], z: eight.heights?.[i] ?? 0, half: widthAt(eight, i) / 2 };
    });
  };

  /** A Player following `line`: the wheel turned towards a spot 9 m on, the Throttle feathered to hold about 11 m/s. */
  const follow = (line: ReturnType<typeof lap>, most = 240) => {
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

  it("a lap of the 8: always on its road, riding its height with no jump, leaning into each loop, touching nothing", () => {
    const line = lap();
    const shots = follow(line);
    expect(shots.at(-1)!.at).toBeGreaterThanOrEqual(line.length - 3);

    let highest = 0, leftLean = 0, rightLean = 0;
    shots.forEach(({ snap, at }, i) => {
      const here = line[at]!;
      const [before, after] = [line[Math.max(0, at - 1)]!, line[Math.min(line.length - 1, at + 1)]!];
      const off = Math.min(distanceTo(snap.position.x, snap.position.y, [before.x, before.y], [here.x, here.y]), distanceTo(snap.position.x, snap.position.y, [here.x, here.y], [after.x, after.y]));
      expect(off).toBeLessThan(here.half - 1.5);
      // The road's middle is here.z; the car is at most a few metres across a 10 degree lean from it.
      expect(Math.abs(snap.height - here.z)).toBeLessThan(0.3 + off * TAN10);
      for (const w of WHEELS) {
        expect(snap.wheels[w].surface).toBe("tarmac");
        expect(Math.abs(snap.wheels[w].z - snap.height)).toBeLessThan(0.5);
      }
      if (i > 0) expect(Math.abs(snap.height - shots[i - 1]!.snap.height)).toBeLessThan(0.15);
      highest = Math.max(highest, snap.height);
      // How much higher its left wheels are than its right, at each loop's far end.
      const lean = (snap.wheels.frontLeft.z + snap.wheels.rearLeft.z - snap.wheels.frontRight.z - snap.wheels.rearRight.z) / 2;
      if (snap.position.x < -70) leftLean = Math.min(leftLean, lean);
      if (snap.position.x > 70) rightLean = Math.max(rightLean, lean);
      expect(snap.wall.touching).toBe(false);
      expect(snap.wall.impact).toBe(0);
    });
    expect(highest).toBeGreaterThan(4.5);
    expect(highest).toBeLessThan(6.7);
    // The left loop turns left: its right edge is up, so the car's right wheels are. The right loop the other way.
    expect(leftLean).toBeLessThan(-0.2);
    expect(rightLean).toBeGreaterThan(0.2);

    // Through the crossing twice, on the floor both times.
    const passes: number[] = [];
    let inside = false;
    for (const { snap } of shots) {
      const near = Math.hypot(snap.position.x, snap.position.y) < 3;
      if (near && !inside) passes.push(Math.round(snap.height * 10) / 10);
      inside = near;
    }
    expect(passes.length).toBeGreaterThanOrEqual(2);
    for (const z of passes) expect(z).toBeLessThan(0.1);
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

  it("a car driven at the outside of a loop is stopped by the barrier: it stays up on the road", () => {
    for (const side of [1, -1]) {
      const shots = charge({ x: side * 80, y: 0, yaw: side > 0 ? 0 : Math.PI, z: 5 }, 5);
      expect(shots[0]!.height).toBeCloseTo(5, 1);
      expect(Math.max(...shots.map((s) => s.wall.impact))).toBeGreaterThan(1);
      shots.forEach((s, i) => {
        expect(offLine(road("the 8"), s.position.x, s.position.y)).toBeLessThan(9);
        if (i > 0) expect(Math.abs(s.height - shots[i - 1]!.height)).toBeLessThan(0.15);
        expect(s.height).toBeGreaterThan(4.5);
      });
    }
  });

  it("a car driven at the inside of a loop is stopped too: it does not fall off the bridge", () => {
    const shots = charge({ x: 80, y: 0, yaw: Math.PI, z: 5 }, 4);
    expect(Math.max(...shots.map((s) => s.wall.impact))).toBeGreaterThan(1);
    for (const s of shots) {
      expect(s.position.x).toBeGreaterThan(70);
      expect(s.height).toBeGreaterThan(3);
    }
  });

  it("a car on the floor drives under the bridge and out the far side, at 0 all the way, and a column stops it", () => {
    // From the infield of the right loop out under its far end, between two columns.
    const posts = columns(theTrack).filter((c) => c.x > 0).sort((a, b) => Math.abs(a.y) - Math.abs(b.y));
    const gapY = (posts[0]!.y + posts[1]!.y) / 2;
    const through = charge({ x: 60, y: gapY, yaw: 0, z: 0 }, 5);
    expect(through.at(-1)!.position.x).toBeGreaterThan(92);
    for (const s of through) {
      expect(s.height).toBe(0);
      if (s.position.x < 92) expect(s.wall.touching).toBe(false);
    }
    // Straight at a column: it goes no further than the column's face.
    const post = posts[0]!;
    const yaw = Math.atan2(post.y, post.x - 45);
    const into = charge({ x: post.x - 15 * Math.cos(yaw), y: post.y - 15 * Math.sin(yaw), yaw, z: 0 }, 4);
    expect(Math.max(...into.map((s) => s.wall.impact))).toBeGreaterThan(1);
    for (const s of into) expect(Math.hypot(s.position.x - post.x, s.position.y - post.y)).toBeGreaterThan(1.5);
  });
});
