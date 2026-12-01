import {
  BackSide,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Fog,
  CircleGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from "three";
import { distanceTo, stretches, type Path, type Place, type Point, type Wall } from "../place";

// The look of the place: the road, its curbs and paint, the concrete and grass, the tyre wall, the sky
// and the sun. Built from three.js geometry and small shaders, no images, so it is light for a phone.

const HORIZON = "#d9e9f5";
const ZENITH = "#2f6fc4";
const GRASS_NEAR = new Color("#86c64a");
const GRASS_FAR = new Color("#284f1d");
const RED = new Color("#d6262b");
const WHITE = new Color("#f2f2f2");
const RUBBER = new Color("#1c1c1e");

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
    const half = other.width / 2 - 0.05;
    return stretches(other).some(([a, b], j) => {
      if (other === path) {
        const n = path.points.length;
        const apart = Math.abs(i - j);
        if ((path.closed ? Math.min(apart, n - apart) : apart) < path.width * 2) return false;
      }
      return Math.abs(x - a[0]) < half + 2 && Math.abs(y - a[1]) < half + 2 && distanceTo(x, y, a, b) < half;
    });
  });

interface Band {
  /** The band's left and right edges, metres left of the centreline. */
  from: number;
  to: number;
  /** Whether to lay the piece from point i to i + 1. */
  keep?: (i: number, x: number, y: number) => boolean;
  colour?: (i: number) => Color;
}

