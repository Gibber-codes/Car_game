import type { Bay, Garage, Solid } from "./place";

/**
 * The Garage laid out: where its floor, its bays and its walls are, from where it stands and the way it
 * faces. Pure numbers, no three.js: `garageView.ts` draws it, `drawn.ts` says where the Stadium's is, and
 * the walls are solid to `pastBarrier` once they are among a place's `solids`.
 */

/** How wide a bay is, metres: a car and room to walk round it and open its door. */
export const BAY_WIDTH = 3.6;
/** The floor, front to back, metres: the longest car (5.2 m) with room at its nose and its tail. */
export const GARAGE_DEPTH = 7.5;
/** How high the roof's underside is, metres: the Chase cam rides 2.6 m up and must fit under it. */
export const GARAGE_HIGH = 4;
/**
 * How thick each side wall is, metres. A car's corner sinks 0.45 m into a wall before it is stopped, and the
 * way out of a box is its nearest face: a wall under twice that thick would let a hard hit out the far side.
 */
export const SIDE_WALL = 1.2;
/** How thick the back wall is, metres: it fills the gap back to the Stadium's tyre wall, so nothing gets behind the Garage. */
export const BACK_WALL = 2.5;

/**
 * A Garage whose floor's middle is at (x, y), its open front facing `yaw` (radians), with `bays` bays side
 * by side across it. `width` and `depth` are the floor inside the walls.
 *
 * The bays are numbered from the left as you look in through the front (the Garage's own right, as it faces
 * out), each the middle of where a car stands: half way back, its nose out. A car 5.2 m long stands wholly
 * on the floor there with its tail clear of the back wall, even one put down by a centre of mass half a
 * metre off its middle.
 *
 * The walls are the back, then the left side, then the right (as the Garage faces out), each a Solid turned
 * as the Garage is. The side walls run on back through the back wall's thickness, so the corner of the room
 * has no face that pushes a car into the other wall.
 */
export const garageAt = (x: number, y: number, yaw: number, bays = 4): Garage => {
  const width = bays * BAY_WIDTH;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  /** A spot `ahead` metres towards the front of the floor's middle and `left` metres to the Garage's left. */
  const at = (ahead: number, left: number) => ({ x: x + ahead * cos - left * sin, y: y + ahead * sin + left * cos });
  const high = GARAGE_HIGH;
  const side = (way: number): Solid => ({ ...at(-BACK_WALL / 2, (way * (width + SIDE_WALL)) / 2), yaw, length: GARAGE_DEPTH + BACK_WALL, width: SIDE_WALL, high });
  return {
    x, y, yaw, width,
    depth: GARAGE_DEPTH,
    high,
    bays: Array.from({ length: bays }, (_, i): Bay => ({ ...at(0, (i - (bays - 1) / 2) * BAY_WIDTH), yaw })),
    walls: [{ ...at(-(GARAGE_DEPTH + BACK_WALL) / 2, 0), yaw, length: BACK_WALL, width: width + 2 * SIDE_WALL, high }, side(1), side(-1)],
  };
};
