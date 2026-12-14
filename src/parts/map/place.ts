/**
 * Where the car drives: roads laid as centreline paths with widths, inside an oval wall of tyres, with
 * bumpers (tyre barriers) standing off the outside of some bends. Off the road is a path's grass edge,
 * then its concrete apron if it has one, then a patch of grass, then the place's ground inside the wall
 * (concrete unless it says grass); without a wall, it is all grass. Metres, ISO frame (+y left).
 */
export type Point = readonly [x: number, y: number];

export interface Path {
  /** A bridge: it has no bank. Where it is high enough (CLEAR) it stands on columns and the floor runs on beneath it; lower, on a wall straight down from each edge. */
  bridge?: boolean;
  name: string;
  /** The centreline, about a metre apart. */
  points: Point[];
  /** How high the road is at each of its points, metres above the ground; flat on the ground if left out. */
  heights?: number[];
  /** How the road leans at each of its points (DSM-48): how much higher it is for each metre to the left of its line (less than 0, the right is up); level across if left out. Its middle keeps `heights`. */
  tilts?: number[];
  /** Whether the last point joins back to the first. */
  closed: boolean;
  /** The road's width, metres. */
  width: number;
  /** How wide the road is at each of its points, metres, when it widens and narrows along its length (DSM-41); `width` all the way if left out. */
  widths?: number[];
  /** How wide the red-and-white curb is beyond each edge, metres; 0 for none. A curb grips like road. */
  curb: number;
  /** How wide the grass edge is beyond the curb, metres; 0 for none. */
  grass: number;
  /** How wide the concrete apron is beyond the grass edge, metres; none if left out. */
  apron?: number;
  /** How far past the road's edge (curb, grass edge and apron included) the bumpers stand on the outside of each bend, metres; none if left out. */
  bumpers?: number;
  /** What the road is made of: tarmac if left out. A concrete road has yellow dashes along its edges for its paint. */
  surface?: "tarmac" | "concrete";
  /** The colour of a tarmac road's two edge lines: white if left out. */
  lines?: "white" | "yellow";
}

/** The oval wall of stacked tyres: an ellipse about (x, y) with half-widths rx along x and ry along y. Its inner face is the ellipse. */
/** A bridge's road stands on columns, with no bank and the floor open beneath it, where its low edge is this high, metres, or higher. */
export const CLEAR = 2.5;
/** How far apart a bridge's columns stand, counted in its points (about a metre each). */
const COLUMN_GAP = 14;
/** A column's radius, metres. */
export const COLUMN_RADIUS = 1;
/** How far above or below the ground a Solid stands on it still stops a car, metres, unless it says its own `high`. */
export const SOLID_HIGH = 2;

/** Whether a path's stretch from its point i is a bridge's open one: on columns, no bank, the floor running on beneath. */
export const isOpen = (path: Path, i: number) => {
  if (!path.bridge) return false;
  const low = (k: number) => (path.heights?.[k] ?? 0) - (widthAt(path, k) / 2 + path.curb) * Math.abs(path.tilts?.[k] ?? 0);
  return low(i) >= CLEAR && low((i + 1) % path.points.length) >= CLEAR;
};

