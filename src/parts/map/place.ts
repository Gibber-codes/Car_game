/**
 * Where the car drives: roads laid as centreline paths with widths, inside an oval wall of tyres.
 * Off the road is a path's grass edge, then its concrete apron (wider on the outside of a bend), then the place's ground inside the wall
 * (concrete unless it says grass); without a wall, it is all grass. Metres, ISO frame (+y left).
 */
export type Point = readonly [x: number, y: number];

export interface Path {
  name: string;
  /** The centreline, about a metre apart. */
  points: Point[];
  /** Whether the last point joins back to the first. */
  closed: boolean;
  /** The road's width, metres. */
  width: number;
  /** How wide the red-and-white curb is beyond each edge, metres; 0 for none. A curb grips like road. */
  curb: number;
  /** How wide the grass edge is beyond the curb, metres; 0 for none. */
  grass: number;
  /** How wide the concrete apron (run-off) is beyond the grass edge, metres; none if left out. Bumpers line its outer edge. */
  apron?: number;
  /** How much wider the apron is on the outside of each bend, metres, where a car sliding wide runs off; none if left out. */
  runOff?: number;
}

/** The oval wall of stacked tyres: an ellipse about (x, y) with half-widths rx along x and ry along y. Its inner face is the ellipse. */
export interface Wall {
  x: number;
  y: number;
  rx: number;
  ry: number;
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
  /** Where the car starts and which way it points (radians). */
  spawn: { x: number; y: number; yaw: number };
}

/** A path's stretches, each from one point to the next. */
export const stretches = (path: Path) => {
  const n = path.points.length;
  return Array.from({ length: path.closed ? n : n - 1 }, (_, i) => [path.points[i]!, path.points[(i + 1) % n]!] as const);
};

/** How far (x, y) is from the stretch a–b. */
export const distanceTo = (x: number, y: number, [ax, ay]: Point, [bx, by]: Point) => {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};

// A grid of 8 m cells, each holding the stretches whose road (curb included) reaches into it,
// so the road check, asked four times a substep, looks at a handful of stretches, not a thousand.
const CELL = 8;
type Grid = Map<string, { a: Point; b: Point; reach: number; edge: number; apron: number; left: number; right: number }[]>;
const grids = new WeakMap<Place, Grid>();
const gridOf = (place: Place): Grid => {
  let grid = grids.get(place);
  if (grid) return grid;
  grid = new Map();
  for (const path of place.paths) {
    const reach = path.width / 2 + path.curb;
    const edge = reach + path.grass;
    const aprons = apronAt(place, path);
    const n = path.points.length;
    stretches(path).forEach(([a, b], k) => {
      const [p, q] = [aprons[k]!, aprons[(k + 1) % n]!];
      const left = edge + Math.max(p[0], q[0]), right = edge + Math.max(p[1], q[1]);
      const apron = Math.max(left, right);
      const [x0, x1] = [Math.min(a[0], b[0]) - apron, Math.max(a[0], b[0]) + apron].map((v) => Math.floor(v / CELL));
      const [y0, y1] = [Math.min(a[1], b[1]) - apron, Math.max(a[1], b[1]) + apron].map((v) => Math.floor(v / CELL));
      for (let i = x0!; i <= x1!; i++)
        for (let j = y0!; j <= y1!; j++) {
          const key = `${i},${j}`;
          const cell = grid.get(key) ?? [];
          cell.push({ a, b, reach, edge, apron: path.apron ?? 0, left, right });
          grid.set(key, cell);
        }
    });
  }
  grids.set(place, grid);
  return grid;
};

/**
 * How wide the concrete is past each point's grass edge, to its left and right, metres: the apron, and
 * on the outside of a bend (one turning more than about 2° in 6 m) the run-off as well, save where the
 * run-off would reach another road or another part of the same path (as in the corners by the 8's
 * crossing), so it only runs out towards open ground.
 */
