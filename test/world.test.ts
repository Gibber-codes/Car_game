import { describe, expect, it } from "vitest";
import { theCars, type CarSpec } from "../src/parts/car/cars";
import { createSim, footprint, readSim, stepSim, type Controls, type Snapshot, type Spawn } from "../src/parts/car/sim";
import { theTrack as stadium, withRoads } from "../src/parts/map/drawn";
import { garageAt } from "../src/parts/map/garage";
import { figureEight, pastBarrier, type Bay, type Place, type Solid } from "../src/parts/map/place";
import { parseRoads } from "../src/parts/map/roads";
import { WALK } from "../src/parts/person/walk";
import { createWorld, hop, hopOf, readWorld, resetWorld, startingIn as carsStartingIn, stepWorld, type World } from "../src/world";

// The world: every car, each with its own sim, and the Player, who is in one of them or on foot. The game
// steps it and draws what it reads; here it is driven through the same few functions, on the Stadium.

// The world's rules are tried in the Stadium with the plain box Garage it had before the repair shop (DSM-55):
// five bays side by side and three walls, so a test can say where a wall or a bay is in a line. The shop's own
// layout is tried in garage.test.ts, and the world on it at the end of this file.
const box = garageAt(0, -57.75, Math.PI / 2, 5);
const theTrack: Place = { ...stadium, garage: box, solids: box.walls };

const idle: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 0, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };
const FRAME = 1 / 60;

const g = theTrack.garage!;
const [gc, gs] = [Math.cos(g.yaw), Math.sin(g.yaw)];
/** A spot by the Garage: `ahead` metres out towards its front from the middle of its floor, `left` metres to its left as it faces out. */
const byGarage = (ahead: number, left: number) => ({ x: g.x + ahead * gc - left * gs, y: g.y + ahead * gs + left * gc });
/** The same the other way: where (x, y) is from the middle of the Garage's floor, out towards its front and to its left. */
const fromGarage = (p: { x: number; y: number }) => ({ ahead: (p.x - g.x) * gc + (p.y - g.y) * gs, left: (p.y - g.y) * gc - (p.x - g.x) * gs });

const byId = (id: string) => theCars.find((c) => c.id === id)!;
/** The game's cars with this one first: the one the Player starts in. The rest keep their order, so each has the bay of its place in the list. */
const startingIn = (id: string): CarSpec[] => [...carsStartingIn(theCars, id)];

/** The world after `seconds` of these controls, a frame each 60th of a second. */
const after = (world: World, controls: Partial<Controls>, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) world = stepWorld(world, { ...idle, ...controls }, FRAME);
  return world;
};
const carOf = (world: World, id: string): Snapshot => readWorld(world).cars.find((c) => c.spec.id === id)!.snapshot;
/** On the apron in front of a bay: `out` metres ahead of the bay's middle, nose out as the car in the bay is. */
const inFrontOf = (bay: Bay, out = 10): Spawn => ({ x: bay.x + out * Math.cos(bay.yaw), y: bay.y + out * Math.sin(bay.yaw), yaw: bay.yaw });
/** The Player on foot walked towards a spot: turned to face it, then jogged at it, until they are there or `seconds` are up. */
const walkTo = (world: World, to: { x: number; y: number }, seconds = 8) => {
  for (let i = 0; i < seconds * 60; i++) {
    const p = readWorld(world).person!;
    if (Math.hypot(to.x - p.x, to.y - p.y) < 0.2) break;
    const bearing = Math.atan2(to.y - p.y, to.x - p.x);
    const off = Math.atan2(Math.sin(bearing - p.yaw), Math.cos(bearing - p.yaw));
    world = stepWorld(world, { ...idle, steer: Math.abs(off) < 0.03 ? 0 : Math.sign(off), throttle: Math.abs(off) < 0.2 ? 1 : 0 }, FRAME);
  }
  return world;
};
/** The four corners of a car's body on the map, from the sim's own measure of it. */
const cornersOf = (spec: CarSpec, s: Snapshot) => {
  const { front, back, half } = footprint(spec.tuning.car);
  const [c, sn] = [Math.cos(s.yaw), Math.sin(s.yaw)];
  return ([[front, half], [front, -half], [back, half], [back, -half]] as const).map(([a, l]) => ({ x: s.position.x + a * c - l * sn, y: s.position.y + a * sn + l * c }));
};

describe("the car the Player starts in", () => {
  it("is the one asked for by its id, put first with the rest in their order; with none asked for, or one there is not, the list as it was", () => {
    expect(carsStartingIn(theCars, "muscle").map((c) => c.id)).toEqual(["muscle", "road", "coupe", "hatch", "pickup"]);
    expect(carsStartingIn(theCars, "road")).toEqual(theCars);
    expect(carsStartingIn(theCars, null)).toBe(theCars);
    expect(carsStartingIn(theCars, "tractor")).toBe(theCars);
    // So the world starts the Player in it at the spawn, and the Road car stands in a bay.
    const view = readWorld(createWorld(theTrack, carsStartingIn(theCars, "coupe")));
    expect(view.cars[view.driving!]!.spec.id).toBe("coupe");
    const road = view.cars.find((c) => c.spec.id === "road")!.snapshot.position;
    expect(theTrack.garage!.bays.some((b) => Math.hypot(b.x - road.x, b.y - road.y) < 1e-6)).toBe(true);
  });
});