export interface Wall {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

/**
 * Something solid standing on the ground: a box `length` along its heading `yaw` (radians) and `width`
 * across it, centred on (x, y), metres. It stands on ground `z` high (0 if left out) and stops whatever is
 * within `high` of that height (2 m if left out), so a car on a road passing over it is clear. A parked car
 * and each of the Garage's walls is one.
 */
export interface Solid {
  x: number;
  y: number;
  yaw: number;
  length: number;
  width: number;
  z?: number;
  high?: number;
}

/** Where one car stands in the Garage: its middle, and the way its nose points, radians. */
export interface Bay {
  x: number;
  y: number;
  yaw: number;
}

/**
 * The Garage: a building open at the front, where the cars not being driven stand, each in a bay. (x, y) is
 * the middle of its floor and `yaw` the way its open front faces; `width` across the front, `depth` front to
 * back and `high` to the underside of its roof, metres. `walls` are its back and sides, solid.
 */
export interface Garage {
  x: number;
  y: number;
  yaw: number;
  width: number;
  depth: number;
  high: number;
  bays: Bay[];
  walls: Solid[];
}

/** What a tyre stands on. Road includes curbs. */
export type Surface = "tarmac" | "concrete" | "grass";

export interface Place {
  paths: Path[];
  /** How much of the road's grip the grass gives, 0 to 1 (a guess, to tune). */
  grassGrip: number;
  cones: { x: number; y: number }[];
  /** The tyre wall round the place, if it has one. */
  wall?: Wall;
  /** What the ground inside the wall is, off the roads and aprons: concrete if left out. */
  ground?: "concrete" | "grass";
  /** Patches of grass laid on the ground, each a closed outline; a road over a patch is still road. */
  grass?: Point[][];
  /** Where the car starts and which way it points (radians). */
  spawn: { x: number; y: number; yaw: number };
  /** Whatever else is solid on the ground: the Garage's walls, the cars standing about. `pastBarrier` answers for them. */
  solids?: readonly Solid[];
  /** The Garage, if the place has one. */
  garage?: Garage;
}

/** How wide a path's road is at its point `i`, metres. */
export const widthAt = (path: Path, i: number) => path.widths?.[i] ?? path.width;

/** A path's stretches, each from one point to the next. */
export const stretches = (path: Path) => {
  const n = path.points.length;
  return Array.from({ length: path.closed ? n : n - 1 }, (_, i) => [path.points[i]!, path.points[(i + 1) % n]!] as const);
};

/** How far (x, y) is from the stretch a–b. */
export const distanceTo = (x: number, y: number, [ax, ay]: readonly [number, number, ...unknown[]], [bx, by]: readonly [number, number, ...unknown[]]) => {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};

// A grid of 8 m cells, each holding the stretches whose road (curb included) reaches into it,
// so the road check, asked four times a substep, looks at a handful of stretches, not a thousand.
const CELL = 8;
const cellOf = (x: number, y: number) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
/** Puts `item` in every cell the box round a–b, `reach` wider each way, touches. */
const file = <T>(grid: Map<string, T[]>, a: Point, b: Point, reach: number, item: T) => {
  const [x0, x1] = [Math.min(a[0], b[0]) - reach, Math.max(a[0], b[0]) + reach].map((v) => Math.floor(v / CELL));
  const [y0, y1] = [Math.min(a[1], b[1]) - reach, Math.max(a[1], b[1]) + reach].map((v) => Math.floor(v / CELL));
  for (let i = x0!; i <= x1!; i++)
    for (let j = y0!; j <= y1!; j++) {
      const key = `${i},${j}`;
      const cell = grid.get(key) ?? [];
      cell.push(item);
      grid.set(key, cell);
    }
};
// `reach`, `edge` and `apron` are how far out the road, its grass edge and its apron go at a; `grow` is how
// much further all three go by b, on a road that widens (less, on one that narrows).
type Grid = Map<string, { a: Point; b: Point; reach: number; edge: number; apron: number; grow: number; curb: number; concrete: boolean; za: number; zb: number; ka: number; kb: number; path: number; stretch: number; of: number; open: boolean; run: number; from: number; ahead: number; behind: number }[]>;
type Stretch = Grid extends Map<string, (infer S)[]> ? S : never;
/** How far a bank runs out for each metre it drops, beside a raised road. */
export const BANK_RUN = 1.5;
/** A road this high, metres, or higher has a barrier along each edge, and its bank is a wall to a car on the ground. */
export const BARRIER_FROM = 1;
/** A bridge has no bank to climb, so its edge holds a car from this high, metres: lower, the step onto it is a kerb's. */
export const BRIDGE_FROM = 0.3;
/** How high a path's road must stand, metres, for its edge to hold a car: the sim's barriers and the drawn ones go by it. */
const holdsFrom = (path: Path) => (path.bridge ? BRIDGE_FROM : BARRIER_FROM);
/** How deep those barriers are, metres: deep enough that a corner thrown at one never comes out the far side. */
export const BARRIER_DEPTH = 3;
/** From outside, a car on the bank is stopped this far short of the road's edge at most, metres: the barrier's back. Less where the road is only just BARRIER_FROM up, growing as the road climbs. */
export const BARRIER_BACK = 1;
/** The least that back is, metres, where the road is just BARRIER_FROM up. */
const BARRIER_FACE = 0.3;
/**
 * From a bridge's walled stretch `i`, how far along the road its wall ends and the open stretches begin, metres:
 * going on from the stretch's far end (`step` 1) or back from its near end (-1). Looked for only a few stretches
 * off, further than any barrier is deep; beyond that, and on any other stretch, infinity.
 */
const toOpen = (path: Path, i: number, step: number) => {
  if (!path.bridge || isOpen(path, i)) return Infinity;
  const all = stretches(path);
  let far = 0;
  for (let k = 1; k <= 2 * BARRIER_DEPTH + 2; k++) {
    let j = i + step * k;
    if (path.closed) j = ((j % all.length) + all.length) % all.length;
    if (!all[j]) return Infinity;
    if (isOpen(path, j)) return far;
    const [a, b] = all[j]!;
    far += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return Infinity;
};
// The place each place made by `withSolids` came from. All that is kept for a place (the roads' grid, the
// patches, the bumpers and their grid, the columns, whether a road is raised) is kept for that first one, as
// none of it reads the solids: so a place whose parked car has moved has nothing to work out again.
const origins = new WeakMap<Place, Place>();
const originOf = (place: Place) => origins.get(place) ?? place;

/**
 * `place` with these solids on it in place of its own: the same roads, wall and ground, so whatever was
 * worked out for `place` is kept, however often this is asked (each frame, as a car that stands about is moved).
 */
export const withSolids = (place: Place, solids: readonly Solid[]): Place => {
  const next = { ...place, solids };
  origins.set(next, originOf(place));
  return next;
};

const grids = new WeakMap<Place, Grid>();
const gridOf = (from: Place): Grid => {
  const place = originOf(from);
  let grid = grids.get(place);
  if (grid) return grid;
  grid = new Map();
  // On a place with a raised road, each stretch is found from as far off as a barrier is deep.
  const more = place.paths.some((p) => p.heights?.some((z) => z > 0) || p.tilts) ? BARRIER_DEPTH : 0;
  place.paths.forEach((path, index) => {
    const n = path.points.length;
    stretches(path).forEach(([a, b], i) => {
      const reach = widthAt(path, i) / 2 + path.curb;
      const edge = reach + path.grass;
      const apron = edge + (path.apron ?? 0);
      const grow = (widthAt(path, (i + 1) % n) - widthAt(path, i)) / 2;
      const za = path.heights?.[i] ?? 0, zb = path.heights?.[(i + 1) % n] ?? 0;
      const ka = path.tilts?.[i] ?? 0, kb = path.tilts?.[(i + 1) % n] ?? 0;
      // Filed by its wider end; a raised stretch reaches as far as the foot of its bank, which a tilt's high edge puts further out.
      const most = Math.max(grow, 0);
      const top = Math.max(za, zb) + (reach + most) * Math.max(Math.abs(ka), Math.abs(kb));
      file(grid, a, b, Math.max(apron + most, reach + most + BANK_RUN * top) + more, { a, b, reach, edge, apron, grow, curb: path.curb, concrete: path.surface === "concrete", za, zb, ka, kb, path: index, stretch: i, of: n, open: isOpen(path, i), run: path.bridge ? 0 : BANK_RUN, from: holdsFrom(path), ahead: toOpen(path, i, 1), behind: toOpen(path, i, -1) });
    });
  });
  grids.set(place, grid);
  return grid;
};

/** How far out (x, y) is in the wall's ellipse: under 1 inside, 1 on its face. */
export const wallReach = (wall: Wall, x: number, y: number) => ((x - wall.x) / wall.rx) ** 2 + ((y - wall.y) / wall.ry) ** 2;

/** Whether (x, y) is inside the place's wall; with no wall, everywhere is. */
export const insideWall = (place: Place, x: number, y: number) => !place.wall || wallReach(place.wall, x, y) < 1;

/** Whether (x, y) is inside the closed `outline` (a ray cast along x, counting the sides it crosses). */
export const insideOutline = (outline: Point[], x: number, y: number) => {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, ay] = outline[i]!, [bx, by] = outline[j]!;
    if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) inside = !inside;
  }
  return inside;
};

// Each patch with the box round it, so a spot far from every patch costs four comparisons a patch.
type Patch = { outline: Point[]; x0: number; x1: number; y0: number; y1: number };
const patches = new WeakMap<Place, Patch[]>();
const patchesOf = (from: Place) => {
  const place = originOf(from);
  let list = patches.get(place);
  if (list) return list;
  list = (place.grass ?? []).map((outline) => {
    const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
    return { outline, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });
  patches.set(place, list);
  return list;
};
const onPatch = (place: Place, x: number, y: number) => patchesOf(place).some((p) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1 && insideOutline(p.outline, x, y));

/**
 * What the ground at (x, y) is: road within half a width of a path or on its curb (tarmac, or concrete
 * on a concrete road with no tarmac one over it); else grass on a path's grass edge; else concrete on a
 * path's apron; else grass on a patch of grass; else the place's ground inside a wall, grass outside it.
 */
export const surfaceAt = (place: Place, x: number, y: number, z?: number): Surface => {
  let road = false, edge = false, apron = false;
  // Asked for a car at height z, only the roads about that high count: one far over or under it is not its ground.
  const level = z !== undefined && isRaised(place);
  for (const s of gridOf(place).get(cellOf(x, y)) ?? []) {
    const [d, t, zs] = byStretch(x, y, s);
    if (level && Math.abs(zs - z!) > SAME_LEVEL) continue;
    // How far past where the road's width at a would put its edge the point is.
    const out = d - s.grow * t;
    if (out <= s.reach) {
      if (!s.concrete) return "tarmac";
      road = true;
    } else if (out <= s.edge) edge = true;
    else if (out <= s.apron) apron = true;
  }
  if (road) return "concrete";
  if (edge) return "grass";
  if (apron) return "concrete";
  if (onPatch(place, x, y)) return "grass";
  return !place.wall || !insideWall(place, x, y) ? "grass" : (place.ground ?? "concrete");
};


/**
 * Whether (x, y) is on a road's red-and-white curb, at about the height `z` when given: past the road's
 * edge but within its curb, and on no road's own tarmac or concrete there (where two roads meet, one's
 * curb under the other's road is road). A wheel on one ends a Drift.
 */
export const onCurb = (place: Place, x: number, y: number, z?: number) => {
  let curb = false;
  const level = z !== undefined && isRaised(place);
  for (const s of gridOf(place).get(cellOf(x, y)) ?? []) {
    const [d, t, zs] = byStretch(x, y, s);
    if (level && Math.abs(zs - z!) > SAME_LEVEL) continue;
    const out = d - s.grow * t;
    if (out <= s.reach - s.curb) return false;
    if (s.curb > 0 && out <= s.reach) curb = true;
  }
  return curb;
};

// Whether any of a place's roads is raised: most are not, and then the ground is 0 everywhere.
const raised = new WeakMap<Place, boolean>();
const isRaised = (from: Place) => {
  const place = originOf(from);
  let any = raised.get(place);
  if (any === undefined) raised.set(place, (any = place.paths.some((p) => p.heights?.some((z) => z > 0) || !!p.tilts)));
  return any;
};

/** How far (x, y) is from the stretch a–b, and how far along it (0 at a, 1 at b) the nearest point is. */
const offStretch = (x: number, y: number, a: Point, b: Point): [d: number, t: number] => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return [Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy), t];
};

