/**
 * Where the car drives: roads laid as centreline paths with widths, inside an oval wall of tyres.
 * Inside the wall, ground that isn't road is concrete, save for grass edges along a path; without a
 * wall, it is all grass. Metres, ISO frame (+y left).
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
type Grid = Map<string, { a: Point; b: Point; reach: number; edge: number }[]>;
const grids = new WeakMap<Place, Grid>();
const gridOf = (place: Place): Grid => {
  let grid = grids.get(place);
  if (grid) return grid;
  grid = new Map();
  for (const path of place.paths) {
    const reach = path.width / 2 + path.curb;
    const edge = reach + path.grass;
    for (const [a, b] of stretches(path)) {
      const [x0, x1] = [Math.min(a[0], b[0]) - edge, Math.max(a[0], b[0]) + edge].map((v) => Math.floor(v / CELL));
      const [y0, y1] = [Math.min(a[1], b[1]) - edge, Math.max(a[1], b[1]) + edge].map((v) => Math.floor(v / CELL));
      for (let i = x0!; i <= x1!; i++)
        for (let j = y0!; j <= y1!; j++) {
          const key = `${i},${j}`;
          const cell = grid.get(key) ?? [];
          cell.push({ a, b, reach, edge });
          grid.set(key, cell);
        }
    }
  }
  grids.set(place, grid);
  return grid;
};

/** How far out (x, y) is in the wall's ellipse: under 1 inside, 1 on its face. */
export const wallReach = (wall: Wall, x: number, y: number) => ((x - wall.x) / wall.rx) ** 2 + ((y - wall.y) / wall.ry) ** 2;

/** Whether (x, y) is inside the place's wall; with no wall, everywhere is. */
export const insideWall = (place: Place, x: number, y: number) => !place.wall || wallReach(place.wall, x, y) < 1;

/** What the ground at (x, y) is: road within half a width of a path or on its curb, grass on a path's grass edge, else concrete inside a wall and grass without one. */
export const surfaceAt = (place: Place, x: number, y: number): Surface => {
  let edge = false;
  for (const s of gridOf(place).get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) ?? []) {
    const d = distanceTo(x, y, s.a, s.b);
    if (d <= s.reach) return "tarmac";
    if (d <= s.edge) edge = true;
  }
  return edge || !place.wall || !insideWall(place, x, y) ? "grass" : "concrete";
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

// The twisty track inside the left loop: three lobes and three tight dents round the loop's centre,
// leaning one way so no two corners are alike, joined to the 8 by a short link at its outer end.
const TWISTY = { width: 8, curb: 1, grass: 2.5 };
const lobe = (theta: number) => 13 + 2.6 * Math.cos(3 * theta) + 1.2 * Math.sin(2 * theta);
const TWISTY_STEPS = 140;
const twistyLine: Point[] = Array.from({ length: TWISTY_STEPS }, (_, i) => {
  const t = (2 * Math.PI * i) / TWISTY_STEPS;
  return [-CENTRE - lobe(t) * Math.cos(t), lobe(t) * Math.sin(t)] as const;
});
const linkLine: Point[] = [...line([-CENTRE - lobe(0), 0], [-CENTRE - LOOP, 0]), [-CENTRE - LOOP, 0]];

export const figureEight: Place = {
  paths: [
    { name: "figure 8", points: eightLine, closed: true, width: WIDTH, curb: 0, grass: 0 },
    { name: "twisty track", points: twistyLine, closed: true, ...TWISTY },
    { name: "twisty link", points: linkLine, closed: false, width: TWISTY.width, curb: 0, grass: 0 },
  ],
  grassGrip: 0.55,
  cones: [],
  // An oval of tyres round it all, with room to run wide.
  wall: { x: 0, y: 0, rx: 104, ry: 60 },
  // 30 m back down the straight that runs up and right through the crossing, pointing along it.
  spawn: { x: -30 * Math.cos(SPLAY), y: -30 * Math.sin(SPLAY), yaw: SPLAY },
};
