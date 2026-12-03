import { DoubleSide, InstancedMesh, Vector3, type Mesh } from "three";
import { describe, expect, it } from "vitest";
import { figureEight, type Place } from "../src/parts/map/place";
import { createSim, readSim, stepSim } from "../src/parts/car/sim";
import tuning from "../src/tuning.json";
import { createScene, MAX_TURN_PER_FRAME } from "../src/view/scene";
import { BARRIER_HIGH, makeTrack, tyreStacks } from "../src/parts/map/track";

/** A real snapshot of a car standing at (x, y) facing yaw. */
const at = (x: number, y: number, yaw: number) => readSim(createSim(tuning, figureEight, { x, y, yaw, speed: 10 }));

/** Where a point lands across the screen: -1 the left edge, +1 the right. It must be in front of the camera and on screen. */
const screenX = (view: ReturnType<typeof createScene>, p: Vector3) => {
  const ndc = p.clone().project(view.camera);
  expect(Math.abs(ndc.x), "on screen across").toBeLessThan(1);
  expect(Math.abs(ndc.y), "on screen up and down").toBeLessThan(1);
  expect(Math.abs(ndc.z), "in front of the camera").toBeLessThan(1);
  return ndc.x;
};

describe("the 3D view", () => {
  it("a Cone ahead and to the car's left is drawn on the left of the screen", () => {
    const view = createScene({ ...figureEight, cones: [{ x: 15, y: 3 }] }, 16 / 9, tuning.car);
    view.update(at(0, 0, 0), 0);
    const cone = view.cones[0]!.getWorldPosition(new Vector3());
    expect(screenX(view, cone)).toBeLessThan(-0.05);
  });

  it("a car turning left is drawn with its nose swinging to the left", () => {
    const view = createScene(figureEight, 16 / 9, tuning.car);
    view.update(at(0, 0, 0), 0);
    view.update(at(0, 0, 0.4), 1 / 60);
    const nose = view.car.localToWorld(new Vector3(2, 0, 0));
    expect(screenX(view, nose)).toBeLessThan(-0.02);
  });

  it("the body leans on its springs: away from a turn, back under Throttle, forward under Brake (decision 0012)", () => {
    const view = createScene(figureEight, 16 / 9, tuning.car);
    // Where a point on the body is drawn, in the car's own frame (x forward, y up, z to its right).
    const drawn = (accel: { forward: number; left: number }, p: Vector3) => {
      view.update({ ...at(0, 0, 0), accel }, 0);
      return view.car.worldToLocal(view.body.localToWorld(p.clone()));
    };
    const roof = new Vector3(0, 1.4, 0), nose = new Vector3(2, 0.6, 0);
    expect(drawn({ forward: 0, left: 0 }, roof).z).toBeCloseTo(0);
    // Turning left at about 0.9 g the roof leans out to the right.
    expect(drawn({ forward: 0, left: 9 }, roof).z).toBeGreaterThan(0.05);
    expect(drawn({ forward: 6, left: 0 }, nose).y).toBeGreaterThan(nose.y + 0.025);
    expect(drawn({ forward: -8, left: 0 }, nose).y).toBeLessThan(nose.y - 0.03);
  });

  it("the Chase cam turns the short way when the car's heading wraps past half a turn", () => {
    const view = createScene(figureEight, 16 / 9, tuning.car);
    view.update(at(0, 0, 3.1), 0);
    const before = view.camera.position.clone();
    view.update(at(0, 0, -3.1), 1 / 60);
    expect(view.camera.position.distanceTo(before)).toBeLessThan(0.5);
  });

  /** A car at the origin with its nose at `yaw`, sliding at 15 m/s along heading 0 (east), as in a Drift. */
  const sliding = (yaw: number, speed = 15) => {
    const snap = at(0, 0, yaw);
    return { ...snap, speed, velocity: { forward: speed * Math.cos(yaw), left: -speed * Math.sin(yaw) } };
  };
  /** Runs the Chase cam for two seconds at 60 frames a second on one snapshot. */
  const settle = (view: ReturnType<typeof createScene>, snap: ReturnType<typeof at>) => {
    view.update(snap, 0);
    for (let i = 0; i < 120; i++) view.update(snap, 1 / 60);
  };

  it("in a Drift the Chase cam settles behind where the car is going, not where its nose points, the car still in frame", () => {
    const view = createScene(figureEight, 16 / 9, tuning.car);
    // Nose 35° left of the way it slides: the camera looks down the road (east), not off to the left.
    settle(view, sliding(0.6));
    const behind = view.camera.position;
    expect(behind.x).toBeLessThan(-5);
    // Most of the way round to straight behind the travel (z 0); the old cam sat behind the nose, at z +3.7.
    expect(Math.abs(behind.z)).toBeLessThan(1.2);
    expect(Math.abs(screenX(view, view.car.getWorldPosition(new Vector3())))).toBeLessThan(0.1);
    // So the nose, angled into the turn, is drawn left of the car.
    expect(screenX(view, view.car.localToWorld(new Vector3(2, 0, 0)))).toBeLessThan(-0.05);
  });

  it("the Chase cam swings at most part way round in a spin, and stays behind the nose in reverse and at a crawl", () => {
    const behindNose = (snap: ReturnType<typeof at>, yaw: number) => {
      const view = createScene(figureEight, 16 / 9, tuning.car);
      settle(view, snap);
      const p = view.camera.position;
      // The camera's bearing off straight behind the nose (three.js -z is the sim's +y), in (-π, π].
      const off = Math.atan2(p.z, -p.x) - yaw;
      return Math.atan2(Math.sin(off), Math.cos(off));
    };
    // A car sliding backwards (nose 150° off its travel) is not filmed from in front.
    expect(Math.abs(behindNose(sliding(2.6), 2.6))).toBeLessThan(1.1);
    // Reversing, and creeping sideways, the camera stays behind the nose.
    const reversing = { ...at(0, 0, 0), speed: 3, velocity: { forward: -3, left: 0 } };
    expect(Math.abs(behindNose(reversing, 0))).toBeLessThan(0.05);
    expect(Math.abs(behindNose(sliding(0.6, 1), 0.6))).toBeLessThan(0.05);
  });
});

