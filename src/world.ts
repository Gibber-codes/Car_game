import type { CarSpec } from "./parts/car/cars";
import { createSim, footprint, readSim, stepSim, type Controls, type Sim, type Snapshot, type Spawn } from "./parts/car/sim";
import { groundFor, pastSolid, SAME_LEVEL, SOLID_HIGH, withSolids, type Place, type Solid } from "./parts/map/place";
import { clearAt, standAt, stepPerson, type Person } from "./parts/person/walk";

/** Slower than this, m/s, the Player may get out of the car: a walking pace. Faster, the door stays shut. */
export const HOP_SPEED = 2;
/** How far out from the car's body the Player stands when they get out, metres: clear of the door, within reach of it. */
export const DOOR_GAP = 0.9;
/** On foot, a car whose body is within this of the Player, metres, is one they can get into: a step and an arm's length. */
export const DOOR_REACH = 1.8;
/** A frame counts for at most this long on foot, seconds, as the sim counts one for a car: a hitch or a tab come back is not walked through all at once. */
const LONGEST_FRAME = 0.1;

/**
 * The world: the game's state as one thing. Every car with a sim of its own, and the Player, who is in
 * one of them or out on foot. Pure, as the sim and the walk are: no three.js, no page. The game steps it
 * with the controls the HUD reads and draws what `readWorld` gives. It is plain data and never changed in
 * place: each function here returns the next world.
 */
export interface World {
  /** The place as it was given: its own solids are its walls, never the cars. */
  readonly place: Place;
  /** Where the car the Player drives starts, and where Reset puts it back. */
  readonly spawn: Spawn;
  readonly cars: readonly CarSpec[];
  /** Each car's own sim, in the cars' order. */
  readonly sims: readonly Sim[];
  /** Which car the Player is in, by its place in `cars`; null on foot. */
  readonly driving: number | null;
  /** The car the Player is in, or was last in. */
  readonly last: number;
  /** The Player on foot; null in a car. */
  readonly person: Person | null;
}

/** One car as the view and the HUD read it: what it is, and where it is and what it is doing now. */
/**
 * What the Player on foot asks for from the screen (first person, 2026-12-11): the joystick's push, `walk`
 * +1 forwards and `side` +1 to their left, each -1 to 1; and the look pad's drag since the last frame,
 * `turnBy` radians round (+ left) and `pitchBy` radians up.
 */
export interface Foot {
  walk: number;
  side: number;
  turnBy: number;
  pitchBy: number;
}

export interface WorldCar {
  spec: CarSpec;
  snapshot: Snapshot;
}

/** What `readWorld` gives each frame. */
export interface WorldView {
  /** Every car, in the cars' order. */
  cars: readonly WorldCar[];
  /** Which of `cars` the Player is in, by its place in the list; null on foot. */
  driving: number | null;
  /** Which the Player is in, or was last in: the one Reset takes back to the spawn. */
  last: number;
  /** The Player on foot; null in a car. */
  person: Person | null;
}

/** Nothing pressed but the Handbrake: how a car the Player is not in is brought to rest. */
const PARKED: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: 1, clutchKick: false, manualGears: false, shiftUp: false, shiftDown: false };

// A sim is never changed once made, so what is read off one is worked out once and kept: a car standing
// in its bay is read every frame and costs nothing.
const snapshots = new WeakMap<Sim, Snapshot>();
const snapshotOf = (sim: Sim) => {
  let snapshot = snapshots.get(sim);
  if (!snapshot) snapshots.set(sim, (snapshot = readSim(sim)));
  return snapshot;
};

const boxes = new WeakMap<Sim, Solid>();
/**
 * A car as something solid: the sim's own box for its body (`footprint`), where the car is, turned as it is
 * and at its height. The box's middle is not the car's: the centre of mass sits a little off it.
 */
const boxOf = (sim: Sim): Solid => {
  let box = boxes.get(sim);
  if (box) return box;
  const { front, back, half } = footprint(sim.tuning.car);
  const { position, yaw, height } = snapshotOf(sim);
  const middle = (front + back) / 2;
  box = { x: position.x + middle * Math.cos(yaw), y: position.y + middle * Math.sin(yaw), yaw, length: front - back, width: 2 * half, z: height };
  boxes.set(sim, box);
  return box;
};

/** A body leaning from less than this, m/s², is at rest on its springs: under a fiftieth of a degree drawn. The sim's lag never reaches a plain 0. */
const AT_REST = 0.01;

