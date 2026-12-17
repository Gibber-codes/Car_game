import type { Bay, Garage, Solid } from "./place";

/**
 * The repair shop from the Mobile Mechanic videos as a Garage (DSM-55), laid out from its Blender file's own
 * measurements: pure numbers, no three.js. Its look is `public/models/repair-shop.glb`, which
 * `tools/shop/export_shop.py` makes from that file; `garageView.ts` draws it.
 *
 * Every spot here is in the shop's own frame as Blender has it, metres: x across (+ to the Garage's left, as
 * it faces out), y front to back (the doors at -10, the back wall at +10), the floor's middle at (0, 0).
 */

/** Where the look is served from: the game's own folder, so the service worker keeps it for a phone with no signal. */
export const SHOP_MODEL = "/models/repair-shop.glb";

/** Inside the walls, metres: across the front, front to back, and up to the underside of the roof deck. */
export const SHOP_WIDTH = 22;
export const SHOP_DEPTH = 20;
export const SHOP_HIGH = 7.2;
/** How far the outside of the back wall is behind the floor's middle, metres. */
export const SHOP_BACK = 10.25;

/** How high a wall stops what is near the ground, metres: over a car's roof and the Player's head, under the roof. */
const WALL_HIGH = 4;

/** A box from x0 to x1 across and y0 to y1 front to back, in the shop's frame. */
type Box = readonly [x0: number, x1: number, y0: number, y1: number];

/**
 * What is solid, each more than twice as thick as a car's corner sinks into it (place.ts): the walls are drawn
 * 0.25 m thick, so each is solid 1.2 m thick about it. The back wall runs on 2.5 m behind the shop, to the
 * Stadium's tyre wall, so nothing gets behind it, and the side walls with it.
 */
export const SHOP_SOLIDS: readonly Box[] = [
  [-11.85, 11.85, 9.85, 12.75], // the back wall, to the tyre wall
  [-11.85, -10.65, -10.5, 12.75], // the west wall
  [10.65, 11.85, -10.5, 12.75], // the east wall
  // Across the front, the piers between the four doors (each door 3.45 m wide, its edges from Blender).
  [-7.09, -6.16, -10.5, -9.5],
  [-2.71, -1.79, -10.5, -9.5],
  [1.66, 2.59, -10.5, -9.5],
  [6.04, 11.85, -10.5, 2], // the office and the parts store, from door 4's edge to the east wall
  [9.79, 11.85, 1.7, 6.9], // the stair up to the mezzanine
  [8, 11.85, 8, 12.75], // the compressor room
  [-10.98, -7.36, 2.16, 9.98], // the tyre rack behind bay 1, along the back and the west wall
  // The 2-post lifts' columns, the two between bays 1 and 2 as one.
  [-11, -10.09, -5.1, -4.1],
  [-7.53, -5.72, -5.1, -4.1],
  [-3.16, -2.2, -5.1, -4.1],
];

/**
 * Where each car stands, nose out: all five side by side on the apron out front, one in front of each door and
 * the fifth in front of the reception, so the shop itself is only scenery. Each car's tail is over 2 m from the
 * front wall, room for the Player to walk between.
 */
export const SHOP_BAYS: readonly (readonly [x: number, y: number])[] = [
  [-8.8, -15],
  [-4.4, -15],
  [0, -15],
  [4.4, -15],
  [8.8, -15],
];

/**
 * The shop as a Garage, its floor's middle at (x, y) on the map and its open front facing `yaw` (radians).
 * The bays are numbered from the left as you look in, as the shop's own signs number them.
 */
export const shopAt = (x: number, y: number, yaw: number): Garage => {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  // The shop's front is its -y, so `ahead` is -y; its x is the Garage's left.
  const at = (sx: number, sy: number) => ({ x: x + -sy * cos - sx * sin, y: y + -sy * sin + sx * cos });
  const solid = ([x0, x1, y0, y1]: Box): Solid => ({ ...at((x0 + x1) / 2, (y0 + y1) / 2), yaw, length: y1 - y0, width: x1 - x0, high: WALL_HIGH });
  return {
    x, y, yaw,
    width: SHOP_WIDTH,
    depth: SHOP_DEPTH,
    high: SHOP_HIGH,
    bays: SHOP_BAYS.map(([sx, sy]): Bay => ({ ...at(sx, sy), yaw })),
    walls: SHOP_SOLIDS.map(solid),
    model: SHOP_MODEL,
  };
};
