import { BUMPER_DEPTH, bumpers, COLUMN_RADIUS, columns, edgeLine, edgeLines, junctionMarks, offsetLine, stretches, widthAt, type Garage, type Path, type Place, type Point } from "./place";
import { raisedRoads, type Piece, type RaisedRoad } from "./raised";

/**
 * The place from above, as SVG markup drawn from its own data: the ground, its patches of grass, every path's apron, grass
 * edge, curb, road and centreline, the bumpers, the yellow junction dashes, the tyre wall, and its sizes
 * in metres. One SVG unit is a metre; the
 * place's +y (left) is up the page. A concrete road is drawn in concrete under the tarmac ones, with
 * yellow dashes along its edges and no centreline. A raised road is told from the floor's by its bank,
 * shaded beside it and wider the higher it is, and where it passes over a road it is drawn again on top
 * as a bridge, a parapet line down each side. The Garage, if the place has one, is its walls, its floor and
 * a numbered box for each bay, over the roads, so a road drawn through it is seen to be. Pure, so it is tested without a page.
 */

const TARMAC = "#3b3c40";
const CONCRETE = "#9d9c97";
/** A bank beside a raised road: concrete in shade. */
const BANK = "#7f7e7a";
/** A bridge's parapets. */
const PARAPET = "#d9dce2";
const GRASS = "#5d8f3a";
const RED = "#d6262b";
const WHITE = "#f2f2f2";
const RUBBER = "#1c1c1e";
const YELLOW = "#f2c230";
/** The tyre wall's depth outside its inner face, metres (as the game draws it, about one tyre). */
const WALL_DEPTH = 1.4;
/** Text on the drawing, in metres tall. */
const TEXT = 4;
const INK = "var(--on, #e6eaf2)";
const QUIET = "var(--dim, #9aa1ad)";

const n = (v: number) => +v.toFixed(2);
const metres = (v: number) => `${n(v)} m`;

/** A path's centreline as an SVG path, closed where the path is. */
const line = (path: Path) => {
  const d = path.points.map(([x, y], i) => `${i ? "L" : "M"}${n(x)},${n(-y)}`).join("");
  return path.closed ? `${d}Z` : d;
};

/** A spot on the map as SVG's x,y (its y runs down). */
const spot = ([x, y]: readonly [number, number, ...unknown[]]) => `${n(x)},${n(-y)}`;

