import { figureEight, smooth, smoothHigh, type Path, type Place, type Point } from "./place";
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

/** What is drawn on the Map page and saved in roads.json: every road, the figure 8 among them, and the grass. */
export const drawnRoads: Road[] = parseRoads(saved);

/** The place before anything is drawn on it: the tyre wall with concrete inside it, and where the car starts. */
export const emptyLot: Place = { ...figureEight, paths: [], ground: "concrete" };

/** The track the game drives: the empty lot with what is drawn laid on it. */
export const theTrack: Place = withRoads(emptyLot, drawnRoads);
