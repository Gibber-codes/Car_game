import { smooth, smoothHigh, type Path, type Place, type Point } from "./place";
import { joins, parseRoads, ROAD_KINDS, type Road } from "./roads";
import saved from "./roads.json";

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
 * The Stadium before any road is laid in it (decision 0015): the outer wall, 320 m by 200 m, with a
 * concrete floor inside it and no grass, and the car on the pit apron at the foot of the Ramp up,
 * facing along it. The apron and the Ramp are roads in roads.json: if they are moved, move the spawn here too.
 */
export const emptyLot: Place = {
  paths: [],
  grassGrip: 0.55,
  cones: [],
  wall: { x: 0, y: 0, rx: 160, ry: 100 },
  ground: "concrete",
  spawn: { x: -50, y: -82.6, yaw: 0 },
};

/** The track the game drives, the Stadium: the empty lot with what is drawn laid on it. */
export const theTrack: Place = withRoads(emptyLot, drawnRoads);
