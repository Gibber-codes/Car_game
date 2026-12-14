import { groundFor, heightAt, pastBarrier, type Place } from "../map/place";

/**
 * The Player on foot: where they stand and how they walk about a place. Pure, as the car's sim is: it knows
 * nothing of three.js or the page, and reads the map only through `place.ts`. Metres and seconds, the car's
 * frame (x and y on the ground, +y left, +yaw counter-clockwise, radians).
 */
export interface Person {
  /** Where they stand, the middle of their body. */
  x: number;
  y: number;
  /** How high the ground under them is. */
  z: number;
  /** The way they face, and look. */
  yaw: number;
  /** How far up they look, radians: 0 level, up positive, never past `WALK.lookUp` either way. Their eyes are the camera on foot. */
  pitch: number;
  /** How fast they are walking the way they face, m/s: backwards is negative. It is their legs' pace, kept up against a wall. */
  speed: number;
  /** How fast they are stepping sideways, m/s: to their left is positive. */
  side: number;
  /** How far through a stride they are, radians (0 to 2π), for the legs. */
  stride: number;
}

/**
 * What the Player asks of their legs: `turn` +1 left, -1 right, at `WALK.turn` (a key held); `walk` +1
 * forwards, -1 backwards; `side` +1 a step to their left, -1 to their right. Each -1 to 1, and anything past
 * that is taken as 1. And of their eyes, from a finger dragged on the look pad: `turnBy` radians round, left
 * positive, and `pitchBy` radians up, each this once, however long the frame.
 */
export interface Steps {
  turn: number;
  walk: number;
  side?: number;
  turnBy?: number;
  pitchBy?: number;
}

/** How the Player walks. Every number is a first guess, to tune. */
export const WALK = {
  /** Forwards, m/s: a jog. The Stadium is 216 m long and the Garage far from the track, so a stroll would bore. */
  jog: 5,
  /** Backwards, m/s: half the jog, as nobody runs backwards. */
  back: 2.5,
  /** Sideways, m/s: a quick side-step, a little under the jog. */
  side: 4,
  /** The furthest up or down they look, radians: about 70 degrees. */
  lookUp: 1.2,
  /** Turning on the spot, radians a second: about 150 degrees, so round to face the other way in a little over a second. */
  turn: 2.6,
  /** Seconds from rest to the jog, and from the jog back to rest: quick enough to feel like feet, not a car. */
  pickUp: 0.25,
  /** The body's round, metres from its middle: this near a wall is as near as they get. */
  body: 0.35,
  /** The ground one stride covers, metres: both legs forward once each. */
  stride: 1.6,
  /** The furthest they go before what is solid is asked about again, metres: well under any wall's thickness, so a long frame never carries them through one. */
  step: 0.05,
};

// Sixteen spots round the body's edge and its middle, each asked of the map on its own: a body is in
// something where any of them is. Sixteen leaves a box's corner a few centimetres into the round at most.
const ROUND: (readonly [number, number])[] = [
  ...Array.from({ length: 16 }, (_, k) => [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)] as const),
  [0, 0],
];
/** How many times a body is put back out in one step: once for a wall, again for the second wall of a corner. */
const PASSES = 4;

/** How far the body at (x, y), on ground `z` high, is into something solid at the spot of its round it is deepest in, and the way back out. */
const deepest = (place: Place, x: number, y: number, z: number) => {
  let deep = { depth: 0, nx: 0, ny: 0 };
  for (const [ux, uy] of ROUND) {
    // With their own middle, as the car asks for its corners: a raised road's barrier then holds them on the road they are on.
    const hit = pastBarrier(place, x + ux * WALK.body, y + uy * WALK.body, z, [x, y]);
    if (hit.depth > deep.depth) deep = hit;
  }
  return deep;
};

/**
 * Where a body at (x, y) stands once it is out of everything solid: moved back along the way out the map
 * gives, square to the wall, so what is left of a step at a slant carries them along it.
 */
const putClear = (place: Place, x: number, y: number, z: number): [x: number, y: number] => {
  for (let pass = 0; pass < PASSES; pass++) {
    const { depth, nx, ny } = deepest(place, x, y, z);
    if (depth <= 0) break;
    x += depth * nx;
    y += depth * ny;
  }
  return [x, y];
};

/** Whether a body stood at (x, y) would be clear of everything solid, on the ground nearest `z` (the lowest if none): somewhere to get out of a car. */
export const clearAt = (place: Place, x: number, y: number, z?: number) => deepest(place, x, y, groundFor(place, x, y, z)).depth <= 0;

/** The Player put down at rest at (x, y) facing `yaw`, on the ground nearest `z` (the lowest there if none, so under a bridge it is the floor). */
export const standAt = (place: Place, x: number, y: number, yaw: number, z?: number): Person => ({ x, y, z: groundFor(place, x, y, z), yaw, pitch: 0, speed: 0, side: 0, stride: 0 });

const whole = (v: number) => Math.max(-1, Math.min(1, v || 0));

/**
 * The Player `dt` seconds on: turned, their pace eased towards what `steps` asks, forwards and sideways (on a
 * slant no faster than the jog), moved the way they face and to the side,
 * and never left inside anything solid (the tyre wall, a bumper, a column, a raised road's barrier, the
 * place's solids): where their round would be in something they are put back out of it, so they slide along
 * a wall and stop square against one. They stand on the ground nearest the height they were at, so on a
 * bridge they stay on it and under it they stay under. Taken in steps of `WALK.step` at most, whatever dt.
 */
export const stepPerson = (p: Person, steps: Steps, dt: number, place: Place): Person => {
  const turn = whole(steps.turn), walk = whole(steps.walk), aside = whole(steps.side ?? 0);
  // The pace asked for, forwards and to the left, held to the jog on a slant.
  let want = walk * (walk > 0 ? WALK.jog : WALK.back), wantSide = aside * WALK.side;
  const asked = Math.hypot(want, wantSide);
  if (asked > WALK.jog) [want, wantSide] = [(want * WALK.jog) / asked, (wantSide * WALK.jog) / asked];
  const time = Math.max(0, dt || 0);
  const n = Math.max(1, Math.ceil((time * WALK.jog) / WALK.step));
  const h = time / n;
  // The most the pace changes in one step.
  const gain = (WALK.jog / WALK.pickUp) * h;
  let { x, y, z, yaw, speed, stride } = p;
  let side = p.side ?? 0;
  // The look pad's drag is a turn of the head, all at once, not a pace.
  yaw += steps.turnBy || 0;
  const pitch = Math.max(-WALK.lookUp, Math.min(WALK.lookUp, (p.pitch ?? 0) + (steps.pitchBy || 0)));
  for (let i = 0; i < n; i++) {
    yaw += turn * WALK.turn * h;
    // Onto the pace asked for itself once it is within reach, so at rest they are at rest, not creeping.
    const off = Math.hypot(want - speed, wantSide - side);
    if (off <= gain) [speed, side] = [want, wantSide];
    else [speed, side] = [speed + ((want - speed) * gain) / off, side + ((wantSide - side) * gain) / off];
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    [x, y] = putClear(place, x + (speed * cos - side * sin) * h, y + (speed * sin + side * cos) * h, z);
    z = heightAt(place, x, y, z);
    // By their legs' pace: held against a wall they jog on the spot, as they would.
    stride = (stride + ((Math.hypot(speed, side) * h) / WALK.stride) * 2 * Math.PI) % (2 * Math.PI);
  }
  return { x, y, z, yaw, pitch, speed, side, stride };
};