describe("the tyre wall", () => {
  it("is drawn as one instanced mesh, a stack of tyres in each instance, the stacks all round the oval just outside its face", () => {
    const view = createScene(figureEight, 16 / 9, tuning.car);
    const walls: InstancedMesh[] = [];
    view.scene.traverse((o) => o instanceof InstancedMesh && walls.push(o));
    expect(walls).toHaveLength(1);
    const wall = figureEight.wall!;
    const stacks = tyreStacks(wall);
    expect(walls[0]!.count).toBe(stacks.length);
    for (const [x, y] of stacks) {
      const out = Math.hypot((x - wall.x) / wall.rx, (y - wall.y) / wall.ry);
      expect(out).toBeGreaterThan(1);
      expect(out).toBeLessThan(1.01);
    }
    // No gap wider than two tyres anywhere round it.
    for (let i = 0; i < stacks.length; i++) {
      const [a, b] = [stacks[i]!, stacks[(i + 1) % stacks.length]!];
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(1.4);
    }
  });
});

describe("the car", () => {
  /** A snapshot with the Player's wheel turned to `steer` (-1..1, +1 left). */
  const steered = (steer: number) => {
    const snap = at(0, 0, 0);
    return { ...snap, driven: { ...snap.driven, steer } };
  };

  it("has four wheels, the fronts ahead of the rears and the lefts on its left", () => {
    const view = createScene(figureEight, 16 / 9, tuning.car);
    view.update(at(0, 0, 0), 0);
    const where = (name: keyof typeof view.wheels) => view.car.worldToLocal(view.wheels[name].pivot.getWorldPosition(new Vector3()));
    expect(Object.keys(view.wheels)).toHaveLength(4);
    expect(where("frontLeft").x).toBeGreaterThan(where("rearLeft").x);
    // three.js's -z is the simulation's +y, the car's left.
    expect(where("frontLeft").z).toBeLessThan(where("frontRight").z);
    expect(where("rearLeft").z).toBeLessThan(where("rearRight").z);
  });

  it("turns its front wheels with the steer, left for left, and never the rears", () => {
    const view = createScene(figureEight, 16 / 9, tuning.car);
    view.update(steered(1), 1 / 60);
    expect(view.wheels.frontLeft.pivot.rotation.y).toBeGreaterThan(0.2);
    expect(view.wheels.frontRight.pivot.rotation.y).toBeGreaterThan(0.2);
    expect(view.wheels.rearLeft.pivot.rotation.y).toBe(0);
    view.update(steered(-1), 1 / 60);
    expect(view.wheels.frontLeft.pivot.rotation.y).toBeLessThan(-0.2);
  });

  it("spins each wheel by its own spin from the simulation, rolling forward", () => {
    const view = createScene(figureEight, 16 / 9, tuning.car);
    const snap = at(0, 0, 0);
    const before = view.wheels.rearLeft.spinner.rotation.z;
    view.update(snap, 0.01);
    const turned = view.wheels.rearLeft.spinner.rotation.z - before;
    // Forward spin rolls the wheel's top towards the nose (+x), a turn of -z about the axle.
    expect(turned).toBeCloseTo(-snap.wheels.rearLeft.spin * 0.01, 6);
    expect(turned).toBeLessThan(0);
  });

  it("draws a wheel spinning too fast to follow at under a quarter turn a frame, still rolling forward", () => {
    const view = createScene(figureEight, 16 / 9, tuning.car);
    const snap = at(0, 0, 0);
    const fast = { ...snap, wheels: { ...snap.wheels, rearLeft: { ...snap.wheels.rearLeft, spin: 400 } } };
    const before = view.wheels.rearLeft.spinner.rotation.z;
    view.update(fast, 1 / 60);
    const turned = view.wheels.rearLeft.spinner.rotation.z - before;
    expect(turned).toBe(-MAX_TURN_PER_FRAME);
    expect(MAX_TURN_PER_FRAME).toBeLessThan(Math.PI / 2);
  });
});