/** How high a road is across it, `side` metres left of its line (less than 0, right): its middle's height `z`, leaning `k` up for each metre left, as far as its edge `half` out and no further. Never under the ground. */
const leant = (z: number, k: number, side: number, half: number) => (k ? Math.max(0, z + Math.max(-half, Math.min(half, side)) * k) : z);
/** By a stretch of the grid: how far (x, y) is from its line, how far along it, and how high the road is there (past its edge, how high that edge is). */
const byStretch = (x: number, y: number, s: Stretch): [d: number, t: number, z: number] => {
  const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1];
  const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (y - s.a[1]) * dy) / (dx * dx + dy * dy || 1)));
  const px = x - s.a[0] - t * dx, py = y - s.a[1] - t * dy;
  // Across is square to the stretch's line: off its end, the way along it is not across.
  return [Math.hypot(px, py), t, leant(s.za + (s.zb - s.za) * t, s.ka + (s.kb - s.ka) * t, (dx * py - dy * px) / (Math.hypot(dx, dy) || 1), s.reach + s.grow * t)];
};
/** The same by a path's stretch `j`, from a to b. */
const byPath = (x: number, y: number, o: Path, j: number, a: Point, b: Point): [d: number, t: number, z: number] => {
  const [d, t] = offStretch(x, y, a, b);
  const n = o.points.length, k = (j + 1) % n;
  const za = o.heights?.[j] ?? 0, zb = o.heights?.[k] ?? 0, ka = o.tilts?.[j] ?? 0, kb = o.tilts?.[k] ?? 0;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  return [d, t, leant(za + (zb - za) * t, ka + (kb - ka) * t, (dx * (y - a[1]) - dy * (x - a[0])) / (Math.hypot(dx, dy) || 1), halfAt(o, j, t) + o.curb)];
};

/** Two heights within this of each other, metres, are the same level: a road this close to a car's height is one it is on. */
export const SAME_LEVEL = 1;
/** The most the ground under a car steps up or down from where the car was, metres: past it, it is another level, not the car's ground. */
export const MOST_STEP = 1.5;

// Each pass of a road by the point being asked about, by its nearest stretch, kept between the two passes of heightAt.
const nearestOf: { path: number; stretch: number; past: number; z: number; open: boolean; run: number }[] = [];
// The lie of the land at that point with every bridge's open stretch taken away: the floor beneath them.
let beneath = 0;
/** Stretches of one road this many apart or fewer, counted along it, are one pass of it by a point; further, the road has come round again, as the 8 does at its bridge. */
const ONE_PASS = 40;

/**
 * How high the ground at (x, y) is, metres. The lie of the land: on a raised road (its curb included)
 * the road's height there, beside it the bank falling away to the ground (BANK_RUN out for each metre
 * down), else 0; where raised roads or their banks overlap, the highest of them. Without `near` that
 * is the answer: the top.
 *
 * With `near`, the height a car there was at, it is the ground nearest that height (DSM-40): the lie
 * of the land, or any road the point is on, a road on the ground cutting through a bank and a road
 * passing under another, or under itself. A car is never lifted or dropped more than MOST_STEP: with
 * no ground that near its height (under a road, off the one beneath), it stays as high as it was.
 */
export const heightAt = (place: Place, x: number, y: number, near?: number): number => {
  if (!isRaised(place)) return 0;
  nearestOf.length = 0;
  for (const s of gridOf(place).get(cellOf(x, y)) ?? []) {
    const [d, t, z] = byStretch(x, y, s);
    const past = d - s.reach - s.grow * t;
    // Each pass by its own nearest stretch: one further along a slope would give the wrong height.
    const best = nearestOf.find((o) => o.path === s.path && Math.min(Math.abs(o.stretch - s.stretch), s.of - Math.abs(o.stretch - s.stretch)) <= ONE_PASS);
    if (!best) nearestOf.push({ path: s.path, stretch: s.stretch, past, z, open: s.open, run: s.run });
    else if (past < best.past) (best.stretch = s.stretch), (best.past = past), (best.z = z), (best.open = s.open), (best.run = s.run);
  }
  let land = 0;
  beneath = 0;
  for (const { past, z, open, run } of nearestOf) {
    // A bridge has no bank (its side is a wall), and under its open stretches the floor runs on.
    const here = past <= 0 ? z : run ? z - past / run : 0;
    land = Math.max(land, here);
    if (!open) beneath = Math.max(beneath, here);
  }
  if (near === undefined) return land;
  let ground = near, gap = MOST_STEP;
  const offer = (z: number) => {
    if (Math.abs(z - near) <= gap) (gap = Math.abs(z - near)), (ground = z);
  };
  offer(land);
  offer(beneath);
  for (const { past, z } of nearestOf) if (past <= 0) offer(z);
  return ground;
};

/**
 * Where a car is put down at (x, y), metres up: with `about`, the ground nearest that height, however
 * far; without, the lowest there is, so under a road it is the one beneath.
 */
export const groundFor = (place: Place, x: number, y: number, about?: number): number => {
  const all = [heightAt(place, x, y), beneath];
  for (const { past, z } of nearestOf) if (past <= 0) all.push(z);
  return all.reduce((best, z) => (about === undefined ? Math.min(best, z) : Math.abs(z - about) < Math.abs(best - about) ? z : best));
};

/** Half a path's width `t` (0 to 1) of the way along its stretch `j`, metres. */
const halfAt = (path: Path, j: number, t: number) => {
  const a = widthAt(path, j);
  return (a + (widthAt(path, (j + 1) % path.points.length) - a) * t) / 2;
};

/** Whether a road lies at (x, y) more than SAME_LEVEL below `z`, another or `path` itself come round again: one that passes under it, or cuts through its bank. */
export const roadBelow = (place: Place, path: Path, x: number, y: number, z: number) =>
  place.paths.some((o) => {
    return stretches(o).some(([a, b], j) => {
      const [d, t, zo] = byPath(x, y, o, j, a, b);
      return d <= halfAt(o, j, t) + o.curb && zo < z - SAME_LEVEL;
    });
  });

/** Whether (x, y) is tarmac road (a curb counts; a concrete road does not). */
export const onRoad = (place: Place, x: number, y: number) => surfaceAt(place, x, y) === "tarmac";

/** Points round an arc about (cx, cy), radius r, from angle `from` turning by `sweep` (radians, + anticlockwise). */
const arc = (cx: number, cy: number, r: number, from: number, sweep: number): Point[] => {
  const n = Math.ceil(Math.abs(sweep) * r);
  return Array.from({ length: n }, (_, i) => {
    const a = from + (sweep * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  });
};

const line = ([ax, ay]: Point, [bx, by]: Point): Point[] => {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay));
  return Array.from({ length: n }, (_, i) => [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n] as const);
};

// The figure 8: two loops of radius LOOP about (±CENTRE, 0), joined by two straights that cross at the origin.
// About 160 m end to end on the centreline, its road 18 m wide.
const LOOP = 35;
const CENTRE = 45;
const WIDTH = 18;
const SPLAY = Math.asin(LOOP / CENTRE); // each straight's angle off the x axis
const TANGENT = CENTRE * Math.cos(SPLAY); // from the crossing to where a straight meets its loop
const along = (angle: number, d: number): Point => [d * Math.cos(angle), d * Math.sin(angle)];

/** One of the 8's turns: an arc about `centre`, from angle `from` turning by `sweep` (radians, + anticlockwise). */
export interface Turn {
  name: string;
  centre: Point;
  radius: number;
  from: number;
  sweep: number;
}