/** A flat ribbon along a path, one quad per stretch, lifted `lift` metres off the grass. */
const ribbon = (path: Path, band: Band, lift: number) => {
  const left = lefts(path);
  const n = path.points.length;
  const pos: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < (path.closed ? n : n - 1); i++) {
    const j = (i + 1) % n;
    const mid = (band.from + band.to) / 2;
    const [px, py] = path.points[i]!;
    const [lx, ly] = left[i]!;
    if (band.keep && !band.keep(i, px + lx * mid, py + ly * mid)) continue;
    const corner = (k: number, off: number) => {
      const [x, y] = path.points[k]!, [ax, ay] = left[k]!;
      return [x + ax * off, lift, -(y + ay * off)];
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
const roughen = (material: MeshPhongMaterial, look: { grain: number; speckle: number; sheen: number; slabs?: number }) => {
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
        float near = clamp(1.6 - length(fwidth(ground)) * 9.0, 0.0, 1.0);
        float grain = roughHash(floor(ground * 9.0));
        float mid = roughNoise(ground * 1.4);
        float patches = roughNoise(ground * 0.13) * 0.6 + roughNoise(ground * 0.37) * 0.4;
        float light = step(0.94, roughHash(floor(ground * 13.0) + 17.0)) * near;
        float dark = step(0.95, roughHash(floor(ground * 11.0) + 3.0)) * near;
        float tone = 1.0 + ${f(look.grain)} * ((grain - 0.5) * near + (mid - 0.5) * 0.6) + 0.22 * (patches - 0.5);
        diffuseColor.rgb = diffuseColor.rgb * tone * (1.0 - dark * ${f(look.speckle)} * 0.45) + light * ${f(look.speckle)} * 0.12;
        ${slabs}
        float roughSheen = mix(1.0, 0.25 + 1.5 * grain * mid, ${f(look.sheen)} * near) * (0.75 + 0.5 * patches);`,
      )
      .replace("#include <specularmap_fragment>", "#include <specularmap_fragment>\nspecularStrength *= roughSheen;");
  };
  return material;
};

/** The concrete inside the wall: a lighter grey, laid in slabs, a little past the wall's face so it runs under the tyres. */
const makeConcrete = (wall: Wall) => {
  const geometry = new CircleGeometry(1, 128);
  geometry.rotateX(-Math.PI / 2);
  const material = roughen(new MeshPhongMaterial({ color: "#9d9c97", specular: "#2a2a2a", shininess: 8 }), { grain: 0.18, speckle: 0.5, sheen: 0.6, slabs: 6 });
  const mesh = new Mesh(geometry, layer(material, 1));
  mesh.scale.set(wall.rx + 1, 1, wall.ry + 1);
  mesh.position.set(wall.x, 0.01, -wall.y);
  return mesh;
};

/** How many tyres high the wall is stacked, and a tyre's size: its ring's radius and its tube's. */
export const TYRE_STACK = 3;
const TYRE_RING = 0.24;
const TYRE_TUBE = 0.1;

/** Where each stack of tyres stands: round the wall's ellipse, a tyre's width apart, each just outside its face. */
export const tyreStacks = (wall: Wall): Point[] => {
  const out = TYRE_RING + TYRE_TUBE;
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

/** The tyre wall: stacks of tyres round the oval in one instanced mesh, black with red and white bands on top. */
const makeTyreWall = (wall: Wall) => {
  const stacks = tyreStacks(wall);
  const ring = new TorusGeometry(TYRE_RING, TYRE_TUBE, 4, 9);
  ring.rotateX(Math.PI / 2);
  const mesh = new InstancedMesh(ring, new MeshLambertMaterial({ color: "#ffffff" }), stacks.length * TYRE_STACK);
  const m = new Matrix4();
  const c = new Color();
  // A steady shuffle, the same every load, so the tyres sit a little out of line.
  const jitter = (k: number) => {
    const s = Math.sin(k * 12.9898) * 43758.5453;
    return s - Math.floor(s) - 0.5;
  };
  let k = 0;
  stacks.forEach(([x, y], i) => {
    for (let level = 0; level < TYRE_STACK; level++, k++) {
      m.makeRotationY(jitter(k) * 1.2);
      m.setPosition(x + jitter(k + 0.3) * 0.05, TYRE_TUBE + level * TYRE_TUBE * 1.9, -(y + jitter(k + 0.7) * 0.05));
      mesh.setMatrixAt(k, m);
      const top = level === TYRE_STACK - 1;
      c.copy(top ? (Math.floor(i / 6) % 2 ? RED : WHITE) : RUBBER).multiplyScalar(1 + jitter(k + 0.5) * 0.25);
      mesh.setColorAt(k, c);
    }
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
  const near = wall ? [] : place.paths.flatMap((p) => p.points.filter((_, i) => i % 4 === 0).map(([x, y]) => [x, y, p.width / 2 + p.curb] as const));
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
  return new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }));
};

/** The start line: a chequered strip across the spawn's straight, just short of the crossing. */
const makeStartLine = (place: Place, width: number) => {
  const { yaw } = place.spawn;
  const ux = Math.cos(yaw), uy = Math.sin(yaw), nx = -uy, ny = ux;
  // The crossing is where the spawn's straight runs through (0, 0); the line is 10 m before it.
  const back = -10;
  const pos: number[] = [];
  const col: number[] = [];
  const square = 1;
  const across = Math.round(width / square);
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < across; k++) {
      const s0 = back + r * square, s1 = s0 + square;
      const o0 = -width / 2 + k * square, o1 = o0 + square;
      const at = (s: number, o: number) => [ux * s + nx * o, 0.03, -(uy * s + ny * o)];
      const a = at(s0, o0), b = at(s1, o0), c = at(s1, o1), d = at(s0, o1);
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      const { r: cr, g, b: cb } = (r + k) % 2 ? new Color("#111111") : WHITE;
      for (let v = 0; v < 6; v++) col.push(cr, g, cb);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  return new Mesh(geometry, layer(new MeshLambertMaterial({ vertexColors: true }), 5));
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

/** The whole place: grass, concrete, the tyre wall, roads, grass edges, curbs, painted lines and the start line, plus the fog that matches the sky. */
export const makeTrack = (place: Place) => {
  const group = new Group();
  group.add(makeGrass(place));
  if (place.wall) group.add(makeConcrete(place.wall), makeTyreWall(place.wall));

  const clear = (path: Path) => (i: number, x: number, y: number) => !underAnotherRoad(place, path, i, x, y);
  const edges = place.paths
    .filter((p) => p.grass > 0)
    .flatMap((p) => {
      const from = p.width / 2 + p.curb;
      return [from, -(from + p.grass)].map((f) => ribbon(p, { from: f, to: f + p.grass, keep: clear(p) }, 0.015));
    });
  if (edges.length) group.add(new Mesh(merge(edges), layer(new MeshLambertMaterial({ color: GRASS_NEAR }), 2)));

  const roads = place.paths.map((p) => ribbon(p, { from: -p.width / 2, to: p.width / 2 }, 0.02));
  const asphalt = roughen(new MeshPhongMaterial({ color: "#232427", specular: "#6b6b6b", shininess: 14 }), { grain: 0.5, speckle: 1, sheen: 1 });
  group.add(new Mesh(merge(roads), layer(asphalt, 3)));

  const curbs = place.paths
    .filter((p) => p.curb > 0)
    .flatMap((p) =>
      // The left curb and the right one, each band given right edge first so it faces up.
      [p.width / 2, -(p.width / 2 + p.curb)].map((from) =>
        ribbon(p, { from, to: from + p.curb, keep: clear(p), colour: (i) => (Math.floor(i / 2) % 2 ? WHITE : RED) }, 0.02),
      ),
    );
  if (curbs.length) group.add(new Mesh(merge(curbs), layer(new MeshLambertMaterial({ vertexColors: true }), 3)));

  const paint = place.paths.flatMap((p) => {
    const edge = p.width / 2 - 0.35;
    const dashed = (i: number, x: number, y: number) => Math.floor(i / 3) % 2 === 0 && clear(p)(i, x, y);
    return [
      ribbon(p, { from: edge - 0.12, to: edge + 0.12, keep: clear(p) }, 0.03),
      ribbon(p, { from: -edge - 0.12, to: -edge + 0.12, keep: clear(p) }, 0.03),
      ribbon(p, { from: -0.1, to: 0.1, keep: dashed }, 0.03),
    ];
  });
  group.add(new Mesh(merge(paint), layer(new MeshLambertMaterial({ color: "#eeeeee" }), 4)));

  const eight = place.paths[0];
  if (eight) group.add(makeStartLine(place, eight.width));
  return { group, fog: new Fog(HORIZON, 160, 750), horizon: HORIZON };
};
