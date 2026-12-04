import type { Dot, More, Path } from "./place";

// What is drawn on the Map page, as it is kept in roads.json: the roads, and the patches of grass.
// Nothing here reads place.ts's code (its types only), so the dev server's save (mapRoads.ts) can check
// the file's shape without loading the track.

/** The kinds of road: a wide asphalt one, and a small concrete one with yellow dashes along its edges. */
export type RoadKind = "asphalt" | "concrete";
/** A kind of thing drawn: a road, or grass, a patch of it laid on the ground. */
export type Kind = RoadKind | "grass";

/**
 * One thing drawn: its kind and the points it runs smoothly through, in metres. A road's points are its
 * centreline; a patch of grass's are its outline, which always joins back to its start. A point may
 * carry a curve handle after its x and y, and last of all what else it says of itself, its height and its
 * width, and how far it leans, `t` (place.ts's Dot and More): `[x, y]`, `[x, y, hx, hy]`, `[x, y, { "z": 3 }]`, `[x, y, hx, hy, { "z": 3, "w": 11, "t": 8 }]`.
 */
export interface Road {
  name: string;
  kind: Kind;
  /** A road that joins back to its start, as the figure 8 does. */
  closed?: boolean;
  /** A road's own width, metres, in place of its kind's: how wide it is at every dot that does not say its own. */
  width?: number;
  /** A road's red-and-white curb beyond each edge, metres. */
  curb?: number;
  /** How far off a road's edge its bumpers stand on the outside of its bends, metres. */
  bumpers?: number;
  /** An asphalt road outlined in yellow: its two edge lines painted yellow, not white. */
  lines?: "yellow";
  /** A bridge: where the road is high enough it stands on columns, with the floor open beneath it, not on a bank. */
  bridge?: true;
  through: Dot[];
}

/** What each kind of road lays down. The widths are first picks: asphalt as wide as the 8, concrete a third of it. */
export const ROAD_KINDS: Record<RoadKind, Required<Pick<Path, "width" | "curb" | "grass" | "surface">>> = {
  asphalt: { width: 18, curb: 0, grass: 0, surface: "tarmac" },
  concrete: { width: 6, curb: 0, grass: 0, surface: "concrete" },
};

/** The most things kept, and the most points in one; the editor stops at the same numbers. */
export const MOST_ROADS = 60;
export const MOST_POINTS = 80;
/** The narrowest and widest a road can be, metres. */
export const NARROWEST = 2;
export const WIDEST = 40;
/** No point is further than this from the middle, metres: well past any wall. */
const FURTHEST = 400;
/** The most a road can lean at a dot, degrees, either way. */
export const STEEPEST = 30;
/** The highest a road can be at a dot, metres. */
export const HIGHEST = 30;

/** Whether its line joins back to its start: a patch of grass, or a road that says so. */
export const joins = (road: Pick<Road, "kind" | "closed">) => road.kind === "grass" || !!road.closed;
/** The fewest points it can have: three to go round, two for a line. */
export const fewest = (road: Pick<Road, "kind" | "closed">) => (joins(road) ? 3 : 2);
/** How wide a road is, metres: its own width, or its kind's. */
export const widthOf = (road: Road) => (road.kind === "grass" ? 0 : (road.width ?? ROAD_KINDS[road.kind].width));