/** The 8's two turns, by where they are: the right loop driven clockwise, the left one anticlockwise. */
export const eightTurns: readonly Turn[] = [
  { name: "right turn", centre: [CENTRE, 0], radius: LOOP, from: Math.PI / 2 + SPLAY, sweep: -(Math.PI + 2 * SPLAY) },
  { name: "left turn", centre: [-CENTRE, 0], radius: LOOP, from: Math.PI / 2 - SPLAY, sweep: Math.PI + 2 * SPLAY },
];
const [rightTurn, leftTurn] = eightTurns as [Turn, Turn];
const turnLine = (t: Turn) => arc(t.centre[0], t.centre[1], t.radius, t.from, t.sweep);

const eightLine: Point[] = [
  // Up and right from the crossing, clockwise the long way round the right loop, back through the crossing,
  // anticlockwise the long way round the left loop, and back to the crossing.
  ...line([0, 0], along(SPLAY, TANGENT)),
  ...turnLine(rightTurn),
  ...line(along(-SPLAY, TANGENT), [0, 0]),
  ...line([0, 0], along(Math.PI - SPLAY, TANGENT)),
  ...turnLine(leftTurn),
  ...line(along(Math.PI + SPLAY, TANGENT), [0, 0]),
];


/**
 * A point a smooth line runs through. It may carry a handle, as in a vector drawing: which way the line
 * leaves the point and how strongly (hx, hy, metres; it arrives the same way, and a longer handle holds
 * the line to that way for longer). Without one the line finds its own way through.
 */
export type Dot = readonly [x: number, y: number, ...rest: (number | More)[]];

/**
 * What else a dot may say of itself, kept last in it, after its place and its handle: `z`, how high
 * the road is there, metres above the ground (the road rises and falls smoothly between its dots), and
 * `w`, how wide the road is there, metres (it widens and narrows smoothly between its dots; a dot that
 * says nothing is as wide as the road).
 */
export interface More {
  z?: number;
  w?: number;
  /** How far the road leans there, degrees: its left edge up (left of the way its dots run), or with a minus its right (DSM-48). */
  t?: number;
}

/** A dot's curve handle, if it has one of its own. */
export const ownHandle = (d: Dot): Point | undefined => (typeof d[2] === "number" && typeof d[3] === "number" ? [d[2], d[3]] : undefined);
/** What else a dot says of itself, if anything. */
export const moreOf = (d: Dot): More | undefined => {
  const last = d[d.length - 1];
  return typeof last === "object" ? last : undefined;
};
/** How high the road is at a dot, metres: 0 unless it says. */
export const heightOf = (d: Dot) => moreOf(d)?.z ?? 0;
/** How far the road leans at a dot, degrees, its left edge up: 0 unless it says. */
export const tiltOf = (d: Dot) => moreOf(d)?.t ?? 0;
/** How wide the road is at a dot, metres, if the dot says. */
export const ownWidth = (d: Dot) => moreOf(d)?.w;
/** A dot at (x, y) with this handle and this else, either left out if not given. */
export const dotOf = (x: number, y: number, handle?: Point, more?: More): Dot => [x, y, ...(handle ?? []), ...(more ? [more] : [])];

/**
 * The stretch between the middle two of four dots in a row, as the centripetal Catmull-Rom spline lays
 * it: its knots, and the same curve's handles as a vector drawing would show them, out of p1 and into p2.
 */
const stretchOf = (p0: Dot, p1: Dot, p2: Dot, p3: Dot) => {
  const gap = (a: Dot, b: Dot) => Math.max(1e-3, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5);
  const t0 = 0, t1 = t0 + gap(p0, p1), t2 = t1 + gap(p1, p2), t3 = t2 + gap(p2, p3);
  const rate = (a: Dot, b: Dot, ta: number, tb: number, k: 0 | 1) => (b[k] - a[k]) / (tb - ta);
  const third = (t2 - t1) / 3;
  const both = (f: (k: 0 | 1) => number): Point => [third * f(0), third * f(1)];
  return {
    t0, t1, t2, t3,
    out: both((k) => rate(p0, p1, t0, t1, k) - rate(p0, p2, t0, t2, k) + rate(p1, p2, t1, t2, k)),
    into: both((k) => rate(p1, p2, t1, t2, k) - rate(p1, p3, t1, t3, k) + rate(p2, p3, t2, t3, k)),
  };
};

/** The dot `k` places along `through`: round again on a closed line, the end dot past an open line's end. */
const dotAt = (through: readonly Dot[], closed: boolean, k: number) => {
  const n = through.length;
  return closed ? through[((k % n) + n) % n]! : through[Math.max(0, Math.min(n - 1, k))]!;
};

/**
 * The handle of dot `i`: its own, or the one the line gives it when it has none (the way the line runs
 * through it, as long as the mean of its reach back and its reach on), so a vector drawing can show it.
 */
export const handleAt = (through: readonly Dot[], i: number, closed: boolean): Point => {
  const own = ownHandle(through[i]!);
  if (own) return own;
  const at = (k: number) => dotAt(through, closed, k);
  const n = through.length;
  const reaches: Point[] = [];
  if (closed || i < n - 1) reaches.push(stretchOf(at(i - 1), at(i), at(i + 1), at(i + 2)).out);
  if (closed || i > 0) reaches.push(stretchOf(at(i - 2), at(i - 1), at(i), at(i + 1)).into);
  return [reaches.reduce((s, r) => s + r[0], 0) / (reaches.length || 1), reaches.reduce((s, r) => s + r[1], 0) / (reaches.length || 1)];
};

/**
 * A smooth line through `through` (a Catmull-Rom spline, centripetal so it never loops on itself between
 * points), closed or open, laid out again at about a metre apart. An open one runs from the first point
 * to the last. Where a dot has a handle, the stretches either side of it are the Bézier curves the
 * handle asks for.
 */
export const smooth = (through: readonly Dot[], closed: boolean): Point[] => smoothHigh(through, closed).points;

/**
 * `smooth`'s line with how high it is at each of its points, if any dot is raised, and, given the road's
 * own `width`, how wide it is at each, if any dot says its own. Between two dots the height (and the
 * width) eases from one to the other, never past either: level through a dot that is a crest or a dip,
 * and through the others at a slope between the two either side.
 */
