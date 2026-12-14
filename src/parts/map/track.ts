import {
  BackSide,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Fog,
  CircleGeometry,
  Shape,
  ShapeGeometry,
  Vector2,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Material,
} from "three";
import { makeGarage } from "./garageView";
import { barriers, BUMPER_DEPTH, bumpers, distanceTo, junctionMarks, stretches, type Path, type Place, type Point, type Wall, BANK_RUN, COLUMN_RADIUS, columns, EDGE_LINE_IN, isOpen, roadBelow, SAME_LEVEL, widthAt } from "./place";

// The look of the place: the road, its curbs and paint, the concrete aprons, bumpers and grass, the
// tyre wall, the sky and the sun. Built from three.js geometry and small shaders, no images, so it is light for a phone.

const HORIZON = "#d9e9f5";
const ZENITH = "#2f6fc4";
const GRASS_NEAR = new Color("#86c64a");
const GRASS_FAR = new Color("#284f1d");
const RED = new Color("#d6262b");
const WHITE = new Color("#f2f2f2");
const RUBBER = new Color("#1c1c1e");
const YELLOW = new Color("#f2c230");

/** Which way the sun is in three.js's frame (y up): low ahead and left of the car at its spawn, so the road shines. */
export const sunFrom = (place: Place) => {
  const heading = place.spawn.yaw + 0.35;
  const up = (11 * Math.PI) / 180;
  return new Vector3(Math.cos(heading) * Math.cos(up), Math.sin(up), -Math.sin(heading) * Math.cos(up));
};

/** Each point's left, square to the path (the average of the stretches either side of it). */
const lefts = (path: Path): Point[] => {
  const n = path.points.length;
  return path.points.map((_, i) => {
    const prev = path.points[path.closed ? (i - 1 + n) % n : Math.max(0, i - 1)]!;
    const next = path.points[path.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
    const dx = next[0] - prev[0], dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len] as const;
  });
};

/**
 * Whether paint at (x, y), belonging to `path` at point i, lies on another road: a crossing, or where a
 * link joins. The path's own stretches near i don't count, so its own road never hides its paint.
 */
const underAnotherRoad = (place: Place, path: Path, i: number, x: number, y: number) =>
  place.paths.some((other) => {
    const z = path.heights?.[i] ?? 0;
    return stretches(other).some(([a, b], j) => {
      const half = widthAt(other, j) / 2 - 0.05;
      // A road passing over or under is not on this one: its paint shows.
      if (Math.abs((other.heights?.[j] ?? 0) - z) > SAME_LEVEL) return false;
      if (other === path) {
        const n = path.points.length;
        const apart = Math.abs(i - j);
        if ((path.closed ? Math.min(apart, n - apart) : apart) < widthAt(path, i) * 2) return false;
      }
      return Math.abs(x - a[0]) < half + 2 && Math.abs(y - a[1]) < half + 2 && distanceTo(x, y, a, b) < half;
    });
  });

/** How far left of the centreline, metres: one number all along, or worked out at each point, as on a road that widens. */
type Off = number | ((k: number) => number);
const offAt = (off: Off, k: number) => (typeof off === "number" ? off : off(k));

/** Half a path's width at each of its points: where its edge is. */
const half = (p: Path) => (k: number) => widthAt(p, k) / 2;

interface Band {
  /** The band's left and right edges, metres left of the centreline. */
  from: Off;
  to: Off;
  /** Whether to lay the piece from point i to i + 1. */
  keep?: (i: number, x: number, y: number) => boolean;
  colour?: (i: number) => Color;
}

