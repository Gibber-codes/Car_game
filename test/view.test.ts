import { DoubleSide, InstancedMesh, Vector3, type Mesh } from "three";
import { describe, expect, it } from "vitest";
import { figureEight, type Place } from "../src/parts/map/place";
import { createSim, readSim, stepSim } from "../src/parts/car/sim";
import tuning from "../src/tuning.json";
import { theCars } from "../src/parts/car/cars";
import { theTrack, withRoads } from "../src/parts/map/drawn";
import { parseRoads } from "../src/parts/map/roads";
import { createWorld, hop, readWorld } from "../src/world";
import { createScene, EYE, MAX_TURN_PER_FRAME } from "../src/view/scene";
import { CHASE_VIEWS, type ChaseView } from "../src/parts/hud/chaseView";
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

  it("a slight turn barely leans it, a hard one leans it fully (Gabriel, 2026-12-08: way too exaggerated)", () => {
    const view = createScene(figureEight, 16 / 9, tuning.car);
    const roll = (left: number) => {
      view.update({ ...at(0, 0, 0), accel: { forward: 0, left } }, 0);
      return view.body.rotation.x / (Math.PI / 180);
    };
    // About 0.3 g, a gentle bend at speed: under a degree.
    expect(roll(3)).toBeLessThan(1);
    // 1 g, a Drift: still about 6 degrees, either way.
    expect(roll(9.81)).toBeGreaterThan(5.5);
    expect(roll(-9.81)).toBeCloseTo(-roll(9.81), 9);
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

describe("the Chase cam's views", () => {
  /** The scene in one view, its camera settled on a car standing at the origin with its nose at `yaw`. */
  const seenFrom = (name: ChaseView, yaw = 0) => {
    const view = createScene(figureEight, 16 / 9, tuning.car);
    view.setView(name);
    view.update(at(0, 0, yaw), 0);
    return view;
  };
  /** The way the camera looks, in three.js's frame: +x is the sim's heading 0. */
  const looks = (view: ReturnType<typeof createScene>) => view.camera.getWorldDirection(new Vector3());

  it("starts behind the car", () => {
    const view = createScene(figureEight, 16 / 9, tuning.car);
    view.update(at(0, 0, 0), 0);
    expect(view.camera.position.distanceTo(seenFrom("behind").camera.position)).toBeLessThan(1e-9);
    expect(view.camera.position.x).toBeLessThan(-4);
  });

  it("from the bumper looks along the nose from low at the front of the car, which is not drawn over it", () => {
    const view = seenFrom("bumper");
    expect(view.camera.position.x).toBeGreaterThan(1);
    expect(view.camera.position.x).toBeLessThan(2.5);
    expect(view.camera.position.y).toBeGreaterThan(0.3);
    expect(view.camera.position.y).toBeLessThan(1);
    expect(looks(view).x).toBeGreaterThan(0.99);
    expect(view.car.visible).toBe(false);
    view.setView("behind");
    expect(view.car.visible).toBe(true);
  });

  it("from high looks down on the car from well above the behind view, the car in frame", () => {
    const high = seenFrom("high");
    expect(high.camera.position.y).toBeGreaterThan(seenFrom("behind").camera.position.y * 2);
    expect(looks(high).y).toBeLessThan(-0.3);
    expect(Math.abs(screenX(high, high.car.getWorldPosition(new Vector3())))).toBeLessThan(0.05);
  });

  it("changes at once, with no new frame, so a view picked while paused is seen", () => {
    const view = seenFrom("behind");
    view.setView("high");
    expect(view.camera.position.distanceTo(seenFrom("high").camera.position)).toBeLessThan(1e-9);
  });

  it("moves a little, never round, when the heading wraps past half a turn, in every view", () => {
    for (const name of CHASE_VIEWS) {
      const deg = Math.PI / 180;
      const view = seenFrom(name, 179 * deg);
      const [from, facing] = [view.camera.position.clone(), looks(view)];
      for (let i = 0; i < 30; i++) {
        view.update(at(0, 0, -179 * deg), 1 / 60);
        expect(view.camera.position.distanceTo(from), name).toBeLessThan(0.6);
        expect(looks(view).angleTo(facing), name).toBeLessThan(3 * deg);
      }
    }
  });

  it("from the bumper tilts with a slope the car stands on", () => {
    const view = seenFrom("bumper");
    const snap = at(0, 0, 0), up = (w: typeof snap.wheels.frontLeft) => ({ ...w, z: 0.5 });
    view.update({ ...snap, wheels: { ...snap.wheels, frontLeft: up(snap.wheels.frontLeft), frontRight: up(snap.wheels.frontRight) } }, 1 / 60);
    expect(looks(view).y).toBeGreaterThan(0.1);
  });

  it("from the bumper leans with a road that tilts, and stands level again behind", () => {
    const view = seenFrom("bumper");
    const snap = at(0, 0, 0), up = (w: typeof snap.wheels.frontLeft) => ({ ...w, z: 0.3 });
    view.update({ ...snap, wheels: { ...snap.wheels, frontLeft: up(snap.wheels.frontLeft), rearLeft: up(snap.wheels.rearLeft) } }, 1 / 60);
    const cameraUp = () => new Vector3(0, 1, 0).transformDirection(view.camera.matrixWorld);
    // The left side up leans it to the right, three.js's +z.
    expect(cameraUp().z).toBeGreaterThan(0.1);
    view.setView("behind");
    expect(cameraUp().z).toBeCloseTo(0, 6);
  });

  it("from high comes down for a bridge over the car, before it is under, and goes back up past it, never through a jump", () => {
    const deck = { name: "deck", kind: "asphalt" as const, bridge: true, width: 12, through: [[0, -60, { z: 5 }], [0, 0, { z: 5 }], [0, 60, { z: 5 }]] };
    const place = withRoads({ ...figureEight, paths: [], cones: [] }, parseRoads([deck]));
    const view = createScene(place, 16 / 9, tuning.car);
    view.setView("high");
    const standing = readSim(createSim(tuning, place, { x: -60, y: 0, yaw: 0, speed: 15 }));
    const heights: { x: number; up: number }[] = [];
    // Along the floor at 15 m/s, under the 12 m deck and on.
    for (let x = -60; x <= 60; x += 0.25) {
      view.update({ ...standing, drawn: { ...standing.drawn, x, y: 0, z: 0 } }, x === -60 ? 0 : 1 / 60);
      heights.push({ x, up: view.camera.position.y });
    }
    const upAt = (x: number) => heights.find((h) => h.x === x)!.up;
    const { height, high } = tuning.chase;
    expect(upAt(-40)).toBeCloseTo(high.height, 1);
    for (const { x, up } of heights) if (x > -4 && x < 12) expect(up, `at ${x}`).toBeLessThan(4);
    expect(upAt(5)).toBeCloseTo(height, 0);
    expect(upAt(60)).toBeCloseTo(high.height, 1);
    heights.slice(1).forEach(({ x, up }, i) => expect(Math.abs(up - heights[i]!.up), `at ${x}`).toBeLessThan(0.6));
  });

  it("on foot is the Player's eyes whichever is picked, and the car they left is drawn", () => {
    const world = hop(createWorld(theTrack, theCars));
    const view = createScene(theTrack, 16 / 9, world.cars);
    view.setView("bumper");
    const seen = readWorld(world);
    view.show(seen, 0);
    expect(seen.person).not.toBeNull();
    expect(view.camera.position.y).toBeCloseTo(seen.person!.z + EYE, 6);
    expect(view.cars[seen.last]!.car.visible).toBe(true);
    // Picked again on foot, the eyes stay the Player's.
    const eyes = view.camera.position.clone();
    view.setView("high");
    expect(view.camera.position.distanceTo(eyes)).toBe(0);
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
  /** A snapshot with the front wheels turned to `steer` of full lock (-1..1, +1 left). */
  const steered = (steer: number) => {
    const snap = at(0, 0, 0);
    return { ...snap, steerAngle: (steer * tuning.car.steerLockDeg * Math.PI) / 180 };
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

  it("turns its front wheels as far as the simulation's, not the Player's wheel times full lock", () => {
    // In a Drift the Player holds full opposite lock, but the sim lets the fronts point only a little past
    // where the front axle travels (Gabriel, 2026-12-08: "the tires don't line up with the steering").
    const view = createScene(figureEight, 16 / 9, tuning.car);
    const snap = at(0, 0, 0);
    view.update({ ...snap, steerAngle: -0.3, driven: { ...snap.driven, steer: 1 } }, 1 / 60);
    expect(view.wheels.frontLeft.pivot.rotation.y).toBeCloseTo(-0.3, 6);
    expect(view.wheels.frontRight.pivot.rotation.y).toBeCloseTo(-0.3, 6);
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

describe("the world in the 3D view: every car, and the Player on foot", () => {
  const world = createWorld(theTrack, theCars);
  const seen = readWorld(world);
  const car = (id: string) => theCars.findIndex((c) => c.id === id);

  it("draws every car where its own snapshot says: the first at the spawn, each other in its bay, nose out", () => {
    const view = createScene(theTrack, 16 / 9, theCars);
    view.show(seen, 0);
    expect(view.cars).toHaveLength(theCars.length);
    const first = view.cars[0]!.car;
    expect(first.position.x).toBeCloseTo(theTrack.spawn.x, 6);
    expect(first.position.z).toBeCloseTo(-theTrack.spawn.y, 6);
    theCars.slice(1).forEach((_, k) => {
      const bay = theTrack.garage!.bays[k + 1]!, drawn = view.cars[k + 1]!.car;
      expect(drawn.position.x, theCars[k + 1]!.id).toBeCloseTo(bay.x, 6);
      expect(drawn.position.z, theCars[k + 1]!.id).toBeCloseTo(-bay.y, 6);
      expect(drawn.rotation.y, theCars[k + 1]!.id).toBeCloseTo(bay.yaw, 6);
    });
    // The view's `car`, `body` and `wheels` are still the first car's, as the game's one car was.
    expect(view.car).toBe(first);
  });

  it("builds each car round its own measurements: the axles are its own wheelbase apart", () => {
    const view = createScene(theTrack, 16 / 9, theCars);
    view.show(seen, 0);
    const wheelbase = (i: number) => {
      const { car: group, wheels } = view.cars[i]!;
      const at = (name: "frontLeft" | "rearLeft") => group.worldToLocal(wheels[name].pivot.getWorldPosition(new Vector3())).x;
      return at("frontLeft") - at("rearLeft");
    };
    // From src/cars.json: the Muscle car short as a Miata, the Hatchback a little longer, the Pickup longest.
    expect(wheelbase(car("muscle"))).toBeCloseTo(2.3, 6);
    expect(wheelbase(car("hatch"))).toBeCloseTo(2.45, 6);
    expect(wheelbase(car("pickup"))).toBeCloseTo(3.2, 6);
  });

  it("leans each car by its own look: the Pickup, soft and tall, 1.6 times as far as the Road car in the same turn", () => {
    const view = createScene(theTrack, 16 / 9, theCars);
    const rollOf = (i: number, left: number) => {
      const cars = seen.cars.map((c, k) => (k === i ? { ...c, snapshot: { ...c.snapshot, accel: { forward: 0, left } } } : c));
      view.show({ ...seen, cars, driving: i, last: i }, 0);
      return view.cars[i]!.body.rotation.x;
    };
    // 5 m/s² to the left, about half a g: 0.011 × 9.81 × (5 / 9.81)^1.7 is 0.0343 radians for a look that says no lean.
    expect(rollOf(car("road"), 5)).toBeCloseTo(0.0343, 4);
    expect(rollOf(car("pickup"), 5)).toBeCloseTo(1.6 * 0.0343, 4);
    // And its most is 1.6 times the Road car's 0.12 radians.
    expect(rollOf(car("road"), 40)).toBeCloseTo(0.12, 6);
    expect(rollOf(car("pickup"), 40)).toBeCloseTo(0.192, 6);
  });

  it("on foot it is first person: the Player's figure is not drawn, in a car or out", () => {
    const view = createScene(theTrack, 16 / 9, theCars);
    view.show(seen, 0);
    expect(view.person.visible).toBe(false);
    view.show(readWorld(hop(world)), 1 / 60);
    expect(view.person.visible).toBe(false);
  });

  /** The Player stood on the Garage's apron, facing `yaw`, looking `pitch` up. */
  const standing = (yaw: number, pitch = 0) => ({ x: 10, y: -40, z: 0, yaw, pitch, speed: 0, side: 0, stride: 0 });
  /** Where the camera is from a spot on the map, in the map's own frame: how far behind along `yaw`, how far to the side, how high. */
  const camFrom = (view: ReturnType<typeof createScene>, at: { x: number; y: number }, yaw: number) => {
    const dx = view.camera.position.x - at.x, dy = -view.camera.position.z - at.y;
    return { behind: -(dx * Math.cos(yaw) + dy * Math.sin(yaw)), aside: -dx * Math.sin(yaw) + dy * Math.cos(yaw), up: view.camera.position.y };
  };
  /** Which way the camera looks, in the map's frame: its heading and how far up. */
  const lookOfCam = (view: ReturnType<typeof createScene>) => {
    const d = new Vector3();
    view.camera.getWorldDirection(d);
    return { yaw: Math.atan2(-d.z, d.x), pitch: Math.asin(d.y) };
  };

  it("on foot the camera is the Player's eyes: where they stand, EYE high, looking the way they face and as far up as they look", () => {
    const view = createScene(theTrack, 16 / 9, theCars);
    const person = standing(0.5, 0.3);
    view.show({ ...seen, driving: null, person }, 0);
    expect(camFrom(view, person, 0.5)).toEqual({ behind: expect.closeTo(0, 6), aside: expect.closeTo(0, 6), up: expect.closeTo(EYE, 6) });
    expect(lookOfCam(view).yaw).toBeCloseTo(0.5, 6);
    expect(lookOfCam(view).pitch).toBeCloseTo(0.3, 6);
    // On a bridge, as high as the ground they stand on.
    view.show({ ...seen, driving: null, person: { ...person, z: 5 } }, 1 / 60);
    expect(view.camera.position.y).toBeCloseTo(5 + EYE, 6);
  });

  it("turned, the view turns with them that frame, not eased round after: the finger is the head", () => {
    const view = createScene(theTrack, 16 / 9, theCars);
    view.show(seen, 0);
    const person = standing(theTrack.spawn.yaw + 2.5);
    view.show({ ...seen, driving: null, person }, 1 / 60);
    expect(lookOfCam(view).yaw).toBeCloseTo(Math.atan2(Math.sin(person.yaw), Math.cos(person.yaw)), 6);
    const turned = { ...person, yaw: person.yaw + 1 };
    view.show({ ...seen, driving: null, person: turned }, 1 / 60);
    expect(lookOfCam(view).yaw).toBeCloseTo(Math.atan2(Math.sin(turned.yaw), Math.cos(turned.yaw)), 6);
  });

  it("into a car again, the Chase cam is straight behind its nose at once, at the car's own distance", () => {
    const view = createScene(theTrack, 16 / 9, theCars);
    const spawn = theTrack.spawn;
    view.show(seen, 0);
    view.show({ ...seen, driving: null, person: standing(spawn.yaw + 2.5) }, 1 / 60);
    view.show(seen, 1 / 60);
    const back = camFrom(view, spawn, spawn.yaw);
    expect(back.behind).toBeCloseTo(tuning.chase.distance, 6);
    expect(back.aside).toBeCloseTo(0, 6);
    expect(back.up).toBeCloseTo(seen.cars[0]!.snapshot.drawn.z + tuning.chase.height, 6);
  });

  describe("tyre marks", () => {
    const xs = Array.from({ length: 201 }, (_, i) => -100 + i);
    /** A wide flat strip of tarmac with no Garage, the two cars side by side on it, 3 m apart. */
    const strip: Place = {
      paths: [{ name: "strip", points: xs.map((x) => [x, 0] as const), closed: false, width: 80, curb: 0, grass: 0 }],
      grassGrip: 0.55,
      cones: [],
      spawn: { x: 0, y: 0, yaw: 0 },
    };
    const two = [theCars[car("road")]!, theCars[car("pickup")]!];
    const parked = [readSim(createSim(two[0]!.tuning, strip, { x: 0, y: 3, yaw: 0 })), readSim(createSim(two[1]!.tuning, strip, { x: 0, y: 0, yaw: 0 }))];
    /** Car `i` at `x` along the strip with its rear tyres locked and sliding flat out, the other parked. */
    const sliding = (i: number, x: number) => {
      const snap = parked[i]!;
      const locked = (w: (typeof snap.wheels)["rearLeft"]) => ({ ...w, slipRatio: -1, slipAngle: 0, rub: 20, surface: "tarmac" as const });
      const moved = { ...snap, drawn: { ...snap.drawn, x }, wheels: { ...snap.wheels, rearLeft: locked(snap.wheels.rearLeft), rearRight: locked(snap.wheels.rearRight) } };
      return { cars: parked.map((s, k) => ({ snapshot: k === i ? moved : s })), driving: i, last: i, person: null };
    };
    /** Every corner of the marks drawn so far, as [along the strip, across it to the left]. */
    const corners = (view: ReturnType<typeof createScene>) => {
      const at = view.effects.marks.geometry.getAttribute("position");
      return Array.from({ length: view.effects.seen().marks * 4 }, (_, v) => [at.getX(v), -at.getZ(v)] as const);
    };

    it("are laid under the wheels of the car being driven, by its own measurements", () => {
      const view = createScene(strip, 16 / 9, two);
      for (const x of [0, 0.5, 1]) view.show(sliding(1, x), 1 / 60);
      // Two pieces behind each rear tyre. The Pickup's rear axle is 0.6 of its 3.2 m wheelbase behind its
      // middle, 1.92 m, and its tyres 0.825 m either side (the Road car's: 1.3 m and 0.75 m); a mark is 0.22 m wide.
      expect(view.effects.seen().marks).toBe(4);
      for (const [along, across] of corners(view)) {
        expect([-1.92, -1.42, -0.92].some((x) => Math.abs(along - x) < 1e-4), `along ${along}`).toBe(true);
        expect([0.715, 0.935].some((y) => Math.abs(Math.abs(across) - y) < 1e-4), `across ${across}`).toBe(true);
      }
    });

    it("stay down when the Player changes car, and no mark joins the one car's tyres to the other's", () => {
      const view = createScene(strip, 16 / 9, two);
      for (const x of [0, 0.5, 1]) view.show(sliding(1, x), 1 / 60);
      const before = corners(view);
      // The very next frame the Road car, 3 m to the side, is the one driven and sliding. Its tyres are nearer
      // the Pickup's than a Reset's jump, but they were never there: its first frame lays nothing.
      view.show(sliding(0, 0.2), 1 / 60);
      expect(view.effects.seen().marks).toBe(4);
      view.show(sliding(0, 0.7), 1 / 60);
      expect(view.effects.seen().marks).toBe(6);
      const now = corners(view);
      expect(now.slice(0, 16)).toEqual(before);
      // The new pieces are under the Road car's own rear tyres: 1.3 m behind it, 0.75 m either side of y = 3.
      for (const [along, across] of now.slice(16)) {
        expect([-1.1, -0.6].some((x) => Math.abs(along - x) < 1e-4), `along ${along}`).toBe(true);
        expect([0.64, 0.86].some((y) => Math.abs(Math.abs(across - 3) - y) < 1e-4), `across ${across}`).toBe(true);
      }
    });
  });
});