/**
 * Whether a car the Player is not in still has to be stepped: it is moving (the sim holds one at rest dead
 * still, so anything at all is moving), its Driver is still on the Throttle, as when the Player got out of
 * one stood revving on the Handbrake, or something of it has not yet come to rest though the car has: its
 * engine above idle, its body still leaning on its springs, a knock on a wall not yet cleared. A car left
 * the moment it stopped kept all three for as long as the Player walked: the engine heard held at that
 * note, the body drawn leaning, the thump heard every frame (2026-12-10). A car standing in its bay is
 * none of these, and is never stepped.
 */
const unsettled = (sim: Sim) => {
  const { speed, yawRate, driven, engine, accel, wall } = snapshotOf(sim);
  if (speed > 0 || yawRate !== 0 || driven.throttle > 0 || wall.impact > 0) return true;
  // A rounding's width over idle is idle (the Pickup stands at 700.0000000000001).
  return engine.rpm > sim.tuning.engines[sim.tuning.car.engine]!.idleRpm + 1 || Math.hypot(accel.forward, accel.left) > AT_REST;
};

/** A box's four corners on the map. */
const cornersOf = (box: Solid) => {
  const cos = Math.cos(box.yaw), sin = Math.sin(box.yaw);
  return ([[1, 1], [1, -1], [-1, 1], [-1, -1]] as const).map(([a, l]) => {
    const along = (a * box.length) / 2, across = (l * box.width) / 2;
    return [box.x + along * cos - across * sin, box.y + along * sin + across * cos] as const;
  });
};

/** How thick a wall stood at another car's corner is, metres: more than twice anything sinks into it, with room to spare. */
const POKE_DEEP = 6;
/** How far such a wall runs on past each end of the face it stands against, metres: further than the car turns or slides along it in a frame. */
const POKE_PAST = 1;

/**
 * The walls that stand in for the other cars' corners, for the car whose box is `mine`, this frame.
 *
 * The sim asks the map only about a car's own four corners, which is enough against a wall but not against
 * another car: a wider car in line with a narrower one has its corners either side of it, and a car sliding
 * broadside onto another's nose has them far apart, so the other car's corners come in between them and
 * nothing is felt (the Muscle car drove clean through the Hatchback, 2026-12-10). So for each corner of
 * another car that is inside this car's body as the frame begins, a wall is stood there for the frame: flat
 * against the face of this car the corner came in by, and as far inside that face as the corner is. This
 * car's own two corners on that face are then in the wall by that much, and the sim pushes them back out
 * of it as it would off any wall. It is the push of a flat wall, not of a corner: it stops the car and
 * turns it less than the real thing would.
 */
const pokes = (mine: Solid, others: readonly Solid[]): Solid[] => {
  const walls: Solid[] = [];
  const reach = Math.hypot(mine.length, mine.width) / 2;
  for (const other of others) {
    // Too far off for any corner of it to be in here, or on another level (up on a bridge this car is beneath).
    if (Math.hypot(other.x - mine.x, other.y - mine.y) > reach + Math.hypot(other.length, other.width) / 2) continue;
    if (Math.abs((other.z ?? 0) - (mine.z ?? 0)) > SOLID_HIGH) continue;
    for (const [x, y] of cornersOf(other)) {
      // How far in it is, and the way it would go back out: square through the face it came in by, from the other car's middle.
      const { depth, nx, ny } = pastSolid(mine, x, y, [other.x, other.y]);
      if (depth <= 0) continue;
      // Along this car's length, or across it: half its size that way, and the face's own length.
      const lengthways = Math.abs(nx * Math.cos(mine.yaw) + ny * Math.sin(mine.yaw)) > 0.5;
      const out = (lengthways ? mine.length : mine.width) / 2, face = lengthways ? mine.width : mine.length;
      // The wall's near side is `depth` inside that face, and it stands on outwards from there, over the other car.
      const middle = out - depth + POKE_DEEP / 2;
      walls.push({ x: mine.x + middle * nx, y: mine.y + middle * ny, yaw: Math.atan2(ny, nx), length: POKE_DEEP, width: face + 2 * POKE_PAST, z: mine.z });
    }
  }
  return walls;
};

/**
 * The place as car `i` meets it: the place's own solids (the Garage's walls), every other car as a box
 * where each stands now, and a wall for each corner of any of them that is inside this car (`pokes`): the
 * Garage's side walls are narrower than a car, so a wall's end goes between a car's corners as another
 * car's does. Never its own box, or it would be inside itself. With no other car and nothing solid on the
 * place it is the place itself.
 */