const apronCache = new WeakMap<Path, (readonly [left: number, right: number])[]>();
export const apronAt = (place: Place, path: Path): (readonly [left: number, right: number])[] => {
  const cached = apronCache.get(path);
  if (cached) return cached;
  const apron = path.apron ?? 0, runOff = path.runOff ?? 0;
  const n = path.points.length;
  const at = (i: number) => path.points[path.closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]!;
  const edge = path.width / 2 + path.curb + path.grass;
  /** Whether a run-off from point i on `side` (+1 left) stays clear of every other road and its edges, and of the same path's far parts. */
  const clear = (i: number, side: number) => {
    const [x, y] = path.points[i]!;
    const [a, c] = [at(i - 1), at(i + 1)];
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const [lx, ly] = [(-(c[1] - a[1]) / len) * side, ((c[0] - a[0]) / len) * side];
    const far = edge + apron + runOff + 1;
    return [0.5, 1].every((f) => {
      const [px, py] = [x + lx * far * f, y + ly * far * f];
      return place.paths.every((o) =>
        stretches(o).every(([p, q], j) => {
          if (o === path) {
            const apart = Math.abs(i - j);
            if ((path.closed ? Math.min(apart, n - apart) : apart) < far * 2) return true;
          }
          return distanceTo(px, py, p, q) > o.width / 2 + o.curb + o.grass + (o === path ? apron : 0);
        }),
      );
    });
  };
  const widths = path.points.map((b, i) => {
    if (!runOff) return [apron, apron] as const;
    const a = at(i - 3), c = at(i + 3);
    const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
    const turn = (ux * vy - uy * vx) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1);
    // Turning left, the outside is on the right.
    return [apron + (turn < -0.04 && clear(i, 1) ? runOff : 0), apron + (turn > 0.04 && clear(i, -1) ? runOff : 0)] as const;
  });
  // A run-off of a few metres is a stub, not a run-off: those go.
  const out = widths.map((w) => [...w] as [number, number]);
  for (const k of [0, 1] as const) {
    const wide = widths.map((w) => w[k] > apron);
    for (let i = 0; i < n; i++) {
      if (!wide[i] || (path.closed ? wide[(i - 1 + n) % n] : i > 0 && wide[i - 1])) continue;
      let len = 0;
      while (len < n && wide[(i + len) % n] && (path.closed || i + len < n)) len++;
      if (len < 6) for (let j = 0; j < len; j++) out[(i + j) % n]![k] = apron;
    }
  }
  apronCache.set(path, out);
  return out;
};

/** How far out (x, y) is in the wall's ellipse: under 1 inside, 1 on its face. */
export const wallReach = (wall: Wall, x: number, y: number) => ((x - wall.x) / wall.rx) ** 2 + ((y - wall.y) / wall.ry) ** 2;

/** Whether (x, y) is inside the place's wall; with no wall, everywhere is. */
export const insideWall = (place: Place, x: number, y: number) => !place.wall || wallReach(place.wall, x, y) < 1;

/**
 * What the ground at (x, y) is: road within half a width of a path or on its curb; else concrete on any
 * path's apron; else grass on a path's grass edge; else the place's ground inside a wall, grass outside it.
 */
export const surfaceAt = (place: Place, x: number, y: number): Surface => {
  let edge = false, apron = false;
  for (const s of gridOf(place).get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) ?? []) {
    const d = distanceTo(x, y, s.a, s.b);
    if (d <= s.reach) return "tarmac";
    if (d <= s.edge) edge = true;
    else {
      // Which side of the stretch (x, y) is on: its apron may be wider on one side.
      const [dx, dy] = [s.b[0] - s.a[0], s.b[1] - s.a[1]];
      const leftSide = dx * (y - s.a[1]) - dy * (x - s.a[0]) >= 0;
      const wide = leftSide ? s.left : s.right;
      if (d <= Math.min(wide, s.edge + s.apron)) apron = true;
      else if (d <= wide) {
        // A run-off reaches only square out from its own stretch (and a little either side, to close the
        // wedges round a bend), never round its ends, where it would spill across a corner.
        const t = ((x - s.a[0]) * dx + (y - s.a[1]) * dy) / (dx * dx + dy * dy || 1);
        if (t > -0.6 && t < 1.6) apron = true;
      }
    }
  }
  if (apron) return "concrete";
  return edge || !place.wall || !insideWall(place, x, y) ? "grass" : (place.ground ?? "concrete");
};