describe("the world at the start", () => {
  const world = createWorld(theTrack, theCars);
  const view = readWorld(world);

  it("holds every car, in the cars' own order, each with its look and its Tuning", () => {
    expect(view.cars.map((c) => c.spec)).toEqual(theCars);
    view.cars.forEach((c, i) => expect(c.spec).toBe(theCars[i]));
  });

  it("the Player is in the first car at the place's spawn, exactly as the game starts with its one car", () => {
    expect(view.driving).toBe(0);
    expect(view.last).toBe(0);
    expect(view.person).toBeNull();
    expect(view.cars[0]!.snapshot).toEqual(readSim(createSim(theCars[0]!.tuning, theTrack, theTrack.spawn)));
    expect(view.cars[0]!.snapshot.position).toEqual({ x: theTrack.spawn.x, y: theTrack.spawn.y });
  });

  it("every other car stands in the bay of its place in the list, nose out, at rest; the first car's own bay is empty", () => {
    expect(g.bays.length).toBeGreaterThanOrEqual(theCars.length);
    view.cars.slice(1).forEach(({ spec, snapshot: s }, k) => {
      const bay = g.bays[k + 1]!;
      expect(s.position, spec.name).toEqual({ x: bay.x, y: bay.y });
      expect(s.yaw, spec.name).toBe(bay.yaw);
      expect(s.speed, spec.name).toBe(0);
      expect(s.wall.touching, spec.name).toBe(false);
    });
    // Nobody's body reaches into the first bay: a car's width and more from its middle.
    for (const { snapshot: s } of view.cars) expect(Math.hypot(s.position.x - g.bays[0]!.x, s.position.y - g.bays[0]!.y)).toBeGreaterThan(3);
  });

  it("the four parked cars are inside the Garage, clear of its walls and of each other", () => {
    const parked = view.cars.slice(1);
    expect(parked).toHaveLength(4);
    for (const { spec, snapshot } of parked)
      for (const corner of cornersOf(spec, snapshot)) {
        // On the floor, front to back and side to side, and half a metre or more from every wall.
        const { ahead, left } = fromGarage(corner);
        expect(Math.abs(ahead), spec.name).toBeLessThan(g.depth / 2);
        expect(Math.abs(left), spec.name).toBeLessThan(g.width / 2);
        expect(pastBarrier(theTrack, corner.x, corner.y, 0).depth, spec.name).toBeLessThan(-0.5);
      }
    // Side by side across the Garage: between each two neighbours' flanks there is over a metre, room to walk.
    const across = parked.map(({ spec, snapshot }) => ({ at: fromGarage(snapshot.position).left, half: footprint(spec.tuning.car).half })).sort((a, b) => a.at - b.at);
    for (let i = 1; i < across.length; i++) expect(across[i]!.at - across[i]!.half - (across[i - 1]!.at + across[i - 1]!.half)).toBeGreaterThan(1);
  });

  it("a place with no Garage has only the first car, at its spawn", () => {
    const lone = readWorld(createWorld(figureEight, theCars));
    expect(lone.cars.map((c) => c.spec.id)).toEqual([theCars[0]!.id]);
    expect(lone.driving).toBe(0);
    expect(lone.cars[0]!.snapshot.position).toEqual({ x: figureEight.spawn.x, y: figureEight.spawn.y });
  });

  it("given a spawn of its own, the first car starts there and Reset's is that one", () => {
    const spot: Spawn = { ...byGarage(g.depth / 2 + 6, 0), yaw: g.yaw + 1 };
    const s = readWorld(createWorld(theTrack, theCars, spot)).cars[0]!.snapshot;
    expect(s.position).toEqual({ x: spot.x, y: spot.y });
    expect(s.yaw).toBe(spot.yaw);
  });

  it("refuses to start with no car at all", () => {
    expect(() => createWorld(theTrack, [])).toThrow(/no car/);
  });
});

/** A drive that asks a little of everything: away on the Throttle, a bend, the Brake, then the Handbrake with the wheel over. */
const lap = (at: number): Partial<Controls> => (at < 2 ? { throttle: 1 } : at < 4 ? { throttle: 1, steer: 1 } : at < 5 ? { brake: 1 } : at < 6 ? { throttle: 1, steer: -1 } : { handbrake: 1, steer: -1 });

describe("driving in the world", () => {
  it("with one car and no Garage, it drives exactly as a plain sim does, frame for frame", () => {
    const coupe = byId("coupe");
    let world = createWorld(figureEight, [coupe]);
    let sim = createSim(coupe.tuning, figureEight, figureEight.spawn);
    expect(readWorld(world).cars[0]!.snapshot).toEqual(readSim(sim));
    for (let i = 0; i < 8 * 60; i++) {
      // Frames of uneven length, as a phone gives them: what is left over of each is carried the same.
      const dt = i % 7 === 0 ? 1 / 45 : FRAME;
      const controls = { ...idle, ...lap(i / 60) };
      world = stepWorld(world, controls, dt);
      sim = stepSim(sim, controls, dt);
      expect(readWorld(world).cars[0]!.snapshot).toEqual(readSim(sim));
    }
    // It went somewhere: this was a drive, not a car stood still twice.
    expect(readSim(sim).speed + Math.hypot(readSim(sim).position.x - figureEight.spawn.x, readSim(sim).position.y - figureEight.spawn.y)).toBeGreaterThan(20);
  });

  it("on the Stadium, the other cars far off in their bays, the car driven is the same as a plain sim's, and the others stay put", () => {
    const cars = startingIn("coupe");
    let world = createWorld(theTrack, cars);
    let sim = createSim(cars[0]!.tuning, theTrack, theTrack.spawn);
    const before = readWorld(world).cars.slice(1).map((c) => c.snapshot);
    for (let i = 0; i < 6 * 60; i++) {
      const controls = { ...idle, ...lap(i / 60) };
      world = stepWorld(world, controls, FRAME);
      sim = stepSim(sim, controls, FRAME);
      expect(carOf(world, "coupe")).toEqual(readSim(sim));
    }
    expect(readWorld(world).cars.slice(1).map((c) => c.snapshot)).toEqual(before);
    expect(readWorld(world).driving).toBe(0);
  });
});