export const smoothHigh = (through: readonly Dot[], closed: boolean, width?: number): { points: Point[]; heights?: number[]; widths?: number[]; tilts?: number[] } => {
  const n = through.length;
  const at = (k: number) => dotAt(through, closed, k);
  const high = through.some((d) => heightOf(d) > 0);
  const leans = through.some((d) => tiltOf(d) !== 0);
  const wide = width !== undefined && through.some((d) => ownWidth(d) !== undefined);
  const chord = (a: Dot, b: Dot) => Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  /** What `of` reads off each dot (its height, its width), eased between them: `u` (0 to 1) of the way from dot i to the next. */
  const eased = (of: (d: Dot) => number) => {
    /** Its slope through dot k, for each metre along: the two either side's, blended so it never overshoots. */
    const slopeAt = (k: number) => {
      const a = (of(at(k)) - of(at(k - 1))) / chord(at(k - 1), at(k)), b = (of(at(k + 1)) - of(at(k))) / chord(at(k), at(k + 1));
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    };
    return (i: number, u: number) => {
      const v1 = of(at(i)), v2 = of(at(i + 1)), len = chord(at(i), at(i + 1));
      const u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * v1 + (u3 - 2 * u2 + u) * slopeAt(i) * len + (-2 * u3 + 3 * u2) * v2 + (u3 - u2) * slopeAt(i + 1) * len;
    };
  };
  const rise = eased(heightOf);
  const lean = eased(tiltOf);
  const widthOf = (d: Dot) => ownWidth(d) ?? width ?? 0;
  const widen = eased(widthOf);
  const fine: Point[] = [];
  const fineZ: number[] = [];
  const fineW: number[] = [];
  const fineT: number[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const { t0, t1, t2, t3, out, into } = stretchOf(p0, p1, p2, p3);
    const [h1, h2] = [ownHandle(p1), ownHandle(p2)];
    if (h1 || h2) {
      const [ox, oy] = h1 ?? out, [ix, iy] = h2 ?? into;
      const c1: Point = [p1[0] + ox, p1[1] + oy], c2: Point = [p2[0] - ix, p2[1] - iy];
      for (let k = 0; k < 64; k++) {
        const u = k / 64, v = 1 - u;
        if (high) fineZ.push(rise(i, u));
        if (wide) fineW.push(widen(i, u));
        if (leans) fineT.push(lean(i, u));
        const [a, b, c, d] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
        fine.push([a * p1[0] + b * c1[0] + c * c2[0] + d * p2[0], a * p1[1] + b * c1[1] + c * c2[1] + d * p2[1]]);
      }
      continue;
    }
    const mix = (a: Dot, b: Dot, ta: number, tb: number, t: number): Point => [
      ((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta),
      ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta),
    ];
    for (let k = 0; k < 64; k++) {
      const t = t1 + ((t2 - t1) * k) / 64;
      if (high) fineZ.push(rise(i, k / 64));
      if (wide) fineW.push(widen(i, k / 64));
      if (leans) fineT.push(lean(i, k / 64));
      const a1 = mix(p0, p1, t0, t1, t), a2 = mix(p1, p2, t1, t2, t), a3 = mix(p2, p3, t2, t3, t);
      fine.push(mix(mix(a1, a2, t0, t2, t), mix(a2, a3, t1, t3, t), t1, t2, t));
    }
  }
  if (!closed) fine.push([through[n - 1]![0], through[n - 1]![1]]), fineZ.push(heightOf(through[n - 1]!)), fineW.push(widthOf(through[n - 1]!)), fineT.push(tiltOf(through[n - 1]!));
  // Even steps of about a metre along it.
  const m = fine.length;
  const lengths = [0];
  for (let i = 1; i < (closed ? m + 1 : m); i++) {
    const [a, b] = [fine[i - 1]!, fine[i % m]!];
    lengths.push(lengths[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengths.at(-1)!;
  // At least one step, so a line under half a metre long is still its two ends, never a point at 0 / 0.
  const steps = Math.max(1, Math.round(total));
  const out: Point[] = [];
  const heights: number[] = [];
  const widths: number[] = [];
  const tilts: number[] = [];
  let j = 0;
  for (let k = 0; k < (closed ? steps : steps + 1); k++) {
    const s = (total * k) / steps;
    while (j + 2 < lengths.length && lengths[j + 1]! < s) j++;
    const [a, b] = [fine[j]!, fine[(j + 1) % m]!];
    const f = Math.min(1, (s - lengths[j]!) / (lengths[j + 1]! - lengths[j]! || 1));
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    if (high) heights.push(Math.max(0, fineZ[j]! + (fineZ[(j + 1) % m]! - fineZ[j]!) * f));
    // To the millimetre, so a stretch of one width is that width exactly.
    if (wide) widths.push(Math.round((fineW[j]! + (fineW[(j + 1) % m]! - fineW[j]!) * f) * 1000) / 1000);
    // Kept as the rise for each metre to the left, not as degrees.
    if (leans) tilts.push(Math.tan(((fineT[j]! + (fineT[(j + 1) % m]! - fineT[j]!) * f) * Math.PI) / 180));
  }
  return { points: out, ...(high ? { heights } : {}), ...(wide ? { widths } : {}), ...(leans ? { tilts } : {}) };
};

/** A point `r` from a centre at angle `deg` degrees. */
const polar = ([cx, cy]: Point, r: number, deg: number): Point => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];

// The Drift course: one long, irregular route from the 8 back to the 8, after Gabriel's sketch. It leaves
// the top of the left loop for the top wall, runs right under it into a hook, drops through the gap
// between the loops and across the 8 into the right loop, where it loops over itself, swinging out
// right round the loop's middle and back across its own way in, then crosses the 8 again. It wiggles along the bottom
// between the loops, crosses the 8 again, snakes through the middle of the left loop in S-bends and
// rejoins the 8 at the left loop's far end.
const COURSE = { width: 10, curb: 1, grass: 0 };
const [L, R]: [Point, Point] = [[-CENTRE, 0], [CENTRE, 0]];
/**
 * Linked arcs of radius `r` from `start`, heading `heading` degrees: each turn in `turns` an arc turning
 * that many degrees (+ left), one into the next, as points every 15°. The first point is `start` itself.
 */
const snake = (start: Point, heading: number, r: number, turns: number[]): Point[] => {
  const out: Point[] = [start];
  let [x, y] = start, h = heading;
  for (const turn of turns) {
    const side = Math.sign(turn);
    // The arc's centre is r to the side it turns towards.
    const [cx, cy] = [x + r * Math.cos(((h + 90 * side) * Math.PI) / 180), y + r * Math.sin(((h + 90 * side) * Math.PI) / 180)];
    const from = h - 90 * side;
    const steps = Math.ceil(Math.abs(turn) / 15);
    for (let k = 1; k <= steps; k++) out.push(polar([cx, cy], r, from + (turn * k) / steps));
    [x, y] = out.at(-1)!;
    h += turn;
  }
  return out;
};

/** The S-bends in the left loop: three linked arcs, the heading swinging 60° either side of the way through. */
const S_BENDS = snake([-24, -7], 115, 8.5, [120, -120, 115]);

/** The course's line, through these points in order. */
const COURSE_THROUGH: Point[] = [
  // Off the top of the left loop, out to the top wall and right along it into the hook.
  polar(L, LOOP, 82), [-36, 43.5], [-26, 49.5], [-14, 51.5], [-4, 52],
  [5, 51], [10.5, 46], [12, 38], [11, 29],
  // Down through the gap and across the 8 where its straight meets the right loop.
  [15, 18], [22, 10],
  // The loop in the right loop's middle: down, swinging out right, up and back over its own way in.
  [32, -2], [44, -10], [56, -8], [61, 2], [55, 13], [43, 14], [35, 8], [33, -3],
  // Across the 8 and wiggling back along the bottom between the loops.
  [30, -14], [24, -26], [17, -38], [10, -46.5], [1, -49], [-6.5, -43.5], [-8.5, -31],
  // Across the 8 into the left loop, S-bends through its middle, and out onto the 8 at its far end.
  [-14, -18], ...S_BENDS, polar(L, LOOP, 192),
];
const courseLine = smooth(COURSE_THROUGH, false);

/** The point on `line` nearest (x, y), and which way the line runs there. */
const nearest = (line: Point[], x: number, y: number) => {
  let best = 0;
  line.forEach(([px, py], i) => {
    if (Math.hypot(px - x, py - y) < Math.hypot(line[best]![0] - x, line[best]![1] - y)) best = i;
  });
  const [a, b] = [line[Math.max(0, best - 1)]!, line[Math.min(line.length - 1, best + 1)]!];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { at: line[best]!, dir: [(b[0] - a[0]) / len, (b[1] - a[1]) / len] as Point };
};

/** A side road: a smooth curve from the 8's centreline at `from`, leaving it `lean` degrees off its run, onto the course at `to`, merging along it. */
const sideRoad = (from: Point, lean: number, to: Point): Point[] => {
  const start = nearest(eightLine, ...from), end = nearest(courseLine, ...to);
  const a = start.at, d = end.at;
  const turn = (lean * Math.PI) / 180;
  const dirA: Point = [start.dir[0] * Math.cos(turn) - start.dir[1] * Math.sin(turn), start.dir[0] * Math.sin(turn) + start.dir[1] * Math.cos(turn)];
  // Merge the way the course runs if that is the way the road is heading, else against it.
  const forward = (d[0] - a[0]) * end.dir[0] + (d[1] - a[1]) * end.dir[1] > 0 ? 1 : -1;
  const reach = Math.hypot(d[0] - a[0], d[1] - a[1]) * 0.4;
  const b: Point = [a[0] + dirA[0] * reach, a[1] + dirA[1] * reach];
  const c: Point = [d[0] - forward * end.dir[0] * reach, d[1] - forward * end.dir[1] * reach];
  const n = Math.ceil(Math.hypot(d[0] - a[0], d[1] - a[1]) * 1.3);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return [
      u ** 3 * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t ** 3 * d[0],
      u ** 3 * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t ** 3 * d[1],
    ] as const;
  });
};