const around = (world: World, i: number): Place => {
  const own = world.place.solids ?? [];
  if (world.sims.length === 1 && !own.length) return world.place;
  const others = world.sims.filter((_, k) => k !== i).map(boxOf);
  return withSolids(world.place, [...own, ...others, ...pokes(boxOf(world.sims[i]!), [...others, ...own])]);
};

/** The place as the Player on foot meets it: the place's own solids and every car, where each stands now. */
const onFoot = (world: World): Place => withSolids(world.place, [...(world.place.solids ?? []), ...world.sims.map(boxOf)]);

/**
 * Where the Player would stand on getting out of car `i`: beside the driver's door, on the car's left,
 * DOOR_GAP out from the middle of its flank; if something solid is there, the same on its right; else
 * behind it; else in front. Nowhere (undefined) if all four are taken. A spot has room when a body there
 * is clear of every wall and car, and its ground is on the car's own level: beside a car stopped at a
 * bridge's edge the nearest ground may be the floor far below, and the Player is not dropped onto it.
 */
const wayOut = (world: World, i: number): Person | undefined => {
  const sim = world.sims[i]!;
  const { front, back, half } = footprint(sim.tuning.car);
  const { position, yaw, height } = snapshotOf(sim);
  const cos = Math.cos(yaw), sin = Math.sin(yaw), middle = (front + back) / 2;
  const place = onFoot(world);
  for (const [ahead, left] of [[middle, half + DOOR_GAP], [middle, -half - DOOR_GAP], [back - DOOR_GAP, 0], [front + DOOR_GAP, 0]] as const) {
    const x = position.x + ahead * cos - left * sin, y = position.y + ahead * sin + left * cos;
    if (Math.abs(groundFor(place, x, y, height) - height) <= SAME_LEVEL && clearAt(place, x, y, height)) return standAt(place, x, y, yaw, height);
  }
  return undefined;
};

/**
 * The car the Player on foot would get into: the one whose body is nearest them, if it is within DOOR_REACH
 * and stands on their own level (a car up on a bridge is out of reach of someone beneath it). The first in
 * the cars' order if two are as near. None (undefined) if no car is that near, or they are in a car.
 */
const carInReach = (world: World): number | undefined => {
  const me = world.person;
  if (!me) return undefined;
  let nearest: number | undefined, least = Infinity;
  world.sims.forEach((sim, i) => {
    if (Math.abs(snapshotOf(sim).height - me.z) > SAME_LEVEL) return;
    // How far off its body's nearest face or corner is: the map's own measure of a box, which is how deep in, the other way.
    const away = -pastSolid(boxOf(sim), me.x, me.y).depth;
    if (away <= DOOR_REACH && away < least) [nearest, least] = [i, away];
  });
  return nearest;
};

/** What the hop button would do now, for its label: get `out` of `car`, get `in` to `car`, or nothing (`can` null) and `why`. */
export interface Hop {
  can: "out" | "in" | null;
  /** The car they would get out of or into; the one they are kept in when they cannot get out. */
  car?: CarSpec;
  why?: "too fast" | "no car near" | "no room";
}

/**
 * What the hop button would do if pressed now. In a car: out, unless it is going HOP_SPEED or faster (too
 * fast) or there is nowhere to stand on any side of it (no room). On foot: into the nearest car within
 * DOOR_REACH, or nothing with no car near.
 */
export const hopOf = (world: World): Hop => {
  if (world.driving !== null) {
    const car = world.cars[world.driving]!;
    if (snapshotOf(world.sims[world.driving]!).speed >= HOP_SPEED) return { can: null, car, why: "too fast" };
    return wayOut(world, world.driving) ? { can: "out", car } : { can: null, car, why: "no room" };
  }
  const near = carInReach(world);
  return near === undefined ? { can: null, why: "no car near" } : { can: "in", car: world.cars[near]! };
};

/**
 * The hop button pressed. In a car going slower than HOP_SPEED, the Player gets out and stands beside it
 * (`wayOut`), facing the way it faces; the car is left where it is, and `stepWorld` brings it to rest if it was rolling.
 * On foot, they get into the nearest car within DOOR_REACH (`carInReach`): it is the car driven from then
 * on, as it stands and with its own Tuning. Anything else (too fast, no room to stand, no car near), the
 * world as it was, the very same one.
 */
export const hop = (world: World): World => {
  if (world.driving !== null) {
    if (snapshotOf(world.sims[world.driving]!).speed >= HOP_SPEED) return world;
    const person = wayOut(world, world.driving);
    return person ? { ...world, driving: null, person } : world;
  }
  const near = carInReach(world);
  return near === undefined ? world : { ...world, driving: near, last: near, person: null };
};