describe("getting out of the car", () => {
  const cars = startingIn("coupe");
  const coupe = cars[0]!;
  const { front, back, half } = footprint(coupe.tuning.car);
  // The Coupé on the apron, 10 m out in front of the third bay, nose out: its left is the Garage's left.
  const spot = inFrontOf(g.bays[2]!);
  const world = createWorld(theTrack, cars, spot);

  it("at rest, the Player gets out and stands beside the driver's door, on the car's left, facing the way it faces", () => {
    expect(hopOf(world)).toEqual({ can: "out", car: coupe });
    const out = hop(world);
    const view = readWorld(out);
    expect(view.driving).toBeNull();
    expect(view.last).toBe(0);
    const p = view.person!;
    const [car, me] = [fromGarage(spot), fromGarage(p)];
    // About 0.9 m clear of the body's left flank...
    expect(me.left - (car.left + half)).toBeGreaterThan(0.8);
    expect(me.left - (car.left + half)).toBeLessThan(1);
    // ...beside the cabin: a metre or more in from each bumper.
    expect(me.ahead - car.ahead).toBeGreaterThan(back + 1);
    expect(me.ahead - car.ahead).toBeLessThan(front - 1);
    expect(p.yaw).toBe(spot.yaw);
    expect(p.speed).toBe(0);
    expect(p.z).toBe(0);
    // The car is left as it was, and so is the world that was given.
    expect(view.cars.map((c) => c.snapshot)).toEqual(readWorld(world).cars.map((c) => c.snapshot));
    expect(readWorld(world).driving).toBe(0);
    expect(readWorld(world).person).toBeNull();
  });

  it("where the game starts, up on the 8, they get out onto the road beside the car, at its height", () => {
    const start = createWorld(theTrack, theCars);
    expect(hopOf(start)).toEqual({ can: "out", car: theCars[0] });
    const out = hop(start);
    const [p, car] = [readWorld(out).person!, readWorld(out).cars[0]!.snapshot];
    // The spawn is a little off the floor, on the road's climb: they stand on the road, not on the floor beside it.
    expect(car.height).toBeGreaterThan(0.2);
    expect(Math.abs(p.z - car.height)).toBeLessThan(0.3);
    // Beside it, not in it, and nothing moves them when left alone.
    expect(Math.hypot(p.x - car.position.x, p.y - car.position.y)).toBeGreaterThan(footprint(theCars[0]!.tuning.car).half + 0.8);
    expect(readWorld(after(out, {}, 0.5)).person).toEqual(p);
  });

  it("they stand clear of the car and of everything: left alone, nothing moves them", () => {
    const out = hop(world);
    expect(readWorld(after(out, {}, 1)).person).toEqual(readWorld(out).person);
  });

  it("going faster than a walking pace nothing happens; at a crawl they get out", () => {
    for (const speed of [10, 2.5]) {
      const fast = createWorld(theTrack, cars, { ...spot, speed });
      expect(hopOf(fast), `at ${speed} m/s`).toEqual({ can: null, car: coupe, why: "too fast" });
      expect(hop(fast)).toBe(fast);
    }
    const slow = createWorld(theTrack, cars, { ...spot, speed: 1.5 });
    expect(hopOf(slow)).toEqual({ can: "out", car: coupe });
    expect(readWorld(hop(slow)).person).not.toBeNull();
  });

  it("with the driver's door against the Garage's wall, they get out on the right", () => {
    // Nose in, in the first car's own empty bay, its left flank half a metre from the side wall: the door's spot is in the wall.
    const tight: Spawn = { ...byGarage(0, -(g.width / 2 - 0.5 - half)), yaw: g.yaw + Math.PI };
    const p = readWorld(hop(createWorld(theTrack, cars, tight))).person!;
    // Its right is the Garage's left, the side the next bay is on.
    expect(fromGarage(p).left - (fromGarage(tight).left + half)).toBeGreaterThan(0.8);
    expect(fromGarage(p).left - (fromGarage(tight).left + half)).toBeLessThan(1);
    expect(Math.abs(fromGarage(p).ahead)).toBeLessThan(1);
    expect(p.yaw).toBe(tight.yaw);
  });

  describe("boxed in", () => {
    // Bare ground, the Coupé at the origin pointing along x, and walls stood half a metre off it.
    const bare: Place = { paths: [], grassGrip: 0.55, cones: [], spawn: { x: 0, y: 0, yaw: 0 } };
    const beside = (side: number): Solid => ({ x: 0, y: side * (half + 0.5 + 1), yaw: 0, length: 12, width: 2 });
    const behind: Solid = { x: back - 0.5 - 1, y: 0, yaw: 0, length: 2, width: 2 * half + 1 };
    const ahead: Solid = { x: front + 0.5 + 1, y: 0, yaw: 0, length: 2, width: 2 * half + 1 };
    const boxed = (...solids: Solid[]) => createWorld({ ...bare, solids }, [coupe]);

    it("a wall along each flank: they get out behind the car, facing as it faces", () => {
      const p = readWorld(hop(boxed(beside(1), beside(-1)))).person!;
      expect(p.x).toBeGreaterThan(back - 1);
      expect(p.x).toBeLessThan(back - 0.8);
      expect(p.y).toBeCloseTo(0, 6);
      expect(p.yaw).toBe(0);
    });

    it("a wall behind it as well: in front of it", () => {
      const p = readWorld(hop(boxed(beside(1), beside(-1), behind))).person!;
      expect(p.x).toBeGreaterThan(front + 0.8);
      expect(p.x).toBeLessThan(front + 1);
      expect(p.y).toBeCloseTo(0, 6);
    });

    it("walls all round: there is no room, and they stay in the car", () => {
      const stuck = boxed(beside(1), beside(-1), behind, ahead);
      expect(hopOf(stuck)).toEqual({ can: null, car: coupe, why: "no room" });
      expect(hop(stuck)).toBe(stuck);
    });
  });

  it("up on a bridge with the driver's door out over the drop, they get out on the right, still up on the bridge", () => {
    // A bridge 18 m wide along y = 0, 5 m up all the way: its left edge is at y = 9, with nothing but the floor beyond it.
    const flat: Place = { paths: [], grassGrip: 0.55, cones: [], wall: { x: 0, y: 0, rx: 150, ry: 100 }, ground: "concrete", spawn: { x: 0, y: 0, yaw: 0 } };
    const bridge = withRoads(flat, parseRoads([{ name: "deck", kind: "asphalt", bridge: true, through: [[-60, 0, { z: 5 }], [0, 0, { z: 5 }], [60, 0, { z: 5 }]] }]));
    // The car put down hard against the edge, its left flank 0.6 m over it: the spot beside its door is past the barrier, over the floor.
    const car: Spawn = { x: 3, y: 9 + 0.6 - half, yaw: 0, z: 5 };
    const p = readWorld(hop(createWorld(bridge, [coupe], car))).person!;
    expect(p.z).toBe(5);
    expect(p.y).toBeGreaterThan(car.y - half - 1);
    expect(p.y).toBeLessThan(car.y - half - 0.8);
  });
});