describe("a raised road in the 3D view (DSM-39)", () => {
  const idle = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };
  const xs = Array.from({ length: 201 }, (_, i) => -100 + i);
  const road = (heights: number[]): Place => ({
    paths: [{ name: "raised", points: xs.map((x) => [x, 0] as const), heights, closed: false, width: 40, curb: 0, grass: 0 }],
    grassGrip: 0.55,
    cones: [],
    spawn: { x: 0, y: 0, yaw: 0 },
  });
  /** 3 m up all the way along, and a ramp climbing 1 m in 10 from x = 0. */
  const plateau = road(xs.map(() => 3));
  const ramp = road(xs.map((x) => Math.max(0, x / 10)));

  it("the car and the Chase cam are drawn at the road's height", () => {
    const view = createScene(plateau, 16 / 9, tuning.car);
    view.update(readSim(createSim(tuning, plateau, { x: 0, y: 0, yaw: 0, speed: 10 })), 0);
    expect(view.car.position.y).toBeCloseTo(3, 2);
    expect(view.camera.position.y).toBeCloseTo(3 + tuning.chase.height, 2);
    // Looking at the car, not down at the ground 3 m below it.
    expect(screenX(view, view.car.getWorldPosition(new Vector3()))).toBeCloseTo(0, 1);
  });

  it("on a slope the car is pitched with the road: nose up climbing, and level on the flat", () => {
    const view = createScene(ramp, 16 / 9, tuning.car);
    const noseOverTail = (x: number) => {
      view.update({ ...readSim(createSim(tuning, ramp, { x, y: 0, yaw: 0 })), accel: { forward: 0, left: 0 } }, 0);
      return view.car.localToWorld(new Vector3(1, 0, 0)).y - view.car.localToWorld(new Vector3(-1, 0, 0)).y;
    };
    // 1 in 10 over the 2 m between the two points.
    expect(noseOverTail(40)).toBeCloseTo(0.2, 1);
    expect(noseOverTail(-40)).toBeCloseTo(0, 5);
  });

  it("a raised road has a concrete barrier standing along each edge, and a road on the ground has none (DSM-42)", () => {
    const walls = makeTrack(plateau).group.getObjectByName("barriers") as Mesh;
    const at = walls.geometry.getAttribute("position");
    const tops = Array.from({ length: at.count }, (_, v) => v).filter((v) => at.getY(v) > 3.5);
    // Its top is `BARRIER_HIGH` over the road, 3 m up, and it stands from the road's 20 m edge outward, on both sides.
    expect(tops.length).toBeGreaterThan(100);
    for (const v of tops) {
      expect(at.getY(v)).toBeCloseTo(3 + BARRIER_HIGH, 3);
      expect(Math.abs(at.getZ(v))).toBeGreaterThanOrEqual(20 - 1e-6);
      expect(Math.abs(at.getZ(v))).toBeLessThan(20.5);
    }
    expect(tops.some((v) => at.getZ(v) > 0) && tops.some((v) => at.getZ(v) < 0)).toBe(true);
    expect(makeTrack(figureEight).group.getObjectByName("barriers")).toBeUndefined();
  });

  it("the road's surface is laid at its height, with a bank down to the ground beside it", () => {
    const { group } = makeTrack(plateau);
    const ys: number[] = [];
    group.traverse((o) => {
      const at = (o as Mesh).geometry?.getAttribute("position");
      for (let v = 0; at && v < at.count; v++) if (Math.abs(at.getX(v)) < 50 && Math.abs(at.getZ(v)) < 30) ys.push(at.getY(v));
    });
    // Tarmac just over 3 m, nothing of the road left on the ground, and a bank's foot 4.5 m out from its 20 m edge.
    expect(ys.some((y) => Math.abs(y - 3.02) < 0.001)).toBe(true);
    expect(ys.some((y) => Math.abs(y - 0.02) < 0.001)).toBe(false);
    let foot = 0;
    group.traverse((o) => {
      const at = (o as Mesh).geometry?.getAttribute("position");
      for (let v = 0; at && v < at.count; v++) if (Math.abs(at.getX(v)) < 50 && at.getY(v) < 0.1 && Math.abs(Math.abs(at.getZ(v)) - 24.5) < 0.01) foot++;
    });
    expect(foot).toBeGreaterThan(0);
  });

  it("where a lane passes under a raised road, the bank is cut open for it and the road above is seen from beneath (DSM-40)", () => {
    const ys = Array.from({ length: 121 }, (_, i) => -60 + i);
    const crossing: Place = {
      paths: [
        { name: "lane", points: xs.map((x) => [x, 0] as const), closed: false, width: 8, curb: 0, grass: 0, surface: "concrete" },
        { name: "flyover", points: ys.map((y) => [0, y] as const), heights: ys.map(() => 6), closed: false, width: 12, curb: 0, grass: 0 },
      ],
      grassGrip: 0.55,
      cones: [],
      spawn: { x: 0, y: 0, yaw: 0 },
    };
    const { group } = makeTrack(crossing);
    // A bank's top is at the road's own 6 m (the tarmac is 2 cm over it): none of it over the lane (4 m either side of y = 0), plenty beside it.
    let over = 0, beside = 0;
    let deckSide = -1;
    group.traverse((o) => {
      const mesh = o as Mesh;
      // The barriers stand on the road's edge at 6 m too, and carry on over the lane: they are not bank.
      if (mesh.name === "barriers") return;
      const at = mesh.geometry?.getAttribute("position");
      for (let v = 0; at && v < at.count; v++) {
        if (Math.abs(at.getY(v) - 6.02) < 0.001) deckSide = (mesh.material as { side: number }).side;
        if (Math.abs(at.getY(v) - 6) > 0.001) continue;
        Math.abs(at.getZ(v)) < 3.9 ? over++ : beside++;
      }
    });
    expect(over).toBe(0);
    expect(beside).toBeGreaterThan(0);
    expect(deckSide).toBe(DoubleSide);
  });

  it("Tyre marks and Tyre smoke are left at the road's height", () => {
    const view = createScene(plateau, 16 / 9, tuning.car);
    let sim = createSim(tuning, plateau, { x: -60, y: 0, yaw: 0, speed: 20 });
    view.update(readSim(sim), 0);
    for (let i = 0; i < 60; i++) {
      sim = stepSim(sim, { ...idle, steer: 1, handbrake: 1 }, 1 / 60);
      view.update(readSim(sim), 1 / 60);
    }
    const seen = view.effects.seen();
    expect(seen.marks).toBeGreaterThan(10);
    const marks = view.effects.marks.geometry.getAttribute("position");
    for (let v = 0; v < seen.marks * 4; v++) {
      expect(marks.getY(v)).toBeGreaterThan(3.03);
      expect(marks.getY(v)).toBeLessThan(3.06);
    }
    expect(seen.smoke).toBeGreaterThan(5);
    const puffs = view.effects.smoke.geometry.getAttribute("position");
    // A puff is a square turned to the camera, its middle held high enough that only its thin rim dips under the road.
    let low = 0, high = 0;
    for (let v = 0; v < puffs.count; v++) puffs.getY(v) === 0 ? 0 : puffs.getY(v) < 2.5 ? low++ : high++;
    expect(low).toBe(0);
    expect(high).toBeGreaterThan(0);
  });
});