/** A ribbon along a path, one quad per stretch, lifted `lift` metres off the road's own height (the grass, if it has none). */
const ribbon = (path: Path, band: Band, lift: number) => {
  const left = lefts(path);
  const n = path.points.length;
  const pos: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < (path.closed ? n : n - 1); i++) {
    const j = (i + 1) % n;
    const mid = (offAt(band.from, i) + offAt(band.to, i)) / 2;
    const [px, py] = path.points[i]!;
    const [lx, ly] = left[i]!;
    if (band.keep && !band.keep(i, px + lx * mid, py + ly * mid)) continue;
    const corner = (k: number, edge: Off) => {
      const [x, y] = path.points[k]!, [ax, ay] = left[k]!;
      const off = offAt(edge, k);
      return [x + ax * off, lift + (path.heights?.[k] ?? 0) + off * (path.tilts?.[k] ?? 0), -(y + ay * off)];
    };
    const a = corner(i, band.to), b = corner(j, band.to), c = corner(j, band.from), d = corner(i, band.from);
    // Wound anticlockwise seen from above, so the face looks up.
    pos.push(...a, ...c, ...b, ...a, ...d, ...c);
    if (band.colour) {
      const { r, g, b: bl } = band.colour(i);
      for (let k = 0; k < 6; k++) col.push(r, g, bl);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
  if (band.colour) geometry.setAttribute("color", new Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  return geometry;
};

/**
 * The banks of a raised road: from each edge (its curb included) down to the ground, BANK_RUN out for
 * each metre down, as the map's `heightAt` has the ground there. Nothing where the road is on the ground,
 * and cut open where another road passes under it or through the bank. A bridge has none along its open
 * stretches, and where its bank stops for them a wall closes the bank's end.
 */
const banks = (place: Place, path: Path) => {
  const left = lefts(path);
  const n = path.points.length;
  const out = (k: number) => widthAt(path, k) / 2 + path.curb;
  const pos: number[] = [];
  // A bridge has no bank: a wall straight down from each edge.
  const run = path.bridge ? 0 : BANK_RUN;
  for (let i = 0; i < (path.closed ? n : n - 1); i++) {
    const j = (i + 1) % n;
    if (path.bridge && isOpen(path, i) !== isOpen(path, (i - 1 + n) % n) && (path.closed || i > 0)) {
      // The wall across the walled part's end, under the road, in pieces about a metre wide, seen from either
      // side: a piece over a road on the floor is left out, as the sim lets a car on that road through.
      const [x, y] = path.points[i]!, [ax, ay] = left[i]!;
      const pieces = Math.ceil(2 * out(i));
      const off = (k: number) => -out(i) + (2 * out(i) * k) / pieces;
      const high = (k: number) => Math.max(0, (path.heights?.[i] ?? 0) + off(k) * (path.tilts?.[i] ?? 0));
      const at = (k: number, foot: boolean) => [x + ax * off(k), foot ? 0 : high(k), -(y + ay * off(k))];
      for (let k = 0; k < pieces; k++) {
        if (roadBelow(place, path, x + ax * off(k + 0.5), y + ay * off(k + 0.5), high(k + 0.5))) continue;
        const a = at(k, true), b = at(k, false), c = at(k + 1, false), d = at(k + 1, true);
        pos.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c);
      }
    }
    if (isOpen(path, i)) continue;
    for (const side of [1, -1]) {
      // The edge's own height: on a road that leans, its high side's bank is the taller.
      const z = (k: number) => Math.max(0, (path.heights?.[k] ?? 0) + side * out(k) * (path.tilts?.[k] ?? 0));
      if (z(i) <= 0 && z(j) <= 0) continue;
      // The piece's middle, at its top, half way down and at its foot: a road beneath any of them cuts it out.
      const mid = (share: number) => {
        const off = side * ((out(i) + out(j)) / 2 + (share * run * (z(i) + z(j))) / 2);
        return [(path.points[i]![0] + path.points[j]![0]) / 2 + ((left[i]![0] + left[j]![0]) / 2) * off, (path.points[i]![1] + path.points[j]![1]) / 2 + ((left[i]![1] + left[j]![1]) / 2) * off] as const;
      };
      if ([0.02, 0.5, 1].some((share) => roadBelow(place, path, ...mid(share), (z(i) + z(j)) / 2))) continue;
      const corner = (k: number, foot: boolean) => {
        const [x, y] = path.points[k]!, [ax, ay] = left[k]!;
        const off = side * (out(k) + (foot ? run * z(k) : 0));
        return [x + ax * off, foot ? 0 : z(k), -(y + ay * off)];
      };
      // As the ribbon is wound, so the face looks up: on the left the foot is the further left, on the right the top is.
      const a = corner(i, side > 0), b = corner(j, side > 0), c = corner(j, side < 0), d = corner(i, side < 0);
      pos.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geometry.computeVertexNormals();
  return geometry;
};

/** How thick a bridge's deck is drawn, metres. */
const DECK_THICK = 0.9;

/**
 * A bridge's open stretches, drawn (the mesh named "columns"): the deck's sides and its underside, and
 * the round columns the map's `columns` gives, from the floor to the deck.
 */
const makeBridges = (place: Place) => {
  const pos: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const path of place.paths) {
    if (!path.bridge) continue;
    const left = lefts(path), n = path.points.length;
    const corner = (k: number, side: number, down: number) => {
      const off = side * (widthAt(path, k) / 2 + path.curb);
      return [path.points[k]![0] + left[k]![0] * off, (path.heights?.[k] ?? 0) + off * (path.tilts?.[k] ?? 0) - down, -(path.points[k]![1] + left[k]![1] * off)];
    };
    for (let i = 0; i < (path.closed ? n : n - 1); i++) {
      if (!isOpen(path, i)) continue;
      const j = (i + 1) % n;
      for (const side of [1, -1]) quad(corner(i, side, 0), corner(j, side, 0), corner(j, side, DECK_THICK), corner(i, side, DECK_THICK));
      quad(corner(i, 1, DECK_THICK), corner(j, 1, DECK_THICK), corner(j, -1, DECK_THICK), corner(i, -1, DECK_THICK));
    }
  }
  const SIDES = 14;
  for (const { x, y, top } of columns(place)) {
    const ring = (k: number, h: number) => [x + COLUMN_RADIUS * Math.cos((k / SIDES) * 2 * Math.PI), h, -(y + COLUMN_RADIUS * Math.sin((k / SIDES) * 2 * Math.PI))];
    for (let k = 0; k < SIDES; k++) quad(ring(k, 0), ring(k + 1, 0), ring(k + 1, top - DECK_THICK / 2), ring(k, top - DECK_THICK / 2));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshLambertMaterial({ color: "#a9a7a0", side: DoubleSide }));
  mesh.name = "columns";
  return mesh;
};

/** How high a raised road's barrier stands over the road, and how thick it is drawn, metres. */
export const BARRIER_HIGH = 0.8;
const BARRIER_THICK = 0.3;

/**
 * The barriers along the raised roads' edges (the map's `barriers`), each a plain concrete wall standing
 * on the road's edge, outward from it: its face to the road, its top and its back.
 */
const makeBarriers = (place: Place) => {
  const pos: number[] = [];
  for (const { line, heights, outward } of barriers(place)) {
    const corner = (k: number, out: number, up: number) => [line[k]![0] + outward[k]![0] * out, heights[k]! + up, -(line[k]![1] + outward[k]![1] * out)];
    for (let i = 0; i + 1 < line.length; i++) {
      const j = i + 1;
      const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      quad(corner(i, 0, 0), corner(j, 0, 0), corner(j, 0, BARRIER_HIGH), corner(i, 0, BARRIER_HIGH));
      quad(corner(i, 0, BARRIER_HIGH), corner(j, 0, BARRIER_HIGH), corner(j, BARRIER_THICK, BARRIER_HIGH), corner(i, BARRIER_THICK, BARRIER_HIGH));
      quad(corner(i, BARRIER_THICK, BARRIER_HIGH), corner(j, BARRIER_THICK, BARRIER_HIGH), corner(j, BARRIER_THICK, 0), corner(i, BARRIER_THICK, 0));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshLambertMaterial({ color: "#b9b7b0", side: DoubleSide }));
  mesh.name = "barriers";
  return mesh;
};

/** Lays flat layers in order: each one drawn over the ones before it without flicker at a distance. */
const layer = (material: Material, order: number) => {
  material.polygonOffset = true;
  material.polygonOffsetFactor = -order;
  material.polygonOffsetUnits = -order * 4;
  return material;
};

const merge = (geometries: BufferGeometry[]) => {
  const pos: number[] = [];
  const col: number[] = [];
  for (const g of geometries) {
    pos.push(...(g.getAttribute("position").array as Float32Array));
    const c = g.getAttribute("color");
    if (c) col.push(...(c.array as Float32Array));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
  if (col.length) geometry.setAttribute("color", new Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  return geometry;
};

/**
 * Roughens a flat surface with procedural grain, speckle and patches in its shader, by where it is on
 * the ground, so the sun's sheen breaks up as it does on asphalt. `slabs` lays concrete's joints, metres
 * apart. The fine grain fades out once it is smaller than a pixel, so it never shimmers.
 */
const roughen = <M extends MeshPhongMaterial | MeshLambertMaterial>(material: M, look: { grain: number; speckle: number; sheen: number; slabs?: number }) => {
  const f = (v: number) => v.toFixed(3);
  const key = `rough-${look.grain}-${look.speckle}-${look.sheen}-${look.slabs ?? 0}`;
  material.customProgramCacheKey = () => key;
  const slabs = look.slabs
    ? `vec2 slab = abs(fract(ground / ${f(look.slabs)}) - 0.5);
       diffuseColor.rgb *= 1.0 - 0.28 * smoothstep(0.492, 0.497, max(slab.x, slab.y)) * near;`
    : "";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec2 vGround;\nvoid main() {")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        /* glsl */ `varying vec2 vGround;
        float roughHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float roughNoise(vec2 p) {
          vec2 i = floor(p), u = fract(p);
          u = u * u * (3.0 - 2.0 * u);
          return mix(mix(roughHash(i), roughHash(i + vec2(1.0, 0.0)), u.x), mix(roughHash(i + vec2(0.0, 1.0)), roughHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        void main() {`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        vec2 ground = vGround;
        float near = clamp(1.5 - length(fwidth(ground)) * 30.0, 0.0, 1.0);
        // One hash for the grain and its speckle, one soft noise for the patches: cheap enough for a phone.
        float grain = roughHash(floor(ground * 30.0));
        float patches = roughNoise(ground * 0.2);
        float mid = fract(grain * 7.13);
        float light = step(0.94, mid) * near;
        float dark = step(0.95, fract(grain * 3.71)) * near;
        float tone = 1.0 + ${f(look.grain)} * (grain - 0.5) * near + 0.24 * (patches - 0.5);
        diffuseColor.rgb = diffuseColor.rgb * tone * (1.0 - dark * ${f(look.speckle)} * 0.45) + light * ${f(look.speckle)} * 0.12;
        ${slabs}
        float roughSheen = mix(1.0, 0.25 + 1.5 * grain * mid, ${f(look.sheen)} * near) * (0.75 + 0.5 * patches);`,
      )
      .replace("#include <specularmap_fragment>", "#include <specularmap_fragment>\nspecularStrength *= roughSheen;");
  };
  return material;
};

/** Concrete: a lighter grey, laid in slabs. */
const concrete = (order = 1) => layer(roughen(new MeshLambertMaterial({ color: "#9d9c97" }), { grain: 0.18, speckle: 0.5, sheen: 0.6, slabs: 6 }), order);

/** Concrete over the whole inside of the wall, a little past its face so it runs under the tyres. */
const makeConcrete = (wall: Wall) => {
  const geometry = new CircleGeometry(1, 128);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new Mesh(geometry, concrete());
  mesh.scale.set(wall.rx + 1, 1, wall.ry + 1);
  mesh.position.set(wall.x, 0.01, -wall.y);
  return mesh;
};

/** The patches of grass, each its outline filled flat, just over the ground and under every road. */
const makePatches = (outlines: Point[][]) => {
  const flat = outlines.map((outline) => {
    const geometry = new ShapeGeometry(new Shape(outline.map(([x, y]) => new Vector2(x, y)))).toNonIndexed();
    // From the drawing's x and y to the ground: +y (left) is three.js's -z, and the face looks up.
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, 0.012, 0);
    return geometry;
  });
  return new Mesh(merge(flat), layer(new MeshLambertMaterial({ color: GRASS_NEAR }), 2));
};

/** How many tyres high the wall is stacked, and a tyre's size: its outer radius and its height. */
export const TYRE_STACK = 3;
const TYRE_RADIUS = 0.34;
const TYRE_HEIGHT = 0.22;

/** Where each stack of tyres stands: round the wall's ellipse, a tyre's width apart, each just outside its face. */
export const tyreStacks = (wall: Wall): Point[] => {
  const out = TYRE_RADIUS;
  const steps = 4096;
  const stacks: Point[] = [];
  let walked = 2 * out;
  let px = wall.rx, py = 0;
  for (let i = 0; i < steps; i++) {
    const t = (2 * Math.PI * i) / steps;
    const x = wall.rx * Math.cos(t), y = wall.ry * Math.sin(t);
    walked += Math.hypot(x - px, y - py);
    px = x;
    py = y;
    if (walked < 2 * out) continue;
    walked = 0;
    const nx = Math.cos(t) / wall.rx, ny = Math.sin(t) / wall.ry;
    const n = Math.hypot(nx, ny);
    stacks.push([wall.x + x + (nx / n) * out, wall.y + y + (ny / n) * out]);
  }
  return stacks;
};

/**
 * One stack of tyres as a single light shape, about 40 triangles: each tyre a six-sided drum, a little
 * off line with the others, darker at its foot so the grooves between tyres show, and a top shading to
 * a dark hole in the middle. The top tyre's vertices are white and the rest rubber, so the stack's own
 * colour paints the top band.
 */
const tyreStackShape = () => {
  const pos: number[] = [];
  const col: number[] = [];
  const SIDES = 6;
  const push = (p: number[], shade: number) => {
    pos.push(...p);
    col.push(shade, shade, shade);
  };
  const at = (r: number, a: number, h: number, dx: number) => [dx + r * Math.cos(a), h, r * Math.sin(a)];
  const angle = (s: number) => (2 * Math.PI * s) / SIDES;
  for (let level = 0; level < TYRE_STACK; level++) {
    const shade = level === TYRE_STACK - 1 ? 1 : RUBBER.r;
    const dx = level === 1 ? 0.03 : 0;
    const radius = level === 1 ? TYRE_RADIUS * 0.95 : TYRE_RADIUS;
    const y0 = level * TYRE_HEIGHT, y1 = y0 + TYRE_HEIGHT;
    for (let s = 0; s < SIDES; s++) {
      // Wound to face out; the foot a third as bright as the rest.
      const p = at(radius, angle(s), y0, dx), q = at(radius, angle(s + 1), y0, dx), r = at(radius, angle(s + 1), y1, dx), t = at(radius, angle(s), y1, dx);
      push(p, shade * 0.35), push(r, shade), push(q, shade * 0.35), push(p, shade * 0.35), push(t, shade), push(r, shade);
    }
  }
  // The top, from its rim to the dark hole in the middle.
  const top = TYRE_STACK * TYRE_HEIGHT;
  const o = at(0, 0, top, 0);
  for (let s = 0; s < SIDES; s++) {
    push(at(TYRE_RADIUS, angle(s), top, 0), 1), push(o, 0.02), push(at(TYRE_RADIUS, angle(s + 1), top, 0), 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  return geometry;
};

/** The tyre wall: one instance per stack round the oval, black with red and white bands on top. */
const makeTyreWall = (wall: Wall) => {
  const stacks = tyreStacks(wall);
  const mesh = new InstancedMesh(tyreStackShape(), new MeshLambertMaterial({ vertexColors: true }), stacks.length);
  const m = new Matrix4();
  const c = new Color();
  // A steady shuffle, the same every load, so the stacks sit a little out of line.
  const jitter = (k: number) => {
    const s = Math.sin(k * 12.9898) * 43758.5453;
    return s - Math.floor(s) - 0.5;
  };
  stacks.forEach(([x, y], i) => {
    m.makeRotationY(jitter(i) * 6.3);
    m.setPosition(x + jitter(i + 0.3) * 0.04, 0, -(y + jitter(i + 0.7) * 0.04));
    mesh.setMatrixAt(i, m);
    c.copy(Math.floor(i / 6) % 2 ? RED : WHITE).multiplyScalar(1 + jitter(i + 0.5) * 0.15);
    mesh.setColorAt(i, c);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
};

/** The grass: bright near the wall (or the road, without one), darker far from it, as a grid of shaded points. */
const makeGrass = (place: Place) => {
  const geometry = new PlaneGeometry(1000, 600, 160, 96);
  geometry.rotateX(-Math.PI / 2);
  const wall = place.wall;
  // Every fourth centreline point is near enough for shading.
  const near = wall ? [] : place.paths.flatMap((p) => p.points.filter((_, i) => i % 4 === 0).map(([x, y], i) => [x, y, widthAt(p, i * 4) / 2 + p.curb] as const));
  const position = geometry.getAttribute("position");
  const colours: number[] = [];
  const c = new Color();
  for (let k = 0; k < position.count; k++) {
    const x = position.getX(k), y = -position.getZ(k);
    let gap = Infinity;
    if (wall) gap = (Math.hypot((x - wall.x) / wall.rx, (y - wall.y) / wall.ry) - 1) * Math.min(wall.rx, wall.ry);
    for (const [px, py, reach] of near) gap = Math.min(gap, Math.hypot(x - px, y - py) - reach);
    c.copy(GRASS_NEAR).lerp(GRASS_FAR, 1 - Math.exp(-Math.max(0, gap) / 22));
    colours.push(c.r, c.g, c.b);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colours, 3));
  if (wall && (place.ground ?? "concrete") === "concrete") {
    // No grass drawn under the concrete: the faces wholly inside it go, so the screen is filled once.
    const index = geometry.getIndex()!;
    const inside = (v: number) => Math.hypot((position.getX(v) - wall.x) / (wall.rx + 1), (-position.getZ(v) - wall.y) / (wall.ry + 1)) < 0.98;
    const kept: number[] = [];
    for (let f = 0; f < index.count; f += 3) {
      const [a, b, d] = [index.getX(f), index.getX(f + 1), index.getX(f + 2)];
      if (!(inside(a) && inside(b) && inside(d))) kept.push(a, b, d);
    }
    geometry.setIndex(kept);
  }
  return new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }));
};

/** How tall a bumper is, metres: three tyres, as the wall. */
const BUMPER_HEIGHT = TYRE_STACK * TYRE_HEIGHT;

/** The bumpers: barriers of tyres as deep as the sim's, black with white blocks a metre or so long and a white top band. */
const makeBumpers = (place: Place) => {
  const pos: number[] = [];
  const col: number[] = [];
  let block = 0;
  for (const line of bumpers(place))
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = line[i]!, [bx, by] = line[i + 1]!;
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const [lx, ly] = [(-(by - ay) / len) * (BUMPER_DEPTH / 2), ((bx - ax) / len) * (BUMPER_DEPTH / 2)];
      const at = (x: number, y: number, side: number, h: number) => [x + lx * side, h, -(y + ly * side)];
      const [a0, a1, b0, b1] = [at(ax, ay, 1, 0), at(ax, ay, -1, 0), at(bx, by, 1, 0), at(bx, by, -1, 0)];
      const [a2, a3, b2, b3] = [at(ax, ay, 1, BUMPER_HEIGHT), at(ax, ay, -1, BUMPER_HEIGHT), at(bx, by, 1, BUMPER_HEIGHT), at(bx, by, -1, BUMPER_HEIGHT)];
      // The top and both sides, each two triangles.
      pos.push(...a2, ...a3, ...b3, ...a2, ...b3, ...b2);
      pos.push(...a0, ...a2, ...b2, ...a0, ...b2, ...b0);
      pos.push(...a1, ...b1, ...b3, ...a1, ...b3, ...a3);
      const side = block++ % 2 ? WHITE : RUBBER;
      for (let k = 0; k < 6; k++) col.push(WHITE.r, WHITE.g, WHITE.b);
      for (let k = 0; k < 12; k++) col.push(side.r, side.g, side.b);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  return new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
};

/** How far ahead of the spawn the start line is, metres. */
const START_AHEAD = 20;

/** The start line: a chequered strip across the road the car starts on, START_AHEAD ahead of it and as wide as the road is there. */
const makeStartLine = (place: Place) => {
  const { x, y, yaw } = place.spawn;
  const ux = Math.cos(yaw), uy = Math.sin(yaw), nx = -uy, ny = ux;
  const [cx, cy] = [x + ux * START_AHEAD, y + uy * START_AHEAD];
  // As wide as the first road on the ground under the line's middle is there; as the main road, if there is none.
  let width = place.paths[0]?.width ?? 0;
  for (const p of place.paths) {
    const i = stretches(p).findIndex(([a, b], k) => (p.heights?.[k] ?? 0) < SAME_LEVEL && distanceTo(cx, cy, a, b) <= widthAt(p, k) / 2);
    if (i < 0) continue;
    width = widthAt(p, i);
    break;
  }
  const pos: number[] = [];
  const col: number[] = [];
  const square = 1;
  const across = Math.round(width / square);
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < across; k++) {
      const s0 = r * square, s1 = s0 + square;
      const o0 = -width / 2 + k * square, o1 = o0 + square;
      const at = (s: number, o: number) => [cx + ux * s + nx * o, 0.03, -(cy + uy * s + ny * o)];
      const a = at(s0, o0), b = at(s1, o0), c = at(s1, o1), d = at(s0, o1);
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      const { r: cr, g, b: cb } = (r + k) % 2 ? new Color("#111111") : WHITE;
      for (let v = 0; v < 6; v++) col.push(cr, g, cb);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  const line = new Mesh(geometry, layer(new MeshLambertMaterial({ vertexColors: true }), 6));
  line.name = "start line";
  return line;
};

/** The sky: a dome shaded from a bright horizon to deep blue overhead, with the sun's disc and glow. */
export const makeSky = (sun: Vector3) => {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      sun: { value: sun },
      horizon: { value: new Color(HORIZON) },
      zenith: { value: new Color(ZENITH) },
    },
    vertexShader: /* glsl */ `
      varying vec3 dir;
      void main() {
        dir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    // The colours go straight to the screen (no colour-space step), so they are written as they look.
    fragmentShader: /* glsl */ `
      uniform vec3 sun, horizon, zenith;
      varying vec3 dir;
      void main() {
        vec3 d = normalize(dir);
        vec3 sky = mix(horizon, zenith, pow(clamp(d.y, 0.0, 1.0), 0.45));
        float toward = max(dot(d, sun), 0.0);
        sky += vec3(1.0, 0.85, 0.6) * (0.35 * pow(toward, 24.0) + 0.25 * pow(toward, 4.0) * (1.0 - d.y));
        sky = mix(sky, vec3(1.0, 0.98, 0.9), smoothstep(0.9985, 0.9992, toward));
        gl_FragColor = vec4(sky, 1.0);
      }`,
  });
  // The material's colours are given as they look; three.js would otherwise treat them as linear.
  material.uniforms.horizon!.value.convertLinearToSRGB();
  material.uniforms.zenith!.value.convertLinearToSRGB();
  const sky = new Mesh(new SphereGeometry(1000, 32, 16), material);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  return sky;
};

/** The whole place: grass, concrete, the tyre wall, aprons and bumpers, roads, grass edges, curbs, painted lines, the start line and the Garage if it has one, plus the fog that matches the sky. */
export const makeTrack = (place: Place) => {
  const group = new Group();
  group.add(makeGrass(place));
  if (place.wall) {
    if ((place.ground ?? "concrete") === "concrete") group.add(makeConcrete(place.wall));
    group.add(makeTyreWall(place.wall));
  }
  if (place.grass?.length) group.add(makePatches(place.grass));
  const aprons = place.paths
    .filter((p) => p.apron)
    .map((p) => {
      const out = (k: number) => half(p)(k) + p.curb + p.grass + p.apron!;
      return ribbon(p, { from: (k) => -out(k), to: out }, 0.01);
    });
  if (aprons.length) group.add(new Mesh(merge(aprons), concrete()));
  if (bumpers(place).length) group.add(makeBumpers(place));
  const raised = place.paths.filter((p) => p.heights?.some((z) => z > 0) || p.tilts).map((p) => banks(place, p));
  if (raised.length) group.add(new Mesh(merge(raised), concrete()));
  if (barriers(place).length) group.add(makeBarriers(place));
  if (place.paths.some((p) => p.bridge && p.points.some((_, i) => isOpen(p, i)))) group.add(makeBridges(place));

  const clear = (path: Path) => (i: number, x: number, y: number) => !underAnotherRoad(place, path, i, x, y);
  const edges = place.paths
    .filter((p) => p.grass > 0)
    .flatMap((p) => {
      // The left grass edge and the right one, each band given right edge first so it faces up.
      const inner = (k: number) => half(p)(k) + p.curb;
      return [
        ribbon(p, { from: inner, to: (k) => inner(k) + p.grass, keep: clear(p) }, 0.015),
        ribbon(p, { from: (k) => -(inner(k) + p.grass), to: (k) => -inner(k), keep: clear(p) }, 0.015),
      ];
    });
  if (edges.length) group.add(new Mesh(merge(edges), layer(new MeshLambertMaterial({ color: GRASS_NEAR }), 3)));

  // Concrete roads lie just under the tarmac ones, so tarmac shows where they cross.
  const isConcrete = (p: Path) => p.surface === "concrete";
  const concreteRoads = place.paths.filter(isConcrete).map((p) => ribbon(p, { from: (k) => -half(p)(k), to: half(p) }, 0.018));
  if (concreteRoads.length) group.add(new Mesh(merge(concreteRoads), concrete(3)));

  const roads = place.paths.filter((p) => !isConcrete(p)).map((p) => ribbon(p, { from: (k) => -half(p)(k), to: half(p) }, 0.02));
  // Seen from beneath too, where a road passes under a raised one.
  const asphalt = roughen(new MeshPhongMaterial({ color: "#232427", specular: "#6b6b6b", shininess: 14, side: DoubleSide }), { grain: 0.5, speckle: 1, sheen: 1 });
  if (roads.length) group.add(new Mesh(merge(roads), layer(asphalt, 4)));

  const curbs = place.paths
    .filter((p) => p.curb > 0)
    .flatMap((p) =>
      // The left curb and the right one, each band given right edge first so it faces up.
      [half(p), (k: number) => -(half(p)(k) + p.curb)].map((from) =>
        ribbon(p, { from, to: (k) => from(k) + p.curb, keep: clear(p), colour: (i) => (Math.floor(i / 2) % 2 ? WHITE : RED) }, 0.02),
      ),
    );
  if (curbs.length) group.add(new Mesh(merge(curbs), layer(new MeshLambertMaterial({ vertexColors: true }), 4)));

  // A tarmac road's paint: a line along each edge, white unless the road says yellow, and white dashes down its middle.
  const edgeLines = (p: Path) => [1, -1].map((side) => ribbon(p, { from: (k) => side * (half(p)(k) - EDGE_LINE_IN) - 0.12, to: (k) => side * (half(p)(k) - EDGE_LINE_IN) + 0.12, keep: clear(p) }, 0.03));
  const tarmac = place.paths.filter((p) => !isConcrete(p));
  const paint = tarmac.flatMap((p) => {
    const dashed = (i: number, x: number, y: number) => Math.floor(i / 3) % 2 === 0 && clear(p)(i, x, y);
    return [...(p.lines === "yellow" ? [] : edgeLines(p)), ribbon(p, { from: -0.1, to: 0.1, keep: dashed }, 0.03)];
  });
  if (paint.length) group.add(new Mesh(merge(paint), layer(new MeshLambertMaterial({ color: "#eeeeee" }), 5)));

  // Yellow dashes carrying the main road's edges across each crossing and join, a metre on, a metre off.
  const marks = junctionMarks(place).map((points) =>
    ribbon({ name: "junction", points, closed: false, width: 0, curb: 0, grass: 0 }, { from: -0.12, to: 0.12, keep: (i) => i % 2 === 0 }, 0.03),
  );
  // A concrete road's paint: yellow dashes along both edges, a metre on, a metre off, hidden under a road over it.
  const dashes = place.paths.filter(isConcrete).flatMap((p) =>
    [1, -1].map((side) => {
      const edge = (k: number) => side * (half(p)(k) - EDGE_LINE_IN);
      return ribbon(p, { from: (k) => edge(k) - 0.12, to: (k) => edge(k) + 0.12, keep: (i, x, y) => i % 2 === 0 && clear(p)(i, x, y) }, 0.03);
    }),
  );
  const yellow = [...marks, ...dashes, ...tarmac.filter((p) => p.lines === "yellow").flatMap(edgeLines)];
  if (yellow.length) group.add(new Mesh(merge(yellow), layer(new MeshLambertMaterial({ color: YELLOW }), 5)));

  if (place.paths.length) group.add(makeStartLine(place));
  if (place.garage) group.add(makeGarage(place.garage));
  return { group, fog: new Fog(HORIZON, 160, 750), horizon: HORIZON };
};