describe("on foot", () => {
  const cars = startingIn("coupe");
  const spot = inFrontOf(g.bays[2]!);
  // Out of the Coupé on the apron, stood beside it facing out of the Garage.
  const out = hop(createWorld(theTrack, cars, spot));
  const start = readWorld(out).person!;
  const moved = (world: World) => {
    const [from, to] = [fromGarage(start), fromGarage(readWorld(world).person!)];
    return { ahead: to.ahead - from.ahead, left: to.left - from.left };
  };

  it("the joystick walks them, forwards and to the side, and the look pad turns them and tilts their view (first person, 2026-12-11)", () => {
    // Pushed up and to the left for a second: on a slant out of the Garage and to their left.
    let w = out;
    for (let i = 0; i < 60; i++) w = stepWorld(w, idle, FRAME, { walk: 1, side: 1, turnBy: 0, pitchBy: 0 });
    const on = moved(w);
    expect(on.ahead).toBeGreaterThan(2);
    expect(on.left).toBeGreaterThan(2);
    // The look pad: a turn and a tilt, this frame only, without a step.
    const looked = readWorld(stepWorld(out, idle, FRAME, { walk: 0, side: 0, turnBy: 0.4, pitchBy: -0.2 })).person!;
    expect(looked.yaw - start.yaw).toBeCloseTo(0.4, 9);
    expect(looked.pitch).toBeCloseTo(-0.2, 9);
    expect([looked.x, looked.y]).toEqual([start.x, start.y]);
    // In a car what the joystick says is nothing: the car drives by its controls alone.
    const driving = createWorld(theTrack, cars, spot);
    const pushed = stepWorld(driving, { ...idle, throttle: 1 }, FRAME, { walk: -1, side: 1, turnBy: 1, pitchBy: 1 });
    expect(readWorld(pushed)).toEqual(readWorld(stepWorld(driving, { ...idle, throttle: 1 }, FRAME)));
  });

  it("the joystick and the keys together are never more than one push", () => {
    let w = out;
    for (let i = 0; i < 60; i++) w = stepWorld(w, { ...idle, throttle: 1 }, FRAME, { walk: 1, side: 0, turnBy: 0, pitchBy: 0 });
    expect(readWorld(w).person!.speed).toBeCloseTo(WALK.jog, 6);
  });

  it("the Throttle walks them forwards the way they face", () => {
    // A second at the 5 m/s jog, less the quarter second getting up to it: about 4.4 m, straight out from the Garage.
    const on = moved(after(out, { throttle: 1 }, 1));
    expect(on.ahead).toBeGreaterThan(4);
    expect(on.ahead).toBeLessThan(5);
    expect(on.left).toBeCloseTo(0, 6);
  });

  it("the wheel turns them on the spot: +1 to the left, about 150 degrees a second", () => {
    for (const steer of [1, -1]) {
      const p = readWorld(after(out, { steer }, 0.5)).person!;
      expect(p.yaw - start.yaw).toBeCloseTo(steer * 1.3, 2);
      expect([p.x, p.y]).toEqual([start.x, start.y]);
    }
  });

  it("the Brake walks them backwards, at half the pace, and wins over the Throttle", () => {
    const back = moved(after(out, { brake: 1 }, 1));
    expect(back.ahead).toBeLessThan(-2);
    expect(back.ahead).toBeGreaterThan(-2.5);
    expect(readWorld(after(out, { brake: 1, throttle: 1 }, 1)).person).toEqual(readWorld(after(out, { brake: 1 }, 1)).person);
  });

  it("the Handbrake does nothing: the light Throttle its button sends, to keep an engine revving, is not a step", () => {
    // What the Handbrake button sends (the HUD's HAND_REVS, 0.35, with handbrake 1): they stand where they were.
    expect(readWorld(after(out, { handbrake: 1, throttle: 0.35 }, 1)).person).toEqual(readWorld(after(out, {}, 1)).person);
    // With a thumb on the Throttle as well, it is the Throttle's full press, and they walk as the Throttle alone walks them.
    expect(readWorld(after(out, { handbrake: 1, throttle: 1 }, 1)).person).toEqual(readWorld(after(out, { throttle: 1 }, 1)).person);
  });

  it("no car is driven: whatever is pressed, every car stays as it was", () => {
    const walked = after(out, { throttle: 1, steer: 1, handbrake: 1, clutchKick: true, shiftUp: true }, 2);
    expect(readWorld(walked).cars.map((c) => c.snapshot)).toEqual(readWorld(out).cars.map((c) => c.snapshot));
    expect(readWorld(walked).driving).toBeNull();
    expect(readWorld(walked).last).toBe(0);
  });

  it("a frame as long as a hitch is walked as a tenth of a second at most, as the car is driven", () => {
    expect(readWorld(stepWorld(out, { ...idle, throttle: 1 }, 5)).person).toEqual(readWorld(stepWorld(out, { ...idle, throttle: 1 }, 0.1)).person);
  });

  it("they cannot walk through a parked car: walked at the Hatchback's nose, they stop against it", () => {
    const hatch = byId("hatch");
    const bay = g.bays[cars.indexOf(hatch)]!;
    const line = fromGarage(bay).left;
    // Back past the Coupé's tail onto the bay's line, then straight in at the middle of the bay, where the car stands.
    let world = walkTo(out, byGarage(6, fromGarage(start).left));
    world = walkTo(world, byGarage(6, line));
    world = walkTo(world, byGarage(0, line), 4);
    const me = fromGarage(readWorld(world).person!);
    // Its nose is its footprint's front ahead of the bay's middle, and their middle the body's round short of that.
    const nose = footprint(hatch.tuning.car).front;
    expect(me.ahead).toBeGreaterThan(nose + WALK.body - 0.02);
    expect(me.ahead).toBeLessThan(nose + WALK.body + 0.05);
    expect(carOf(world, "hatch")).toEqual(carOf(out, "hatch"));
  });

  it("nor through the Garage's walls: in the empty first bay they are stopped at the side wall and at the back", () => {
    const line = fromGarage(g.bays[0]!).left;
    let world = walkTo(out, byGarage(6, fromGarage(start).left));
    world = walkTo(world, byGarage(5, line));
    world = walkTo(world, byGarage(0, line));
    // At the side wall beside the first bay, the Garage's right as it faces out: its inner face is half the floor's width out.
    const side = fromGarage(readWorld(walkTo(world, byGarage(0, -g.width / 2 - 0.6), 3)).person!);
    expect(side.left).toBeGreaterThan(-g.width / 2 + WALK.body - 0.02);
    expect(side.left).toBeLessThan(-g.width / 2 + WALK.body + 0.05);
    // And at the back wall, half the floor's depth behind its middle.
    const back = fromGarage(readWorld(walkTo(world, byGarage(-g.depth / 2 - 1, line), 3)).person!);
    expect(back.ahead).toBeGreaterThan(-g.depth / 2 + WALK.body - 0.02);
    expect(back.ahead).toBeLessThan(-g.depth / 2 + WALK.body + 0.05);
  });
});