// A side road from the top of the left loop's far end into the S-bends, and one from the right loop's
// far end into the swing out right, so either loop can join the course and the course can rejoin the 8.
const SIDE = { width: 8, curb: 0, grass: 0 };
const leftSide = sideRoad(polar(L, LOOP, 140), 40, [-52, 0]);
const rightSide = sideRoad(polar(R, LOOP, 5), -60, [58, -7]);

/** How far past the 8's road edge its bumpers stand on the outside of its loops, metres: grass between. */
const BUMPER_GAP = 5;

export const figureEight: Place = {
  paths: [
    { name: "figure 8", points: eightLine, closed: true, width: WIDTH, curb: 0, grass: 0, bumpers: BUMPER_GAP },
    { name: "drift course", points: courseLine, closed: false, ...COURSE },
    { name: "left side road", points: leftSide, closed: false, ...SIDE },
    { name: "right side road", points: rightSide, closed: false, ...SIDE },
  ],
  grassGrip: 0.55,
  cones: [],
  // An oval of tyres round it all, grass inside it.
  wall: { x: 0, y: 0, rx: 104, ry: 60 },
  ground: "grass",
  // 30 m back down the straight that runs up and left through the crossing, pointing along it. That
  // straight leads into the left loop, which turns left, so a slide to the left from the start follows
  // the 8 rather than running across the grass into the wall.
  spawn: { x: 30 * Math.cos(SPLAY), y: -30 * Math.sin(SPLAY), yaw: Math.PI - SPLAY },
};

/** Which paths other than `path` have road (curb included) at (x, y), at about the height `z`: a road passing over or under is not there. */
const roadsAt = (place: Place, path: Path, x: number, y: number, z: number) =>
  place.paths.filter((o) => {
    if (o === path) return false;
    return stretches(o).some(([a, b], j) => {
      const [d, t, zo] = byPath(x, y, o, j, a, b);
      return d <= halfAt(o, j, t) + o.curb && Math.abs(zo - z) <= SAME_LEVEL;
    });
  });

/** The runs of `line` whose points are kept, each as its own line. */
const runs = <T>(line: T[], closed: boolean, keep: boolean[]): T[][] => {
  const out: T[][] = [];
  let run: T[] = [];
  line.forEach((p, i) => {
    if (keep[i]) run.push(p);
    else if (run.length) out.push(run), (run = []);
  });
  if (run.length) {
    // On a closed line a run through its first point joins the last one.
    if (closed && out.length && keep[0] && out[0]![0] === line[0]) out[0] = [...run, ...out[0]!];
    else out.push(run);
  }
  return out;
};

/**
 * Points along a path, `off` metres to its left (negative for right), one per centreline point; `off`
 * may be worked out for each point, as on a road that widens.
 */
export const offsetLine = (path: Path, off: number | ((i: number) => number)): Point[] => {
  const n = path.points.length;
  return path.points.map(([x, y], i) => {
    const prev = path.points[path.closed ? (i - 1 + n) % n : Math.max(0, i - 1)]!;
    const next = path.points[path.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
    const dx = next[0] - prev[0], dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    const by = typeof off === "number" ? off : off(i);
    return [x - (dy / len) * by, y + (dx / len) * by] as const;
  });
};

/** A path's edge line on its `side` (1 left, -1 right): EDGE_LINE_IN in from the road's edge, wherever the edge is. */
export const edgeLine = (path: Path, side: number): Point[] => offsetLine(path, (i) => side * (widthAt(path, i) / 2 - EDGE_LINE_IN));

/** Where the main road's (the first path's) edge lines would be painted, metres in from its edge. */
export const EDGE_LINE_IN = 0.35;

/**
 * The yellow dashes that carry the main road's edge lines across where another road crosses or joins
 * it, so the track can be followed through: each a line along an edge, only where it lies on another road.
 */
export const junctionMarks = (place: Place): Point[][] => {
  const main = place.paths[0];
  if (!main) return [];
  return [1, -1].flatMap((side) => {
    const line = edgeLine(main, side);
    return runs(line, main.closed, line.map(([x, y], i) => roadsAt(place, main, x, y, main.heights?.[i] ?? 0).length > 0));
  });
};

/** A road's two edge lines, where they are painted: each cut into the runs that lie clear of every other road. */
export const edgeLines = (place: Place, path: Path): Point[][] => {
  return [1, -1].flatMap((side) => {
    const line = edgeLine(path, side);
    return runs(line, path.closed, line.map(([x, y], i) => roadsAt(place, path, x, y, path.heights?.[i] ?? 0).length === 0));
  });
};

/** How deep a bumper is, metres: a double row of tyres, deep enough that a corner pushed in never comes out the far side. */
export const BUMPER_DEPTH = 1.6;

/**
 * The bumpers: barriers of tyres standing a path's `bumpers` metres off its road on the outside of each
 * bend (one turning more than about 2° in 6 m), wherever they would stand on open ground: gapped where a
 * road (another, or the same path's far side) or its edge comes within a few metres, and a few metres
 * clear of the wall. Each a line of points about a metre apart along the bumper's middle; runs of under
 * 6 m are left out.
 */
const bumperCache = new WeakMap<Place, Point[][]>();
export const bumpers = (from: Place): Point[][] => {
  const place = originOf(from);
  const cached = bumperCache.get(place);
  if (cached) return cached;
  const out = place.paths.flatMap((path) => {
    if (!path.bumpers) return [];
    const n = path.points.length;
    const at = (i: number) => path.points[path.closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]!;
    // Off the road's edge, wherever the edge is.
    const off = (i: number) => widthAt(path, i) / 2 + path.curb + path.grass + (path.apron ?? 0) + path.bumpers! + BUMPER_DEPTH / 2;
    const room = BUMPER_DEPTH / 2 + 3;
    /** Whether a bumper at p, standing off point i, has open ground round it. */
    const open = ([x, y]: Point, i: number) =>
      (!place.wall || wallReach({ ...place.wall, rx: place.wall.rx - room, ry: place.wall.ry - room }, x, y) < 1) &&
      place.paths.every((o) =>
        stretches(o).every(([p, q], j) => {
          if (o === path) {
            const apart = Math.abs(i - j);
            if ((path.closed ? Math.min(apart, n - apart) : apart) < off(i) * 2) return true;
          }
          return distanceTo(x, y, p, q) > Math.max(halfAt(o, j, 0), halfAt(o, j, 1)) + o.curb + o.grass + (o.apron ?? 0) + room;
        }),
      );
    return ([1, -1] as const).flatMap((side) => {
      const line = offsetLine(path, (i) => side * off(i));
      const keep = path.points.map((b, i) => {
        const a = at(i - 3), c = at(i + 3);
        const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
        const turn = (ux * vy - uy * vx) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1);
        // Turning left, the outside is on the right.
        return side * turn < -0.04 && open(line[i]!, i);
      });
      return runs(line, path.closed, keep).filter((r) => r.length >= 6);
    });
  });
  bumperCache.set(place, out);
  return out;
};

