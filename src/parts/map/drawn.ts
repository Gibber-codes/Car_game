import { garageAt } from "./garage";
import { smooth, smoothHigh, type Path, type Place, type Point } from "./place";
import { joins, parseRoads, ROAD_KINDS, type Road } from "./roads";
import saved from "./roads.json";

/** The angle each of the 8's straights makes with the x axis, radians: its loops are 35 m round about (±45, 0). */
const SPLAY = Math.asin(35 / 45);

// A road is never changed once made (the editor makes a new one for each change), so its smooth line is
// worked out once and kept.
const paths = new WeakMap<Road, Path>();
const outlines = new WeakMap<Road, Point[]>();

/** A drawn road as a path: a smooth line through its points, with its kind's width and surface, or its own. */
export const pathOf = (road: Road): Path => {
  let path = paths.get(road);
  if (path) return path;
  if (road.kind === "grass") throw new Error(`"${road.name}" is grass, not a road`);
  const closed = joins(road);
  path = {
    name: road.name,
    ...smoothHigh(road.through, closed, road.width ?? ROAD_KINDS[road.kind].width),
    closed,
    ...ROAD_KINDS[road.kind],
    ...(road.width !== undefined ? { width: road.width } : {}),
    ...(road.curb !== undefined ? { curb: road.curb } : {}),
    ...(road.bumpers !== undefined ? { bumpers: road.bumpers } : {}),
    ...(road.lines ? { lines: road.lines } : {}),
    ...(road.bridge ? { bridge: true } : {}),
  };
  paths.set(road, path);
  return path;
};

/** A drawn patch of grass's outline: a smooth closed line through its points. */
export const outlineOf = (road: Road): Point[] => {
  let outline = outlines.get(road);
  if (!outline) outlines.set(road, (outline = smooth(road.through, true)));
  return outline;
};

/** `place` with `roads` laid on it: the roads after its own paths, so its first path is still its main road, and the grass among its patches. */
export const withRoads = (place: Place, roads: Road[]): Place => ({
  ...place,
  paths: [...place.paths, ...roads.filter((r) => r.kind !== "grass").map(pathOf)],
  grass: [...(place.grass ?? []), ...roads.filter((r) => r.kind === "grass").map(outlineOf)],
});

/** What is drawn on the Map page and saved in roads.json: every road of the Stadium, the 8 first, and any grass. */
export const drawnRoads: Road[] = parseRoads(saved);

/**
 * The Stadium before any road is laid in it (decision 0017): the outer wall, 216 m by 128 m, with a
 * concrete floor inside it and no grass, and the car on the 8, 30 m back down the straight that runs up
 * and left through the crossing, pointing along it (as on the first figure 8: that straight leads into
 * the left loop, which turns left). The 8 is a road in roads.json: if it is moved, move the spawn here too.
 */
export const emptyLot: Place = {
  paths: [],
  grassGrip: 0.55,
  cones: [],
  wall: { x: 0, y: 0, rx: 108, ry: 64 },
  ground: "concrete",
  spawn: { x: 30 * Math.cos(SPLAY), y: -30 * Math.sin(SPLAY), yaw: Math.PI - SPLAY },
};

/**
 * The Stadium's Garage: at the bottom middle, its back against the tyre wall (which is at y -64 there, the
 * back wall's inner face at -61.5), facing up into the Stadium. Five bays, one for each of the game's cars; the 8's nearest edge is about
 * 21 m from its front, and no road is drawn near it: the plan marks it so none is.
 */
export const theGarage = garageAt(0, -57.75, Math.PI / 2, 5);

/** The Stadium as it stands before any road is laid: the empty lot with its Garage, whose walls are solid. The Map page draws on this. */
export const theLot: Place = { ...emptyLot, garage: theGarage, solids: theGarage.walls };

/** The track the game drives, the Stadium: the lot and its Garage with what is drawn laid on it. */
export const theTrack: Place = withRoads(theLot, drawnRoads);