describe("getting into a car", () => {
  const cars = startingIn("coupe");
  const [coupe, hatch, muscle, pickup] = [cars[0]!, byId("hatch"), byId("muscle"), byId("pickup")];
  const lineOf = (car: CarSpec) => fromGarage(g.bays[cars.indexOf(car)]!).left;
  // The Coupé left on the apron on the Hatchback's bay's line, 10 m out from the bay's middle, nose out; the Player beside it.
  const spot = inFrontOf(g.bays[cars.indexOf(hatch)]!);
  const out = hop(createWorld(theTrack, cars, spot));
  /** The Player walked back past the Coupé's tail and across to a spot by the Garage. */
  const walked = (ahead: number, left: number) => walkTo(walkTo(walkTo(out, byGarage(5.5, fromGarage(readWorld(out).person!).left)), byGarage(5.5, left)), byGarage(ahead, left));
  /** The Player stood a metre in front of a car's nose, in front of its bay. */
  const inFrontOfNose = (car: CarSpec) => walked(footprint(car.tuning.car).front + 1, lineOf(car));

  it("beside the car they got out of, the button gets them back into it, as it stood", () => {
    expect(hopOf(out)).toEqual({ can: "in", car: coupe });
    const back = readWorld(hop(out));
    expect(back.driving).toBe(0);
    expect(back.last).toBe(0);
    expect(back.person).toBeNull();
    expect(back.cars[0]!.snapshot).toEqual(readSim(createSim(coupe.tuning, theTrack, spot)));
  });

  it("with no car within reach nothing happens", () => {
    // On the apron between the Coupé's tail and the Garage: over 2 m from the one, over 3 m from the cars inside.
    const apart = walked(5.5, lineOf(hatch));
    expect(hopOf(apart)).toEqual({ can: null, why: "no car near" });
    expect(hop(apart)).toBe(apart);
  });

  it("a car on another level is out of reach: up on a bridge, stood right over a car parked beneath it, there is no car near", () => {
    // A bridge 18 m wide along y = 0, 5 m up all the way, and a yard beneath it with a bay 9 m along, under the bridge's left half.
    const flat: Place = { paths: [], grassGrip: 0.55, cones: [], ground: "concrete", spawn: { x: 0, y: 0, yaw: 0 } };
    const bridge = withRoads(flat, parseRoads([{ name: "deck", kind: "asphalt", bridge: true, through: [[-60, 0, { z: 5 }], [0, 0, { z: 5 }], [60, 0, { z: 5 }]] }]));
    const beneath = { x: 9, y: 4, yaw: 0 };
    const yard: Place = { ...bridge, garage: { x: 0, y: 0, yaw: 0, width: 0, depth: 0, high: 4, walls: [], bays: [{ x: 0, y: 20, yaw: 0 }, beneath] } };
    // The Coupé up on the bridge on the bay's line, the Hatchback in the bay on the floor.
    const up = hop(createWorld(yard, [coupe, hatch], { x: 0, y: 4 - footprint(coupe.tuning.car).half - 0.9, yaw: 0, z: 5 }));
    expect(readWorld(up).cars.map((c) => c.snapshot.height)).toEqual([5, 0]);
    expect(hopOf(up)).toEqual({ can: "in", car: coupe });
    // Jogged 9 m along the bridge: well past the Coupé, and over the middle of the Hatchback.
    const over = walkTo(up, { x: 9, y: readWorld(up).person!.y });
    const p = readWorld(over).person!;
    expect(p.z).toBe(5);
    expect(Math.hypot(p.x - beneath.x, p.y - beneath.y)).toBeLessThan(0.5);
    expect(hopOf(over)).toEqual({ can: null, why: "no car near" });
    expect(hop(over)).toBe(over);
  });

  it("a metre from another car's nose they get into it: it is the car driven now, from rest where it stood, and the one left stays where it was left", () => {
    const there = inFrontOfNose(hatch);
    expect(hopOf(there)).toEqual({ can: "in", car: hatch });
    const view = readWorld(hop(there));
    expect(view.driving).toBe(cars.indexOf(hatch));
    expect(view.last).toBe(cars.indexOf(hatch));
    expect(view.person).toBeNull();
    expect(view.cars[view.driving!]!.snapshot).toEqual(readSim(createSim(hatch.tuning, theTrack, g.bays[cars.indexOf(hatch)]!)));
    expect(view.cars[0]!.snapshot).toEqual(carOf(out, "coupe"));
  });

  it("between two cars, each within reach, it is the nearer one they get into", () => {
    // In the Garage between the Hatchback and the Muscle car, whose flanks are about 2 m apart: 0.6 m off one's flank, then the other's.
    const byHatch = walked(0, lineOf(hatch) + footprint(hatch.tuning.car).half + 0.6);
    expect(hopOf(byHatch)).toEqual({ can: "in", car: hatch });
    const byMuscle = walked(0, lineOf(muscle) - footprint(muscle.tuning.car).half - 0.6);
    expect(hopOf(byMuscle)).toEqual({ can: "in", car: muscle });
    expect(readWorld(hop(byMuscle)).driving).toBe(cars.indexOf(muscle));
  });

  it("the car got into drives with its own Tuning: the Pickup out of its bay is a plain sim of the Pickup's", () => {
    let world = hop(inFrontOfNose(pickup));
    let sim = createSim(pickup.tuning, theTrack, g.bays[cars.indexOf(pickup)]!);
    // Its own engine, the 4.0 straight six, idling at 700 where the Coupé's turbo four idles at 900.
    expect(carOf(world, "pickup").engine.rpm).toBeCloseTo(700, 3);
    for (let i = 0; i < 3 * 60; i++) {
      world = stepWorld(world, { ...idle, throttle: 1 }, FRAME);
      sim = stepSim(sim, { ...idle, throttle: 1 }, FRAME);
      expect(carOf(world, "pickup")).toEqual(readSim(sim));
    }
    // Out through the front, past the Coupé on the next line, touching nothing.
    expect(fromGarage(carOf(world, "pickup").position).ahead).toBeGreaterThan(g.depth / 2 + 3);
    expect(carOf(world, "coupe")).toEqual(carOf(out, "coupe"));
  });

  it("and its own gearbox: flicked up as often as you like in Manual gears, the Pickup stops at fifth", () => {
    let world = after(hop(inFrontOfNose(pickup)), { throttle: 1 }, 1.5);
    let top = 0;
    for (let i = 0; i < 60; i++) {
      world = stepWorld(world, { ...idle, throttle: 1, manualGears: true, shiftUp: i % 2 === 0 }, FRAME);
      top = Math.max(top, carOf(world, "pickup").engine.gear);
    }
    expect(top).toBe(5);
  });

  it("the car left behind is solid to the car now driven: the Hatchback driven straight out at the Coupé's tail is stopped by it", () => {
    let world = hop(inFrontOfNose(hatch));
    const nose = footprint(hatch.tuning.car).front, tail = fromGarage(spot).ahead + footprint(coupe.tuning.car).back;
    let [touched, struck, furthest] = [false, 0, -Infinity];
    for (let i = 0; i < 4 * 60; i++) {
      world = stepWorld(world, { ...idle, throttle: 1 }, FRAME);
      const s = carOf(world, "hatch");
      touched ||= s.wall.touching;
      struck = Math.max(struck, s.wall.impact);
      furthest = Math.max(furthest, fromGarage(s.position).ahead + nose);
    }
    expect(touched).toBe(true);
    // It had 6 m to get going in: a real hit.
    expect(struck).toBeGreaterThan(2);
    // Its nose got up to the Coupé's tail, and no further in than a wall gives (0.45 m) and a substep's travel.
    expect(furthest).toBeGreaterThan(tail - 0.05);
    expect(furthest).toBeLessThan(tail + 0.58);
    expect(carOf(world, "hatch").wall.touching).toBe(true);
    // The Coupé stands where it was left.
    expect(carOf(world, "coupe")).toEqual(carOf(out, "coupe"));
  });
});