/**
 * Every car as new, each a sim of its own Tuning: the one at `driven` at the spawn, each other at rest in
 * the bay of the place's Garage that has its place in the list.
 */
const asNew = (place: Place, cars: readonly CarSpec[], spawn: Spawn, driven: number): Sim[] =>
  cars.map((car, i) => createSim(car.tuning, place, i === driven ? spawn : place.garage!.bays[i]!));

/**
 * `cars` with the one called `id` put first, the rest in their order: the world starts the Player in the
 * first car at the spawn and stands the others in the Garage. With no id, or one no car has, the list as it
 * is. The game takes the id from its address (`/?car=coupe`), so a phone test that needs a Burnout or a
 * Drift starts in the drift car, whatever the Road car is tuned to do.
 */
export const startingIn = <C extends { id: string }>(cars: readonly C[], id: string | null | undefined): readonly C[] => {
  const first = cars.find((c) => c.id === id);
  return first && first !== cars[0] ? [first, ...cars.filter((c) => c !== first)] : cars;
};

/**
 * A world on `place` with these cars, each with a sim of its own Tuning. The Player starts in the first,
 * at `spawn` (the place's own if none is given), as the game has always started. Every other car stands at
 * rest in the bay of the place's Garage that has its place in the list (the second car in the second bay;
 * the first bay is the first car's own, empty at the start). A car with no bay to stand in is left out: on
 * a place with no Garage there is only the first.
 */
export const createWorld = (place: Place, cars: readonly CarSpec[], spawn: Spawn = place.spawn): World => {
  const first = cars[0];
  if (!first) throw new Error("The world has no car: it needs one for the Player to start in");
  const bays = place.garage?.bays ?? [];
  const kept = cars.filter((_, i) => i === 0 || bays[i]);
  return { place, spawn, cars: kept, sims: asNew(place, kept, spawn, 0), driving: 0, last: 0, person: null };
};

/**
 * Reset: the car the Player is in, or was last in if they are on foot, goes back to the spawn as new with
 * the Player in it, and every other car back to its own bay as new (the first car's bay, empty at the
 * start, is where it goes once another car is the one driven).
 */
export const resetWorld = (world: World): World => ({ ...world, sims: asNew(world.place, world.cars, world.spawn, world.last), driving: world.last, person: null });

/**
 * The world `dt` seconds on, for the controls the HUD reads. The car the Player is in is stepped with
 * them, as the game steps its one sim; every other car is solid to it (`around`). A car the Player is not
 * in that is still moving is stepped with nothing pressed but the Handbrake until it rests, and then left
 * alone: a parked car costs nothing.
 *
 * On foot no car is driven and the Player walks: by `foot`, the joystick and the look pad (first person,
 * 2026-12-11), and by the keys' controls as well: the wheel turns them (+1 left), the Throttle walks them
 * forwards and the Brake backwards, the Brake winning if both are held. The two together are never more than
 * one push. Every car and wall stops them. Nothing else does anything: the Handbrake's button sends a light
 * Throttle with itself, to keep an engine revving (the HUD's `HAND_REVS`), and that is not a step; a thumb on
 * the Throttle as well is. In a car `foot` is nothing.
 */
export const stepWorld = (world: World, controls: Controls, dt: number, foot?: Foot): World => {
  const sims = world.sims.map((sim, i) => {
    if (i !== world.driving && !unsettled(sim)) return sim;
    return stepSim({ ...sim, place: around(world, i) }, i === world.driving ? controls : PARKED, dt);
  });
  // By where the cars stood as the frame began, as each car met the others.
  const forwards = controls.handbrake > 0 && controls.throttle < 1 ? 0 : controls.throttle;
  const keys = controls.brake > 0 ? -controls.brake : forwards;
  const steps = { turn: controls.steer, walk: keys + (foot?.walk ?? 0), side: foot?.side ?? 0, turnBy: foot?.turnBy ?? 0, pitchBy: foot?.pitchBy ?? 0 };
  const person = world.person && stepPerson(world.person, steps, Math.min(dt, LONGEST_FRAME), onFoot(world));
  return { ...world, sims, person };
};

/** What the view and the HUD need of the world this frame. */
export const readWorld = (world: World): WorldView => ({
  cars: world.cars.map((spec, i) => ({ spec, snapshot: snapshotOf(world.sims[i]!) })),
  driving: world.driving,
  last: world.last,
  person: world.person,
});