/** Whether (x, y) is road (a curb counts). */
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
 * A smooth line through `through` (a closed Catmull-Rom spline, centripetal so it never loops on itself
 * between points), laid out again at about a metre apart.
 */
const smooth = (through: Point[]): Point[] => {
  const n = through.length;
  const at = (k: number) => through[((k % n) + n) % n]!;
  const fine: Point[] = [];
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const gap = (a: Point, b: Point) => Math.max(1e-6, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5);
    const t0 = 0, t1 = t0 + gap(p0, p1), t2 = t1 + gap(p1, p2), t3 = t2 + gap(p2, p3);
    const mix = (a: Point, b: Point, ta: number, tb: number, t: number): Point => [
      ((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta),
      ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta),
    ];
    for (let k = 0; k < 64; k++) {
      const t = t1 + ((t2 - t1) * k) / 64;
      const a1 = mix(p0, p1, t0, t1, t), a2 = mix(p1, p2, t1, t2, t), a3 = mix(p2, p3, t2, t3, t);
      fine.push(mix(mix(a1, a2, t0, t2, t), mix(a2, a3, t1, t3, t), t1, t2, t));
    }
  }
  // Even steps of about a metre along it.
  const lengths = [0];
  for (let i = 1; i <= fine.length; i++) {
    const [a, b] = [fine[i - 1]!, fine[i % fine.length]!];
    lengths.push(lengths[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengths[fine.length]!;
  const steps = Math.round(total);
  const out: Point[] = [];
  let j = 0;
  for (let k = 0; k < steps; k++) {
    const s = (total * k) / steps;
    while (lengths[j + 1]! < s) j++;
    const [a, b] = [fine[j]!, fine[(j + 1) % fine.length]!];
    const f = (s - lengths[j]!) / (lengths[j + 1]! - lengths[j]! || 1);
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
};

/** A point `r` from a centre at angle `deg` degrees. */
const polar = ([cx, cy]: Point, r: number, deg: number): Point => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];

// The Drift course: one closed route winding through the whole place, crossing each of the 8's loops
// twice, square on, where they meet their straights. It starts with a long sweeper under the top wall,
// dives into the left loop for a carousel round its middle, crosses the 8 to wiggle along the bottom
// between the loops, coils round the right loop with three tight dents, and crosses back to the top.
// Each loop is entered and left with a flick the other way, so the carousels are linked S-bends.
const COURSE = { width: 10, curb: 1, grass: 0 };
const [L, R]: [Point, Point] = [[-CENTRE, 0], [CENTRE, 0]];
/** Square across a loop's road at `deg` round it, from its outer edge to its inner one (or back). */
const across = (c: Point, deg: number, inward: boolean) => (inward ? [polar(c, 44, deg), polar(c, 26, deg)] : [polar(c, 26, deg), polar(c, 44, deg)]);
const TOP: Point = [0, 32];
const BOTTOM: Point = [0, -32];
const courseLine = smooth([
  // The top sweeper, right to left under the wall.
  ...[30, 60, 90, 120, 150].map((deg) => polar(TOP, 16, deg)),
  ...across(L, 50, true),
  // The left carousel, anticlockwise the long way round the loop's middle, one steady radius.
  polar(L, 19, 75),
  ...[105, 140, 175, 210, 240, 268].map((deg) => polar(L, 13, deg)),
  polar(L, 19, 293),
  ...across(L, -50, false),
  // The bottom sweeper, left to right between the loops, leaning a little out to the left.
  ...([[205, 16], [240, 16.6], [270, 16], [300, 15.6], [335, 16]] as const).map(([deg, r]) => polar(BOTTOM, r, deg)),
  ...across(R, 230, true),
  // The right carousel: anticlockwise round the loop's middle.
  polar(R, 19, 247),
  ...[270, 300, 330, 0, 30, 60, 85].map((deg) => polar(R, 13, deg)),
  polar(R, 18, 110),
  ...across(R, 130, false),
]);

/** The point on `line` nearest (x, y), and which way the line runs there. */
const nearest = (line: Point[], x: number, y: number) => {
  let best = 0;
  line.forEach(([px, py], i) => {
    if (Math.hypot(px - x, py - y) < Math.hypot(line[best]![0] - x, line[best]![1] - y)) best = i;
  });
  const [a, b] = [line[(best - 1 + line.length) % line.length]!, line[(best + 1) % line.length]!];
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

// One side road from the far end of each loop into the course inside it, leaning in off the 8 the way
// the 8 is driven there, so either loop can join the course and the course can rejoin the 8.
const SIDE = { width: 8, curb: 0, grass: 0 };
const leftSide = sideRoad(polar(L, 35, 205), 40, polar(L, 13, 175));
const rightSide = sideRoad(polar(R, 35, -25), -40, polar(R, 13, 5));

/** How wide the 8's concrete apron is each side of its road, metres, and how much wider on the outside of its loops, out to about 2 m from the wall at their tops. */
const APRON = 3;
const RUN_OFF = 5;

export const figureEight: Place = {
  paths: [
    { name: "figure 8", points: eightLine, closed: true, width: WIDTH, curb: 0, grass: 0, apron: APRON, runOff: RUN_OFF },
    { name: "drift course", points: courseLine, closed: true, ...COURSE },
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
  // the 8 onto its run-off rather than across the grass into the wall.
  spawn: { x: 30 * Math.cos(SPLAY), y: -30 * Math.sin(SPLAY), yaw: Math.PI - SPLAY },
};

/** Which paths other than `path` have road (curb included) at (x, y). */
const roadsAt = (place: Place, path: Path, x: number, y: number) =>
  place.paths.filter((o) => o !== path && stretches(o).some(([a, b]) => distanceTo(x, y, a, b) <= o.width / 2 + o.curb));

/** The runs of `line` whose points are kept, each as its own line. */
const runs = (line: Point[], closed: boolean, keep: boolean[]): Point[][] => {
  const out: Point[][] = [];
  let run: Point[] = [];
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

/** Points along a path, `off` metres to its left (negative for right), one per centreline point; `off` may differ point by point. */
export const offsetLine = (path: Path, off: number | ((i: number) => number)): Point[] => {
  const by = typeof off === "number" ? () => off : off;
  const n = path.points.length;
  return path.points.map(([x, y], i) => {
    const prev = path.points[path.closed ? (i - 1 + n) % n : Math.max(0, i - 1)]!;
    const next = path.points[path.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
    const dx = next[0] - prev[0], dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    const o = by(i);
    return [x - (dy / len) * o, y + (dx / len) * o] as const;
  });
};

/** Where the main road's (the first path's) edge lines would be painted, metres in from its edge. */
export const EDGE_LINE_IN = 0.35;

/**
 * The yellow dashes that carry the main road's edge lines across where another road crosses or joins
 * it, so the track can be followed through: each a line along an edge, only where it lies on another road.
 */
export const junctionMarks = (place: Place): Point[][] => {
  const main = place.paths[0];
  if (!main) return [];
  const edge = main.width / 2 - EDGE_LINE_IN;
  return [edge, -edge].flatMap((off) => {
    const line = offsetLine(main, off);
    return runs(line, main.closed, line.map(([x, y]) => roadsAt(place, main, x, y).length > 0));
  });
};

/**
 * The bumpers: low kerbs along the outer edge of each apron, wherever that edge has the concrete on
 * one side and the place's ground on the other (so gapped where a road runs through), inside the wall.
 * Each a line of points about a metre apart.
 */
export const bumpers = (place: Place): Point[][] =>
  place.paths.flatMap((path) => {
    if (!path.apron && !path.runOff) return [];
    const aprons = apronAt(place, path);
    const edge = path.width / 2 + path.curb + path.grass;
    return ([[1, 0], [-1, 1]] as const).flatMap(([side, k]) => {
      const out = (i: number) => side * (edge + aprons[i]![k]);
      const inner = offsetLine(path, (i) => out(i) - side * 0.5);
      const outer = offsetLine(path, (i) => out(i) + side * 0.5);
      const line = offsetLine(path, out);
      const ok = line.map((p, i) =>
        insideWall(place, ...p) && surfaceAt(place, ...inner[i]!) === "concrete" && surfaceAt(place, ...outer[i]!) !== "concrete" && surfaceAt(place, ...outer[i]!) !== "tarmac",
      );
      return runs(line, path.closed, ok).filter((r) => r.length > 2);
    });
  });