describe("cars are solid to each other however they meet", () => {
  // The sim asks the map about a car's four corners only. These are the meetings where none of the driven
  // car's corners is in the other car: the other's corners come in between them.

  it("a wider car nose to nose in line with a narrower one, its corners either side of it: the Pickup driven into the Hatchback's bay is stopped at its nose", () => {
    const cars = startingIn("pickup");
    const [pickup, hatch] = [cars[0]!, byId("hatch")];
    // The Pickup is the wider, by a hand each side: in line, its front corners pass outside the Hatchback's flanks.
    expect(footprint(pickup.tuning.car).half).toBeGreaterThan(footprint(hatch.tuning.car).half + 0.05);
    // On the apron 12 m out from the Hatchback's bay, on its line, facing in.
    const bay = g.bays[cars.indexOf(hatch)]!;
    let world = createWorld(theTrack, cars, { ...inFrontOf(bay, 12), yaw: bay.yaw + Math.PI });
    const nose = fromGarage(bay).ahead + footprint(hatch.tuning.car).front, mine = footprint(pickup.tuning.car).front;
    let [touched, struck, nearest] = [false, 0, Infinity];
    for (let i = 0; i < 5 * 60; i++) {
      world = stepWorld(world, { ...idle, throttle: 1 }, FRAME);
      const s = carOf(world, "pickup");
      touched ||= s.wall.touching;
      struck = Math.max(struck, s.wall.impact);
      nearest = Math.min(nearest, fromGarage(s.position).ahead - mine);
    }
    expect(touched).toBe(true);
    expect(struck).toBeGreaterThan(2);
    // Its nose got to the Hatchback's, and no further in than a wall gives (0.45 m) and a frame's travel.
    expect(nearest).toBeLessThan(nose + 0.05);
    expect(nearest).toBeGreaterThan(nose - 0.65);
    // Still held there with the Throttle down, and the Hatchback has not moved.
    expect(fromGarage(carOf(world, "pickup").position).ahead - mine).toBeGreaterThan(nose - 0.65);
    expect(carOf(world, "hatch")).toEqual(readSim(createSim(hatch.tuning, theTrack, bay)));
  });

  it("a car sliding broadside onto another's nose, which comes in at the middle of its flank: the Coupé is stopped there", () => {
    const cars = startingIn("coupe");
    const [coupe, hatch] = [cars[0]!, byId("hatch")];
    const bay = g.bays[cars.indexOf(hatch)]!;
    const { front, back, half } = footprint(coupe.tuning.car);
    // Across the front of the Hatchback's bay, its nose to the Garage's left, its middle on the bay's line: the
    // Hatchback's nose is between its bumpers with a metre and more to spare each way, and so are its neighbours' flanks.
    expect(Math.min(front, -back)).toBeGreaterThan(footprint(hatch.tuning.car).half + 1);
    // 7 m out and sliding in sideways at 10 m/s, the Handbrake on: it would slide 5 m and more.
    let world = createWorld(theTrack, cars, { ...inFrontOf(bay, 7), yaw: bay.yaw + Math.PI / 2, speed: 10, travel: bay.yaw + Math.PI });
    const nose = fromGarage(bay).ahead + footprint(hatch.tuning.car).front;
    let [touched, struck, nearest] = [false, 0, Infinity];
    for (let i = 0; i < 4 * 60; i++) {
      world = stepWorld(world, { ...idle, handbrake: 1 }, FRAME);
      const s = carOf(world, "coupe");
      touched ||= s.wall.touching;
      struck = Math.max(struck, s.wall.impact);
      nearest = Math.min(nearest, fromGarage(s.position).ahead);
    }
    expect(touched).toBe(true);
    expect(struck).toBeGreaterThan(2);
    // Its flank, half its width from its middle, got to the Hatchback's nose and no further in than a wall gives and a frame's travel.
    expect(nearest - half).toBeLessThan(nose + 0.05);
    expect(nearest - half).toBeGreaterThan(nose - 0.65);
    expect(carOf(world, "coupe").speed).toBe(0);
    expect(carOf(world, "hatch")).toEqual(readSim(createSim(hatch.tuning, theTrack, bay)));
  });
});

