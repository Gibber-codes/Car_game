/** Where the car drives: roads laid as centreline paths with widths, grass everywhere else. Metres, ISO frame (+y left). */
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
}

export interface Place {
  paths: Path[];
  /** How much of the road's grip the grass gives, 0 to 1 (a guess, to tune). */
  grassGrip: number;
  cones: { x: number; y: number }[];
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
type Grid = Map<string, { a: Point; b: Point; reach: number }[]>;
const grids = new WeakMap<Place, Grid>();
const gridOf = (place: Place): Grid => {
  let grid = grids.get(place);
  if (grid) return grid;
  grid = new Map();
  for (const path of place.paths) {
    const reach = path.width / 2 + path.curb;
    for (const [a, b] of stretches(path)) {
      const [x0, x1] = [Math.min(a[0], b[0]) - reach, Math.max(a[0], b[0]) + reach].map((v) => Math.floor(v / CELL));
      const [y0, y1] = [Math.min(a[1], b[1]) - reach, Math.max(a[1], b[1]) + reach].map((v) => Math.floor(v / CELL));
      for (let i = x0!; i <= x1!; i++)
        for (let j = y0!; j <= y1!; j++) {
          const key = `${i},${j}`;
          const cell = grid.get(key) ?? [];
          cell.push({ a, b, reach });
          grid.set(key, cell);
        }
    }
  }
  grids.set(place, grid);
  return grid;
};

/** Whether (x, y) is road: within half a width of a path, or on its curb. Everywhere else is grass. */
export const onRoad = (place: Place, x: number, y: number) =>
  (gridOf(place).get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) ?? []).some(({ a, b, reach }) => distanceTo(x, y, a, b) <= reach);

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
const LOOP = 55;
const CENTRE = 95;
const SPLAY = Math.asin(LOOP / CENTRE); // each straight's angle off the x axis
const TANGENT = CENTRE * Math.cos(SPLAY); // from the crossing to where a straight meets its loop
const along = (angle: number, d: number): Point => [d * Math.cos(angle), d * Math.sin(angle)];

const eightLine: Point[] = [
  // Up and right from the crossing, clockwise the long way round the right loop, back through the crossing,
  // anticlockwise the long way round the left loop, and back to the crossing.
  ...line([0, 0], along(SPLAY, TANGENT)),
  ...arc(CENTRE, 0, LOOP, Math.PI / 2 + SPLAY, -(Math.PI + 2 * SPLAY)),
  ...line(along(-SPLAY, TANGENT), [0, 0]),
  ...line([0, 0], along(Math.PI - SPLAY, TANGENT)),
  ...arc(-CENTRE, 0, LOOP, Math.PI / 2 - SPLAY, Math.PI + 2 * SPLAY),
  ...line(along(Math.PI + SPLAY, TANGENT), [0, 0]),
];

// The inner track: three lobes and three tight dents round a loop's centre, its widest point facing
// out along the x axis, where a short link joins it to the 8.
const lobe = (theta: number) => 28 + 7 * Math.cos(3 * theta) + 2 * Math.sin(2 * theta);
const INNER_STEPS = 260;
const innerTrack = (side: 1 | -1): Point[] =>
  Array.from({ length: INNER_STEPS }, (_, i) => {
    const t = (2 * Math.PI * i) / INNER_STEPS;
    return [side * (CENTRE + lobe(t) * Math.cos(t)), lobe(t) * Math.sin(t)] as const;
  });
const link = (side: 1 | -1): Point[] => [...line([side * (CENTRE + lobe(0)), 0], [side * (CENTRE + LOOP), 0]), [side * (CENTRE + LOOP), 0]];

export const figureEight: Place = {
  paths: [
    { name: "figure 8", points: eightLine, closed: true, width: 12, curb: 0 },
    { name: "right inner track", points: innerTrack(1), closed: true, width: 8, curb: 1 },
    { name: "left inner track", points: innerTrack(-1), closed: true, width: 8, curb: 1 },
    { name: "right link", points: link(1), closed: false, width: 8, curb: 0 },
    { name: "left link", points: link(-1), closed: false, width: 8, curb: 0 },
  ],
  grassGrip: 0.55,
  cones: [],
  // 50 m back down the straight that runs up and right through the crossing, pointing along it.
  spawn: { x: -50 * Math.cos(SPLAY), y: -50 * Math.sin(SPLAY), yaw: SPLAY },
};