/** An open line through points, as an SVG path. */
const polyline = (points: Point[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${n(x)},${n(-y)}`).join("");

const stroke = (path: Path, attr: string, width: number, colour: string, extra = "") =>
  `<path ${attr}="${path.name}" d="${line(path)}" fill="none" stroke="${colour}" stroke-width="${n(width)}" stroke-linejoin="round" stroke-linecap="${path.closed ? "butt" : "round"}"${extra}/>`;

/**
 * A path's road and `beyond` metres past its edge each side (the same all along, or worked out at each
 * point), as one shape: a piece to each stretch (those `keep` says, or all), as wide as the road is at its two ends.
 */
const pieces = (path: Path, beyond: number | ((k: number) => number), keep?: (i: number) => boolean) => {
  const out = (k: number) => widthAt(path, k) / 2 + (typeof beyond === "number" ? beyond : beyond(k));
  const left = offsetLine(path, out), right = offsetLine(path, (k) => -out(k));
  const count = path.points.length;
  let d = "";
  for (let i = 0; i < (path.closed ? count : count - 1); i++) {
    const j = (i + 1) % count;
    if (!keep || keep(i)) d += `M${spot(left[i]!)}L${spot(left[j]!)}L${spot(right[j]!)}L${spot(right[i]!)}Z`;
  }
  return d;
};

/**
 * A path's road and `beyond` metres past its edge each side, drawn: a stroke along its centreline when
 * it is one width, as it always was; a shape as wide as the road is at each point when it widens.
 */
const across = (path: Path, attr: string, beyond: number, colour: string) =>
  path.widths
    ? // A hair of stroke in its own colour closes the seams between the pieces.
      `<path ${attr}="${path.name}" d="${pieces(path, beyond)}" fill="${colour}" stroke="${colour}" stroke-width="0.1" stroke-linejoin="round"/>`
    : stroke(path, attr, path.width + 2 * beyond, colour);

/** A path's narrowest and widest, metres. */
const span = (path: Path): [narrowest: number, widest: number] => (path.widths ? [n(Math.min(...path.widths)), n(Math.max(...path.widths))] : [path.width, path.width]);

/** A Raised road's Bank from above, as the 3D look lays it: each piece from the edge out to its foot, cut where a road passes beneath. None on a Bridge. */
const bank = (r: RaisedRoad) => {
  const d = r.bank.map(({ top, foot }) => `M${spot(top[0])}L${spot(top[1])}L${spot(foot[1])}L${spot(foot[0])}Z`).join("");
  return `<path data-bank="${r.path.name}" d="${d}" fill="${BANK}" stroke="${BANK}" stroke-width="0.1" stroke-linejoin="round"/>`;
};

/** A Bridge's walls from above: a line along each edge where it stands on a wall, and a dashed one across, under the road, where its open stretches begin. */
const bridgeWalls = (r: RaisedRoad) => {
  if (!r.walls.length && !r.endWalls.length) return "";
  const lineOf = (ps: Piece[]) => ps.map(({ top }) => `M${spot(top[0])}L${spot(top[1])}`).join("");
  return (
    (r.walls.length ? `<path data-side-wall="${r.path.name}" d="${lineOf(r.walls)}" fill="none" stroke="${BANK}" stroke-width="0.6" stroke-linecap="round"/>` : "") +
    (r.endWalls.length ? `<path data-end-wall="${r.path.name}" d="${lineOf(r.endWalls)}" fill="none" stroke="${BANK}" stroke-width="0.6" stroke-dasharray="1 1"/>` : "")
  );
};

/** How many stretches of a bridge are drawn either side of the road beneath it, so its parapets are seen to run on over. */
const BRIDGE_ENDS = 3;

/**
 * Where a raised path passes over a road, itself come round again or another: those stretches drawn
 * again, over everything laid so far, with its centreline and a parapet line down each side. Empty if it passes over none.
 */
const bridge = ({ path, over }: RaisedRoad) => {
  const count = path.points.length, last = over.length;
  if (!over.some(Boolean)) return "";
  const near = (i: number) => {
    for (let k = -BRIDGE_ENDS; k <= BRIDGE_ENDS; k++) {
      const at = path.closed ? (((i + k) % last) + last) % last : i + k;
      if (over[at]) return true;
    }
    return false;
  };
  const left = offsetLine(path, (k) => widthAt(path, k) / 2), right = offsetLine(path, (k) => -widthAt(path, k) / 2);
  let [sides, middle] = ["", ""];
  for (let i = 0; i < last; i++) {
    if (!near(i)) continue;
    const j = (i + 1) % count;
    sides += `M${spot(left[i]!)}L${spot(left[j]!)}M${spot(right[i]!)}L${spot(right[j]!)}`;
    middle += `M${spot(path.points[i]!)}L${spot(path.points[j]!)}`;
  }
  const colour = path.surface === "concrete" ? CONCRETE : TARMAC;
  return (
    `<path data-bridge="${path.name}" d="${pieces(path, 0, near)}" fill="${colour}" stroke="${colour}" stroke-width="0.1" stroke-linejoin="round"/>` +
    (path.surface === "concrete" ? "" : `<path d="${middle}" fill="none" stroke="${WHITE}" stroke-width="0.3" opacity="0.7"/>`) +
    `<path d="${sides}" fill="none" stroke="${PARAPET}" stroke-width="0.7" stroke-linecap="round"/>`
  );
};

/** A painted floor, as the Garage's is. */
const FLOOR = "#4b5158";

/**
 * The Garage from above: each wall, its floor (`data-garage`), and for each bay a dashed box where a car
 * stands and its number (`data-bay`), turned as the Garage is.
 */
const garagePlan = (g: Garage) => {
  /** A box `length` along `yaw` and `width` across it about (x, y), as an SVG path. */
  const box = (s: { x: number; y: number; yaw: number; length: number; width: number }) => {
    const [c, sn] = [Math.cos(s.yaw), Math.sin(s.yaw)];
    const corners = ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([a, b]): Point => [s.x + (a * s.length * c - b * s.width * sn) / 2, s.y + (a * s.length * sn + b * s.width * c) / 2]);
    return `${polyline(corners)}Z`;
  };
  // Text reads along the Garage's front, from the left of someone looking in.
  const turn = n(90 - (g.yaw * 180) / Math.PI);
  // A bay's box is a car's room, never more: the repair shop is 20 m deep and wider than its bays (DSM-55).
  const [bayLong, bayWide] = [Math.min(g.depth - 1.6, 5.9), Math.min(g.width / g.bays.length - 0.8, 2.8)];
  return (
    // The floor under the walls: the shop has solids standing on it (its lifts' columns, the office).
    `<path data-garage="${g.bays.length} bays" d="${box({ ...g, length: g.depth })}" fill="${FLOOR}"/>` +
    g.walls.map((w) => `<path data-garage-wall d="${box(w)}" fill="${RUBBER}"/>`).join("") +
    g.bays
      .map(
        (b, i) =>
          `<path data-bay="${i + 1}" d="${box({ ...b, length: bayLong, width: bayWide })}" fill="none" stroke="${WHITE}" stroke-width="0.15" stroke-dasharray="0.6 0.4"/>` +
          `<text x="${n(b.x)}" y="${n(-b.y)}" dy="0.7" font-size="2" text-anchor="middle" fill="${WHITE}" transform="rotate(${turn} ${n(b.x)} ${n(-b.y)})">${i + 1}</text>`,
      )
      .join("")
  );
};

/** How long a path's centreline is, metres. */
const lengthOf = (path: Path) => stretches(path).reduce((sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);

/** Each path's sizes and surface, for the table beside the drawing; apron 0 for none. `width` is the road's own; `narrowest` and `widest` differ from it on one that widens; `highest` is how high it climbs, 0 on the ground. */
export const pathFacts = (place: Place) =>
  place.paths.map((p) => ({ name: p.name, width: p.width, narrowest: span(p)[0], widest: span(p)[1], highest: n(Math.max(0, ...(p.heights ?? []))), curb: p.curb, grass: p.grass, apron: p.apron ?? 0, length: Math.round(lengthOf(p)), closed: p.closed, surface: p.surface ?? "tarmac", lines: p.lines ?? "white" }));

/** What the drawing covers: the wall, or every path with its edges, and room round it for the labels. */
const boundsOf = (place: Place) => {
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  const take = (x: number, y: number, r = 0) => {
    x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r);
  };
  for (const p of place.paths) p.points.forEach(([x, y], i) => take(x, y, widthAt(p, i) / 2 + p.curb + p.grass + (p.apron ?? 0)));
  if (place.wall) {
    const { x, y, rx, ry } = place.wall;
    take(x - rx - WALL_DEPTH, y - ry - WALL_DEPTH);
    take(x + rx + WALL_DEPTH, y + ry + WALL_DEPTH);
  }
  return { x0, x1, y0, y1 };
};

/** A dimension line from a to b (SVG units), its ticks and its label at the middle. */
const dimension = (ax: number, ay: number, bx: number, by: number, label: string, upright = false) => {
  const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
  const tick = (x: number, y: number) =>
    upright ? `M${n(x - 2)},${n(y)}H${n(x + 2)}` : `M${n(x)},${n(y - 2)}V${n(y + 2)}`;
  const text = upright
    ? `<text x="${n(mx)}" y="${n(my)}" transform="rotate(-90 ${n(mx)} ${n(my)})" dy="-1.5" text-anchor="middle">${label}</text>`
    : `<text x="${n(mx)}" y="${n(my)}" dy="-1.5" text-anchor="middle">${label}</text>`;
  return `<g data-dimension stroke="${QUIET}" stroke-width="0.4" fill="${INK}"><path d="M${n(ax)},${n(ay)}L${n(bx)},${n(by)}${tick(ax, ay)}${tick(bx, by)}"/><g stroke="none">${text}</g></g>`;
};

/**
 * The place from above as one `<svg>`. The view covers `frame`, the place itself unless another is
 * given: the editor frames the place without its drawn roads, so the view holds still as one is dragged.
 */
export const planOf = (place: Place, frame: Place = place) => {
  const b = boundsOf(frame);
  const pad = 16;
  const [vx, vy, vw, vh] = [b.x0 - pad, -b.y1 - pad, b.x1 - b.x0 + 2 * pad, b.y1 - b.y0 + 2 * pad];
  const parts: string[] = [];

  // The ground: grass everywhere, and inside the wall the place's ground (concrete unless it says grass).
  parts.push(`<rect x="${n(vx)}" y="${n(vy)}" width="${n(vw)}" height="${n(vh)}" fill="${GRASS}" opacity="0.85"/>`);
  const wall = place.wall;
  if (wall) {
    const ground = place.ground ?? "concrete";
    parts.push(`<ellipse data-ground="${ground}" cx="${n(wall.x)}" cy="${n(-wall.y)}" rx="${wall.rx}" ry="${wall.ry}" fill="${ground === "grass" ? GRASS : CONCRETE}"/>`);
  }
  // The patches of grass, on the ground and under every road.
  for (const patch of place.grass ?? []) parts.push(`<path data-patch d="${polyline(patch)}Z" fill="${GRASS}"/>`);

  // Each path's concrete apron, under everything else on it.
  for (const p of place.paths)
    if (p.apron) parts.push(across(p, "data-apron", p.curb + p.grass + p.apron, CONCRETE));

  // The bank beside each raised road, on the ground and under every road.
  const raised = raisedRoads(place);
  for (const r of raised) parts.push(bank(r));
  // A bridge's columns, on the floor: under the road that stands on them, and seen through it.
  const posts = columns(place).map((c) => `<circle data-column cx="${n(c.x)}" cy="${n(-c.y)}" r="${COLUMN_RADIUS}" fill="${BANK}" stroke="#fff" stroke-width="0.25"/>`);

  // Layer by layer across all the paths, so a road crossing another's edge is drawn over it.
  for (const p of place.paths) if (p.grass > 0) parts.push(across(p, "data-grass", p.curb + p.grass, GRASS));
  for (const p of place.paths)
    if (p.curb > 0)
      parts.push(
        across(p, "data-curb", p.curb, RED),
        // The white blocks of the curb, over its red: two metres on, two off, as the game lays them, where the road widens.
        p.widths
          ? `<path d="${pieces(p, p.curb, (i) => Math.floor(i / 2) % 2 === 1)}" fill="${WHITE}"/>`
          : `<path d="${line(p)}" fill="none" stroke="${WHITE}" stroke-width="${n(p.width + 2 * p.curb)}" stroke-dasharray="1.5 1.5" stroke-linejoin="round"/>`,
      );
  // Concrete roads under the tarmac ones, as the game lays them; a concrete road's paint is yellow dashes along its edges.
  const concrete = (p: Path) => p.surface === "concrete";
  for (const p of place.paths) if (concrete(p)) parts.push(across(p, "data-road", 0, CONCRETE));
  for (const p of place.paths) if (!concrete(p)) parts.push(across(p, "data-road", 0, TARMAC));
  for (const p of place.paths) {
    if (!concrete(p)) parts.push(stroke(p, "data-centre", 0.3, WHITE, ` stroke-dasharray="3 3" opacity="0.7"`));
    else
      for (const side of [1, -1])
        parts.push(`<path data-edge-dash="${p.name}" d="${polyline(edgeLine(p, side))}" fill="none" stroke="${YELLOW}" stroke-width="0.3" stroke-dasharray="1 1"/>`);
  }
  // A road outlined in yellow: its two edge lines, broken where another road lies over them.
  for (const p of place.paths)
    if (!concrete(p) && p.lines === "yellow")
      for (const run of edgeLines(place, p)) if (run.length > 1) parts.push(`<path data-edge-line="${p.name}" d="${polyline(run)}" fill="none" stroke="${YELLOW}" stroke-width="0.45"/>`);
  // Yellow dashes carrying the main road's edges across where another road crosses or joins it.
  for (const m of junctionMarks(place))
    parts.push(`<path data-junction d="${polyline(m)}" fill="none" stroke="${YELLOW}" stroke-width="0.5" stroke-dasharray="1.5 1.5"/>`);
  // Where a raised road passes over another, or over itself, it is drawn again on top: a bridge.
  for (const r of raised) parts.push(bridgeWalls(r), bridge(r));
  // The bumpers: barriers of tyres, black with white blocks, as deep as they are.
  for (const b of bumpers(place))
    parts.push(
      `<path data-bumper d="${polyline(b)}" fill="none" stroke="${RUBBER}" stroke-width="${BUMPER_DEPTH}" stroke-linejoin="round"/>` +
        `<path d="${polyline(b)}" fill="none" stroke="${WHITE}" stroke-width="${n(BUMPER_DEPTH * 0.5)}" stroke-dasharray="1.5 1.5" stroke-linejoin="round"/>`,
    );

  // The Garage, over the roads and under the tyre wall its back is against.
  if (place.garage) parts.push(garagePlan(place.garage));

  if (wall)
    parts.push(
      `<ellipse data-wall cx="${n(wall.x)}" cy="${n(-wall.y)}" rx="${n(wall.rx + WALL_DEPTH / 2)}" ry="${n(wall.ry + WALL_DEPTH / 2)}" fill="none" stroke="${RUBBER}" stroke-width="${WALL_DEPTH}"/>`,
    );

  // Where the car starts, pointing the way it faces.
  const s = place.spawn;
  const [fx, fy] = [Math.cos(s.yaw), -Math.sin(s.yaw)];
  const tip = [s.x + 5 * fx, -s.y + 5 * fy], l = [s.x - 2 * fx - 2 * fy, -s.y - 2 * fy + 2 * fx], r = [s.x - 2 * fx + 2 * fy, -s.y - 2 * fy - 2 * fx];
  parts.push(`<path data-spawn d="M${n(tip[0]!)},${n(tip[1]!)}L${n(l[0]!)},${n(l[1]!)}L${n(r[0]!)},${n(r[1]!)}Z" fill="#f2c94c" stroke="${RUBBER}" stroke-width="0.4"/>`);

  // Sizes in metres: the whole thing across and up, and at each road's first point its width, or how its width runs.
  const [top, left] = [-b.y1 - 6, b.x0 - 6];
  parts.push(dimension(b.x0, top, b.x1, top, wall ? metres(2 * wall.rx) : metres(b.x1 - b.x0)));
  parts.push(dimension(left, -b.y1, left, -b.y0, wall ? metres(2 * wall.ry) : metres(b.y1 - b.y0), true));
  for (const p of place.paths) {
    const [x, y] = p.points[0]!;
    parts.push(`<text data-label="${p.name}" x="${n(x)}" y="${n(-y)}" dy="1.4" text-anchor="middle" fill="${WHITE}" stroke="${RUBBER}" stroke-width="0.6" paint-order="stroke">${span(p)[0] === span(p)[1] ? p.width : `${span(p)[0]} to ${span(p)[1]}`} m</text>`);
  }
  // A 20 m bar at the foot, so any length can be judged.
  const [bx, by] = [b.x1 - 20, -b.y0 + 9];
  parts.push(dimension(bx, by, bx + 20, by, "20 m"));

  parts.push(...posts);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(vx)} ${n(vy)} ${n(vw)} ${n(vh)}" font-size="${TEXT}" font-family="var(--font, system-ui, sans-serif)" role="img" aria-label="The track from above, in metres">${parts.join("")}</svg>`;
};