describe("a car left rolling", () => {
  const cars = startingIn("coupe");
  const spot = inFrontOf(g.bays[2]!);

  it("got out of at a crawl, it comes to rest by itself on the Handbrake, and is then left alone", () => {
    const rolling = hop(createWorld(theTrack, cars, { ...spot, speed: 1.5 }));
    expect(carOf(rolling, "coupe").speed).toBeCloseTo(1.5, 6);
    const stopped = after(rolling, {}, 3);
    const s = carOf(stopped, "coupe");
    expect(s.speed).toBe(0);
    expect(s.driven.handbrake).toBe(1);
    expect(s.driven.throttle).toBe(0);
    // It rolled on a little, straight out from the Garage: more than a hand's width, less than 3 m.
    const rolled = fromGarage(s.position).ahead - fromGarage(spot).ahead;
    expect(rolled).toBeGreaterThan(0.1);
    expect(rolled).toBeLessThan(3);
    expect(fromGarage(s.position).left).toBeCloseTo(fromGarage(spot).left, 3);
    // A second later it is the very same.
    expect(carOf(after(stopped, {}, 1), "coupe")).toEqual(s);
    // And the Player stood where they got out all the while.
    expect(readWorld(stopped).person).toEqual(readWorld(rolling).person);
  });
});

describe("a car left with its engine revving", () => {
  it("got out of at a standstill with the Throttle and the Handbrake held, the Driver comes off the Throttle and it is left on the Handbrake", () => {
    const cars = startingIn("coupe");
    const spot = inFrontOf(g.bays[2]!);
    // Stood on the Handbrake with the Throttle down: the clutch is out, the engine revs, the car does not move.
    const revving = after(createWorld(theTrack, cars, spot), { throttle: 1, handbrake: 1 }, 1);
    expect(carOf(revving, "coupe").speed).toBe(0);
    expect(carOf(revving, "coupe").driven.throttle).toBeGreaterThan(0.5);
    expect(carOf(revving, "coupe").engine.rpm).toBeGreaterThan(3000);
    const left = after(hop(revving), {}, 4);
    expect(readWorld(left).driving).toBeNull();
    const s = carOf(left, "coupe");
    // Its engine has come down to idle, not been left at the note it was got out on (heard for as long as the Player walked).
    const coupe = byId("coupe").tuning;
    expect(s.engine.rpm).toBeCloseTo(coupe.engines[coupe.car.engine]!.idleRpm, 0);
    expect(s.driven.throttle).toBe(0);
    expect(s.driven.handbrake).toBe(1);
    expect(s.speed).toBe(0);
    expect(s.position).toEqual({ x: spot.x, y: spot.y });
    // And then it is left alone: a second later it is the very same.
    expect(carOf(after(left, {}, 1), "coupe")).toEqual(s);
  });
});

describe("a car left at a crawl", () => {
  it("settles on its springs: got out of while braking in a turn, a few seconds on it leans no more and has no knock left to be heard", () => {
    const cars = startingIn("coupe");
    let world = after(createWorld(theTrack, cars, inFrontOf(g.bays[2]!)), { throttle: 1, steer: 1 }, 2);
    for (let i = 0; i < 600 && carOf(world, "coupe").speed >= 1.9; i++) world = stepWorld(world, { ...idle, brake: 1, steer: 1 }, FRAME);
    const out = hop(world);
    expect(readWorld(out).driving).toBeNull();
    const s = carOf(after(out, {}, 5), "coupe");
    expect(s.speed).toBe(0);
    expect(Math.hypot(s.accel.forward, s.accel.left)).toBeLessThan(0.05);
    expect(s.wall.impact).toBe(0);
  });
});

describe("the Garage's walls and a car's body", () => {
  // The sim asks the map about a car's four corners only, and a side wall is narrower than a car: its end
  // went between them, and a car drove lengthways into the wall (2026-12-10).
  const sides = g.walls.filter((w) => Math.abs(fromGarage(w).left) > g.width / 2);
  it.each(["coupe", "hatch", "muscle", "pickup"])("the %s driven nose-on at a side wall's end is stopped by it", (id) => {
    expect(sides).toHaveLength(2);
    for (const wall of sides) {
      const at = fromGarage(wall);
      // The wall's front end, as far out of the Garage as the wall reaches (it runs along the Garage's depth).
      const end = at.ahead + Math.max(wall.length, wall.width) / 2;
      const spot: Spawn = { ...byGarage(end + 12, at.left), yaw: g.yaw + Math.PI };
      const cars = startingIn(id);
      const stopped = after(createWorld(theTrack, cars, spot), { throttle: 0.4 }, 6);
      const s = carOf(stopped, id);
      const nose = fromGarage(s.position).ahead - footprint(byId(id).tuning.car).front;
      // Its nose is no further in than the wall gives (0.45 m), with a little for the frame.
      expect(nose).toBeGreaterThan(end - 0.6);
      expect(s.speed).toBeLessThan(1);
    }
  });
});