/** The things in `value`, checked; throws an Error saying what is wrong with the first one that is. */
export const parseRoads = (value: unknown): Road[] => {
  if (!Array.isArray(value)) throw new Error("the roads are not a list");
  if (value.length > MOST_ROADS) throw new Error(`more than ${MOST_ROADS} roads`);
  const names = new Set<string>();
  return value.map((road, i) => {
    const { name, kind, closed, width, curb, bumpers, lines, bridge, through } = (road ?? {}) as Partial<Record<keyof Road, unknown>>;
    if (typeof name !== "string" || !/^[a-z0-9 ]{1,40}$/.test(name)) throw new Error(`road ${i + 1} has no plain name`);
    if (names.has(name)) throw new Error(`two roads are named "${name}"`);
    names.add(name);
    if (kind !== "asphalt" && kind !== "concrete" && kind !== "grass") throw new Error(`"${name}" is not asphalt, concrete or grass`);
    if (closed !== undefined && typeof closed !== "boolean") throw new Error(`"${name}" is neither closed nor open`);
    const size = (v: unknown, what: string, least: number, most: number) => {
      if (v === undefined) return undefined;
      if (kind === "grass") throw new Error(`"${name}" is grass, which has no ${what}`);
      if (typeof v !== "number" || !(v >= least) || !(v <= most)) throw new Error(`"${name}" needs a ${what} of ${least} to ${most} m`);
      return Math.round(v * 10) / 10;
    };
    const sizes = { width: size(width, "width", NARROWEST, WIDEST), curb: size(curb, "curb", 0, 3), bumpers: size(bumpers, "bumper gap", 0, 20) };
    // Only asphalt is outlined: a concrete road's paint is its own yellow dashes.
    if (lines !== undefined && (lines !== "yellow" || kind !== "asphalt")) throw new Error(`"${name}" can only have yellow lines, on asphalt`);
    if (bridge !== undefined && (bridge !== true || kind === "grass")) throw new Error(`"${name}" can only be a bridge as a road, with "bridge": true`);
    const round = kind !== "grass" && closed === true;
    const least = fewest({ kind, closed: round });
    if (!Array.isArray(through) || through.length < least || through.length > MOST_POINTS) throw new Error(`"${name}" needs ${least} to ${MOST_POINTS} points`);
    const tenth = (v: number) => Math.round(v * 10) / 10;
    const within = (v: unknown): v is number => typeof v === "number" && Math.abs(v) <= FURTHEST;
    const points = through.map((p): Dot => {
      // What else the dot says of itself comes last, as an object; before it, its place and perhaps its handle.
      const all: unknown[] = Array.isArray(p) ? p : [];
      const last = all[all.length - 1];
      const else_ = last !== null && typeof last === "object" && !Array.isArray(last) ? (last as Record<string, unknown>) : undefined;
      const numbers = else_ ? all.slice(0, -1) : all;
      const [x, y, hx, hy] = numbers.length === 2 || numbers.length === 4 ? numbers : [];
      if (!within(x) || !within(y)) throw new Error(`"${name}" has a point that is not two numbers within ${FURTHEST} m`);
      if (hx !== undefined && (!within(hx) || !within(hy))) throw new Error(`"${name}" has a curve handle that is not two numbers within ${FURTHEST} m`);
      const more: More = {};
      if (else_ && else_.z !== undefined) {
        if (kind === "grass") throw new Error(`"${name}" is grass, which has no height`);
        if (typeof else_.z !== "number" || !(else_.z >= 0) || !(else_.z <= HIGHEST)) throw new Error(`"${name}" has a point that needs a height of 0 to ${HIGHEST} m`);
        if (tenth(else_.z) > 0) more.z = tenth(else_.z);
      }
      if (else_ && else_.t !== undefined) {
        if (kind === "grass") throw new Error(`"${name}" is grass, which has no tilt`);
        if (typeof else_.t !== "number" || !(Math.abs(else_.t) <= STEEPEST)) throw new Error(`"${name}" has a point that needs a tilt of -${STEEPEST} to ${STEEPEST} degrees`);
        if (tenth(else_.t) !== 0) more.t = tenth(else_.t);
      }
      if (else_ && else_.w !== undefined) {
        if (kind === "grass") throw new Error(`"${name}" is grass, which has no width`);
        if (typeof else_.w !== "number" || !(else_.w >= NARROWEST) || !(else_.w <= WIDEST)) throw new Error(`"${name}" has a point that needs a width of ${NARROWEST} to ${WIDEST} m`);
        more.w = tenth(else_.w);
      }
      return [tenth(x), tenth(y), ...(hx !== undefined ? [tenth(hx), tenth(hy as number)] : []), ...(Object.keys(more).length ? [more] : [])];
    });
    // Two points in a row on one spot would give a stretch with no length, which can't be smoothed or
    // drawn; where the line joins back, its last point and its first are in a row too.
    const same = (a: Dot, b: Dot) => a[0] === b[0] && a[1] === b[1];
    if (points.some((p, j) => (j > 0 || least === 3) && same(p, points[(j - 1 + points.length) % points.length]!))) throw new Error(`"${name}" has two points in a row on the same spot`);
    return {
      name,
      kind,
      ...(round ? { closed: true } : {}),
      ...(sizes.width !== undefined ? { width: sizes.width } : {}),
      ...(sizes.curb ? { curb: sizes.curb } : {}),
      ...(sizes.bumpers ? { bumpers: sizes.bumpers } : {}),
      ...(lines === "yellow" ? { lines } : {}),
      ...(bridge ? { bridge } : {}),
      through: points,
    };
  });
};

/** A name for a new thing of `kind` that none of `roads` has: "asphalt road 1", "grass patch 2". */
export const nextName = (roads: Road[], kind: Kind) => {
  for (let n = 1; ; n++) {
    const name = kind === "grass" ? `grass patch ${n}` : `${kind} road ${n}`;
    if (!roads.some((r) => r.name === name)) return name;
  }
};

/** The roads as roads.json's text, one to a line so a change reads well in git. */
export const roadsText = (roads: Road[]) => (roads.length ? `[\n${roads.map((r) => `  ${JSON.stringify(r)}`).join(",\n")}\n]\n` : "[]\n");