type BarrierGrid = Map<string, { a: Point; b: Point }[]>;
const barrierGrids = new WeakMap<Place, BarrierGrid>();
const barrierGridOf = (from: Place) => {
  const place = originOf(from);
  let grid = barrierGrids.get(place);
  if (grid) return grid;
  grid = new Map();
  for (const line of bumpers(place))
    for (let i = 0; i + 1 < line.length; i++) file(grid, line[i]!, line[i + 1]!, BUMPER_DEPTH, { a: line[i]!, b: line[i + 1]! });
  barrierGrids.set(place, grid);
  return grid;
};

/**
 * How far (x, y) is into one solid, metres, and the way back out, square through a face of it; clear of it,
 * how far off its nearest face or corner is, negative, and the way from there.
 *
 * Inside it, the face is the nearest one. But with `middle`, the middle of whatever is asking (a car's own,
 * the Player's), and that outside the box, it is the face it came in by: the last one the line from its
 * middle crosses, and the depth is back to that face. A car's corner a hand inside another car's tail,
 * right by its flank, is then sent back out of the tail; by the nearest face it was nudged sideways out of
 * the flank, each front corner its own way, and the car drove on in (3 m into a parked car, 2026-12-10).
 * Only when that face is within `IN_BY` of the point, though: further than anything sinks in, the point
 * did not come in that way (the asker is astride the box, its middle past it), and the nearest face it is.
 */
/**
 * The furthest a point can have come into a solid by a face, metres: a wall's give (the Tuning's, 0.45 m)
 * and a substep's travel. Keep it under half the thinnest solid (the Garage's side walls, 1.2 m), or a
 * point in the middle of one could be sent out either side.
 */
export const IN_BY = 0.6;

export const pastSolid = (s: Solid, x: number, y: number, middle?: Point): { depth: number; nx: number; ny: number } => {
  const cos = Math.cos(s.yaw), sin = Math.sin(s.yaw);
  const halfLong = s.length / 2, halfWide = s.width / 2;
  // Along its length and across it from its middle, and how far inside each pair of faces that is.
  const along = (x - s.x) * cos + (y - s.y) * sin, across = (y - s.y) * cos - (x - s.x) * sin;
  const inAlong = halfLong - Math.abs(along), inAcross = halfWide - Math.abs(across);
  if (inAlong < 0 || inAcross < 0) {
    // Outside it: clear by how far off its nearest face, or corner, is.
    const off = Math.hypot(Math.min(inAlong, 0), Math.min(inAcross, 0));
    const a = (inAlong < 0 ? -inAlong : 0) * Math.sign(along), c = (inAcross < 0 ? -inAcross : 0) * Math.sign(across);
    return { depth: -off, nx: (a * cos - c * sin) / off, ny: (a * sin + c * cos) / off };
  }
  // Inside: out by an end (its front, +1, or its back) or by a side (its left, +1, or its right). The nearest, unless the middle says.
  let end = along < 0 ? -1 : 1, side = across < 0 ? -1 : 1;
  const nearest = inAlong <= inAcross;
  let byEnd = nearest;
  if (middle) {
    const fromAlong = (middle[0] - s.x) * cos + (middle[1] - s.y) * sin, fromAcross = (middle[1] - s.y) * cos - (middle[0] - s.x) * sin;
    // How far along the line from the middle to the point it crosses the ends' face, and the sides': 0 at the middle, 1 at the point; none if the middle is between that pair.
    const atEnd = Math.abs(fromAlong) > halfLong ? (Math.abs(fromAlong) - halfLong) / Math.abs(fromAlong - along) : -1;
    const atSide = Math.abs(fromAcross) > halfWide ? (Math.abs(fromAcross) - halfWide) / Math.abs(fromAcross - across) : -1;
    if (atEnd >= 0 || atSide >= 0) {
      // The one crossed last is where the line comes into the box.
      byEnd = atEnd >= atSide;
      const by = byEnd ? Math.sign(fromAlong) : Math.sign(fromAcross);
      // Deeper than anything comes in by that face, it came in by another: a car astride a thin wall, its
      // middle past the wall's end, had a corner a hand inside one side sent out of the far end, the wall's length away.
      if ((byEnd ? halfLong - by * along : halfWide - by * across) > IN_BY) byEnd = nearest;
      else if (byEnd) end = by;
      else side = by;
    }
  }
  return byEnd ? { depth: halfLong - end * along, nx: end * cos, ny: end * sin } : { depth: halfWide - side * across, nx: -side * sin, ny: side * cos };
};

/**
 * How far (x, y) is into something solid, metres (negative clear of it), and the way back out: the tyre
 * wall past its face, a bumper within half its depth of its middle line, or one of the place's `solids`
 * (a box, `pastSolid`: out square through its nearest face, or with `middle` the face it came in by), whichever it is
 * deepest in. Clear of them all, the nearest's (minus infinity with nothing there). A solid counts for a
 * caller that gives no height, and for one within the solid's `high` (SOLID_HIGH unless it says) of the
 * ground it stands on.
 *
 * With `z`, the height the car is at, the raised roads' barriers count too (DSM-42), each only for a car
 * at its height. A car up on a road BARRIER_FROM high or more is held at the road's edge, except where
 * another road at its height carries on. With `middle`, the car's own middle, a car whose middle is on
 * no road at that height came up the bank from outside, and is pushed back out, away from the road, BARRIER_BACK short
 * of its edge; without it every car is taken to be on the road. A car below such a road is held out of its bank, at the bank's
 * foot, and where a road at the car's own height runs through the bank or under the road, at that
 * road's edges (a Tunnel's walls). A car on a road at its own height is clear of them all.
 */