describe("Reset", () => {
  const cars = startingIn("coupe");
  const muscle = byId("muscle"), at = cars.indexOf(muscle);
  const spot = inFrontOf(g.bays[2]!);
  const start = createWorld(theTrack, cars, spot);
  /** Every car as new: the one at `driven` at the spawn, each other in its own bay. */
  const asNew = (driven: number) => cars.map((car, i) => readSim(createSim(car.tuning, theTrack, i === driven ? spot : g.bays[i]!)));

  it("in a car: it goes back to the spawn as new with the Player in it, and every other car to its own bay, the first car's included", () => {
    // Out of the Coupé, back past its tail and round to the Muscle car, into it, straight out of its bay past the Coupé and away to the left.
    const out = hop(start), line = fromGarage(g.bays[at]!).left;
    let world = walkTo(walkTo(out, byGarage(5.5, fromGarage(readWorld(out).person!).left)), byGarage(5.5, line));
    world = hop(walkTo(world, byGarage(footprint(muscle.tuning.car).front + 1, line)));
    world = after(after(world, { throttle: 1 }, 2), { throttle: 1, steer: 1 }, 1);
    expect(readWorld(world).driving).toBe(at);
    expect(carOf(world, "muscle").speed).toBeGreaterThan(5);
    expect(fromGarage(carOf(world, "muscle").position).ahead).toBeGreaterThan(g.depth / 2 + 3);
    const view = readWorld(resetWorld(world));
    expect(view.driving).toBe(at);
    expect(view.last).toBe(at);
    expect(view.person).toBeNull();
    expect(view.cars.map((c) => c.snapshot)).toEqual(asNew(at));
    // The world that was given is as it was.
    expect(carOf(world, "muscle").speed).toBeGreaterThan(5);
  });

  it("on foot: the Player is back in the car they were last in, at the spawn, and a car left rolling is back in its bay", () => {
    const walking = after(hop(after(start, { throttle: 1 }, 0.4)), { throttle: 1 }, 1);
    expect(readWorld(walking).person).not.toBeNull();
    const view = readWorld(resetWorld(walking));
    expect(view.driving).toBe(0);
    expect(view.last).toBe(0);
    expect(view.person).toBeNull();
    expect(view.cars.map((c) => c.snapshot)).toEqual(asNew(0));
  });

  it("with one car and no Garage it is the game's Reset: the sim made anew at the spawn", () => {
    const coupe = cars[0]!;
    const driven = after(createWorld(figureEight, [coupe]), { throttle: 1, steer: -1 }, 3);
    expect(readWorld(resetWorld(driven)).cars.map((c) => c.snapshot)).toEqual([readSim(createSim(coupe.tuning, figureEight, figureEight.spawn))]);
  });
});

describe("the world is never changed in place", () => {
  it("each function gives the next world and leaves the one it was given as it was", () => {
    const cars = startingIn("coupe");
    const driving = after(createWorld(theTrack, cars, { ...inFrontOf(g.bays[2]!), speed: 1 }), {}, 0.1);
    const walking = after(hop(driving), { throttle: 1 }, 0.2);
    for (const world of [driving, walking]) {
      const before = JSON.stringify(readWorld(world));
      stepWorld(world, { ...idle, throttle: 1, steer: 1 }, FRAME);
      hop(world);
      hopOf(world);
      resetWorld(world);
      expect(JSON.stringify(readWorld(world))).toBe(before);
    }
  });
});

describe("the world in the repair shop (DSM-55)", () => {
  const shop = stadium.garage!;

  it("whichever car the Player starts in, the others stand on the apron out front, clear of every wall and of each other", () => {
    for (const first of theCars) {
      const view = readWorld(createWorld(stadium, startingIn(first.id)));
      const parked = view.cars.filter((_, i) => i !== view.driving);
      expect(parked).toHaveLength(4);
      parked.forEach(({ spec, snapshot }, k) => {
        expect(snapshot.position, spec.name).toEqual({ x: shop.bays[k + 1]!.x, y: shop.bays[k + 1]!.y });
        expect(snapshot.wall.touching, `${spec.name} in bay ${k + 2}`).toBe(false);
        // Clear of the shop's walls with room to spare.
        for (const corner of cornersOf(spec, snapshot)) expect(pastBarrier(stadium, corner.x, corner.y, 0).depth, `${spec.name} in bay ${k + 2}`).toBeLessThan(-0.15);
      });
    }
  });

  it("the Player who gets out in front of the parked cars can walk into the shop through a door, back out, and get into one", () => {
    const cars = startingIn("muscle");
    const bay = shop.bays[2]!;
    const [c, s] = [Math.cos(bay.yaw), Math.sin(bay.yaw)];
    /** A spot `out` metres out from the shop's front wall on the line `left` metres to the left of the middle bay. */
    const spot = (out: number, left: number) => ({ x: bay.x + (out - 4.75) * c - left * s, y: bay.y + (out - 4.75) * s + left * c });
    // The Muscle car stopped 12 m out in front of the middle bay, and the Player out of it.
    let world = hop(createWorld(stadium, cars, { ...spot(12, 0), yaw: bay.yaw }));
    expect(readWorld(world).person).not.toBeNull();
    // Round the cars, along the gap behind them, in through door 3 to the middle of the floor, and back out.
    for (const to of [spot(12, 2.2), spot(1.2, 2.2), spot(1.2, 0), spot(-8, 0), spot(1.2, 0), spot(1.2, 2.2), spot(4.75, 2.2)]) {
      world = walkTo(world, to);
      const p = readWorld(world).person!;
      expect(Math.hypot(p.x - to.x, p.y - to.y), `to ${to.x.toFixed(1)}, ${to.y.toFixed(1)}`).toBeLessThan(0.3);
    }
    // Beside the middle car, and into it.
    expect(hopOf(world).can).toBe("in");
    const inside = readWorld(hop(world));
    expect(inside.cars[inside.driving!]!.spec.id).toBe(cars[2]!.id);
  });

  // The piers between the shop's doors are narrower than a car, as the box Garage's side walls were: the
  // world's pokes stop a car whose nose they come in between the corners of.
  const piers = shop.walls.filter((w) => Math.abs(w.y - (shop.y + shop.depth / 2)) < 0.1 && w.width < 1);
  it.each(["coupe", "hatch", "muscle", "pickup"])("the %s driven nose-on at a pier between two doors is stopped by it", (id) => {
    expect(piers).toHaveLength(3);
    for (const pier of piers) {
      const face = pier.y + pier.length / 2;
      for (const [throttle, speed] of [[0.4, 0], [1, 12]] as const) {
        // The car alone, so none parked on the apron stands in its way.
        const cars = [byId(id)];
        const stopped = after(createWorld(stadium, cars, { x: pier.x, y: face + 12, yaw: -Math.PI / 2, speed }), { throttle }, 4);
        const s = carOf(stopped, id);
        // Its nose is no further in than the wall gives (0.45 m), with a little for the frame.
        expect(s.position.y - footprint(byId(id).tuning.car).front, `${id} at ${speed} m/s, the pier at ${pier.x}`).toBeGreaterThan(face - 0.6);
      }
    }
  });
});