export const pastBarrier = (place: Place, x: number, y: number, z?: number, middle?: Point) => {
  let best = { depth: -Infinity, nx: 0, ny: 0 };
  const wall = place.wall;
  if (wall) {
    const gx = (2 * (x - wall.x)) / (wall.rx * wall.rx), gy = (2 * (y - wall.y)) / (wall.ry * wall.ry);
    const g = Math.hypot(gx, gy) || 1;
    best = { depth: (wallReach(wall, x, y) - 1) / g, nx: -gx / g, ny: -gy / g };
  }
  for (const { a, b } of barrierGridOf(place).get(cellOf(x, y)) ?? []) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    const [px, py] = [x - a[0] - t * dx, y - a[1] - t * dy];
    const d = Math.hypot(px, py);
    const depth = BUMPER_DEPTH / 2 - d;
    if (depth > best.depth) best = { depth, nx: d > 1e-9 ? px / d : 0, ny: d > 1e-9 ? py / d : 0 };
  }
  // Whatever else stands on the ground (the Garage's walls, a parked car), to a caller near the height it stands at.
  const solids = place.solids;
  if (solids)
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i]!;
      if (z !== undefined && Math.abs(z - (s.z ?? 0)) > (s.high ?? SOLID_HIGH)) continue;
      const hit = pastSolid(s, x, y, middle);
      if (hit.depth > best.depth) best = hit;
    }
  if (z === undefined || !isRaised(place)) return best;
  // A bridge's columns, to a car beneath it.
  for (const c of columns(place)) {
    if (z > c.top - SAME_LEVEL) continue;
    const d = Math.hypot(x - c.x, y - c.y);
    if (COLUMN_RADIUS - d > best.depth) best = { depth: COLUMN_RADIUS - d, nx: d > 1e-9 ? (x - c.x) / d : 1, ny: d > 1e-9 ? (y - c.y) / d : 0 };
  }

  // Each pass of a road by the point, by its nearest stretch (as heightAt has them): a stretch further
  // along a slope is higher, and would be taken for a bank standing over the car's own road, yet a road
  // passing over itself is another pass, and a bank.
  passes.length = 0;
  for (const s of gridOf(place).get(cellOf(x, y)) ?? []) {
    const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1];
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (y - s.a[1]) * dy) / (dx * dx + dy * dy || 1)));
    const [px, py] = [x - s.a[0] - t * dx, y - s.a[1] - t * dy];
    // Past the road's edge where it is: a road that widens has it further out.
    const d = Math.hypot(px, py), past = d - s.reach - s.grow * t;
    const pass = passes.find((o) => o.path === s.path && Math.min(Math.abs(o.stretch - s.stretch), s.of - Math.abs(o.stretch - s.stretch)) <= ONE_PASS);
    if (pass && past >= pass.past) continue;
    const to = pass ?? { path: s.path, stretch: 0, past: 0, z: 0, ux: 0, uy: 0, open: false, run: BANK_RUN, from: BARRIER_FROM, end: Infinity, ex: 0, ey: 0 };
    if (!pass) passes.push(to);
    // Under a bridge's walled part, how far in from the wall across its end the point is, and the way back out to the open floor.
    const len = Math.hypot(dx, dy) || 1;
    to.end = Infinity;
    if (s.ahead < Infinity || s.behind < Infinity) {
      const on = s.ahead + (1 - t) * len, back = s.behind + t * len, way = (on <= back ? 1 : -1) / len;
      (to.end = Math.min(on, back)), (to.ex = dx * way), (to.ey = dy * way);
    }
    (to.open = s.open), (to.run = s.run), (to.from = s.from), (to.stretch = s.stretch), (to.past = past), (to.z = leant(s.za + (s.zb - s.za) * t, s.ka + (s.kb - s.ka) * t, (dx * py - dy * px) / len, s.reach + s.grow * t)), (to.ux = d > 1e-9 ? px / d : 0), (to.uy = d > 1e-9 ? py / d : 0);
  }
  // The nearest road at the car's own height, and the bank it is deepest in of the roads higher than it.
  let own = Infinity, ownHigh = false, ownZ = 0, ox = 0, oy = 0;
  let solid = { depth: -Infinity, nx: 0, ny: 0, z: 0 };
  for (const { past, z: zs, ux, uy, open, run, from, end, ex, ey } of passes) {
    if (Math.abs(zs - z) <= SAME_LEVEL) {
      if (past < own) (own = past), (ownHigh = zs >= from), (ownZ = zs), (ox = -ux), (oy = -uy);
    } else if (!open && zs > z && zs >= BARRIER_FROM) {
      // A bridge's walled part is closed across its end too: a car come in under the open stretches is nearer that wall than a side.
      const side = zs * run - past, across = end < side;
      const depth = across ? end : side;
      if (depth > solid.depth) solid = { depth, nx: across ? ex : ux, ny: across ? ey : uy, z: zs };
    }
  }
  if (own <= 0) return best;
  const edge = { depth: own, nx: ox, ny: oy, z: ownZ };
  if (solid.depth > 0) {
    // In a bank or under a road: the way out is the bank's foot, or the car's own road if that is nearer
    // and truly a level below (not the same road a little further down its climb).
    if (own < solid.depth && solid.z - ownZ > SAME_LEVEL) solid = edge;
    if (solid.depth > BARRIER_DEPTH) return best;
  } else if (ownHigh && own <= BARRIER_DEPTH) {
    // A car whose middle is on no road up here came from outside, and the barrier's back pushes it away. One
    // whose middle is on one came off the road, however far its corner was thrown, and at a join the road
    // nearest its corner may not be the one it is on. (Not told by its height:
    // on a climb a corner up the road is higher than the car.)
    const outside = middle !== undefined && !onRoadAt(place, middle[0], middle[1], z);
    const back = Math.min(BARRIER_BACK, BARRIER_FACE + Math.max(0, ownZ - BARRIER_FROM) * BANK_RUN);
    solid = outside ? { depth: back - own, nx: -ox, ny: -oy, z: ownZ } : edge;
  }
  return solid.depth > best.depth ? { depth: solid.depth, nx: solid.nx, ny: solid.ny } : best;
};
const passes: { path: number; stretch: number; past: number; z: number; ux: number; uy: number; open: boolean; run: number; from: number; end: number; ex: number; ey: number }[] = [];

/** A column holding a bridge up: where it stands and how high the road's middle is over it, metres. */
export interface Column {
  x: number;
  y: number;
  top: number;
}
const columnsOf = new WeakMap<Place, Column[]>();
/**
 * The columns under every bridge's open stretches: one under the road's middle every COLUMN_GAP points,
 * and none where a road lies on the floor there, so a road drawn beneath a bridge clears its own way.
 */
export const columns = (from: Place): Column[] => {
  const place = originOf(from);
  let all = columnsOf.get(place);
  if (all) return all;
  all = [];
  columnsOf.set(place, all);
  const room = COLUMN_RADIUS + 1.5;
  for (const path of place.paths) {
    if (!path.bridge) continue;
    const n = path.points.length;
    path.points.forEach(([x, y], i) => {
      if (i % COLUMN_GAP || !isOpen(path, i) || !isOpen(path, (i - 1 + n) % n)) return;
      if ([[0, 0], [room, 0], [-room, 0], [0, room], [0, -room]].some(([ox, oy]) => onRoadAt(place, x + ox!, y + oy!, 0))) return;
      all!.push({ x, y, top: path.heights![i]! });
    });
  }
  return all;
};
/** Whether (x, y) is on a road, any of them, where it is within SAME_LEVEL of `z`. */
const onRoadAt = (place: Place, x: number, y: number, z: number) =>
  (gridOf(place).get(cellOf(x, y)) ?? []).some((s) => {
    const [d, t, zs] = byStretch(x, y, s);
    return d <= s.reach + s.grow * t && Math.abs(zs - z) <= SAME_LEVEL;
  });

/** A barrier to draw: a line along a raised road's edge, and how high the road is at each of its points. */
export interface Barrier {
  line: Point[];
  heights: number[];
  /** Which way is away from the road at each point, a metre long. */
  outward: Point[];
}

/**
 * The barriers along the edges of the raised roads (BARRIER_FROM high or more), for drawing: each side of
 * each road, cut where another road at the same height joins or crosses, as `pastBarrier` has them.
 */
export const barriers = (place: Place): Barrier[] =>
  place.paths.flatMap((path) => {
    const middle = path.heights;
    if (!middle) return [];
    // The edge is where the road's width puts it at each point (DSM-41).
    const off = (i: number) => widthAt(path, i) / 2 + path.curb;
    return [1, -1].flatMap((side) => {
      // Each edge at its own height: on a road that leans, one is higher than the road's middle and one lower.
      const heights = middle.map((z, i) => Math.max(0, z + side * off(i) * (path.tilts?.[i] ?? 0)));
      // A bridge's edge has no bank beside it, so its barrier starts lower.
      const from = holdsFrom(path);
      if (!heights.some((z) => z >= from)) return [];
      const line = offsetLine(path, (i) => side * off(i));
      const outward = line.map(([px, py], i): Point => [(px - path.points[i]![0]) / off(i), (py - path.points[i]![1]) / off(i)]);
      // Just outside the edge: on another road at this height, there is no barrier.
      const keep = line.map(([px, py], i) => heights[i]! >= from && roadsAt(place, path, px + outward[i]![0] * 0.3, py + outward[i]![1] * 0.3, heights[i]!).length === 0);
      // Round a closed road a run through its first point is one piece, and an unbroken one comes back to its start.
      const all = line.map((_, i) => i);
      const pieces = keep.every(Boolean) ? [path.closed ? [...all, 0] : all] : runs(all, path.closed, keep);
      return pieces.filter((r) => r.length > 1).map((r) => ({ line: r.map((i) => line[i]!), heights: r.map((i) => heights[i]!), outward: r.map((i) => outward[i]!) }));
    });
  });
