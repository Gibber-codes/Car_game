import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  type Camera,
} from "three";
import { createMarks, createSmoke, tyreSlide } from "./effects";
import { WHEEL_NAMES, type CarShape } from "./model";
import type { Snapshot } from "./sim";
import { wheelPlaces } from "./sim/car";

/** How high over the ground the marks lie, metres: just over the painted lines. */
const MARK_HEIGHT = 0.04;
/** How see-through a mark is where the tyre only just slid, and where it slid flat out. */
const MARK_ALPHA = { faint: 0.3, dark: 0.85 };

/** A soft round puff, made in code: white, thinning to nothing at its rim. */
const puffTexture = () => {
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const d = Math.hypot((i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5) * 2;
      data.set([255, 255, 255, 255 * Math.max(0, 1 - d * d) ** 2], (j * n + i) * 4);
    }
  const texture = new DataTexture(data, n, n);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
};

/** `count` four-cornered pieces as one geometry, its corners moved as the game runs: two triangles each. */
const quads = (count: number) => {
  const geometry = new BufferGeometry();
  const at = new BufferAttribute(new Float32Array(count * 12), 3).setUsage(DynamicDrawUsage);
  // White, so the material's colour shows; only the fourth number, how solid a corner is, ever changes.
  const shade = new BufferAttribute(new Float32Array(count * 16).fill(1), 4).setUsage(DynamicDrawUsage);
  const index = new Uint16Array(count * 6);
  for (let q = 0; q < count; q++) index.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 2, q * 4 + 1, q * 4 + 3], q * 6);
  geometry.setAttribute("position", at);
  geometry.setAttribute("color", shade);
  geometry.setIndex(new BufferAttribute(index, 1));
  return { geometry, at, shade };
};

/**
 * The tyre marks and tyre smoke for the game's scene: one mesh each, so two draw calls however
 * much rubber is down and however many cars there are, with `effects.ts`'s caps on both. `update` reads a
 * snapshot of the car being driven; the scene adds the two meshes to itself (they are in the world's frame,
 * not the car's). `shape` is the car they are laid under unless `update` is told another.
 */
export const makeEffects = (shape: CarShape) => {
  const marks = createMarks();
  const smoke = createSmoke();
  // Each car's tyres are where its own measurements put them, worked out once a car.
  const places = new WeakMap<CarShape, ReturnType<typeof wheelPlaces>>();
  const tyresOf = (car: CarShape) => {
    let at = places.get(car);
    if (!at) places.set(car, (at = wheelPlaces(car)));
    return at;
  };
  let under = shape;

  const ground = quads(marks.cap);
  ground.geometry.setDrawRange(0, 0);
  const markMesh = new Mesh(
    ground.geometry,
    new MeshBasicMaterial({
      // Black: the asphalt is nearly so, and rubber laid on it shows as a smooth darker band.
      color: "#000000", vertexColors: true, transparent: true, depthWrite: false,
      // Seen from either side, in one pass: flat and writing no depth, drawing it twice would change nothing.
      side: DoubleSide, forceSinglePass: true,
      // Over every flat layer of the track (the map's own go up to 6), without flicker at a distance.
      polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -32,
    }),
  );
  const air = quads(smoke.cap);
  const uv = new Float32Array(smoke.cap * 8);
  for (let q = 0; q < smoke.cap; q++) uv.set([0, 0, 1, 0, 0, 1, 1, 1], q * 8);
  air.geometry.setAttribute("uv", new BufferAttribute(uv, 2));
  const smokeMesh = new Mesh(
    air.geometry,
    new MeshBasicMaterial({ color: "#e4e2dd", map: puffTexture(), vertexColors: true, transparent: true, depthWrite: false }),
  );
  // Their corners move every frame, so three.js's own guess at where they are would hide them.
  markMesh.frustumCulled = smokeMesh.frustumCulled = false;
  markMesh.renderOrder = 1;
  smokeMesh.renderOrder = 2;
  smokeMesh.visible = false;

  /** Copies one piece of mark into the mesh (the simulation's (x, y) is three.js's (x, 0, -y)). */
  const drawPiece = (piece: number) => {
    for (let c = 0; c < 4; c++) {
      const v = piece * 4 + c;
      ground.at.setXYZ(v, marks.corners[piece * 8 + c * 2]!, marks.heights[piece * 2 + (c >> 1)]! + MARK_HEIGHT, -marks.corners[piece * 8 + c * 2 + 1]!);
      const slid = marks.strength[piece * 2 + (c >> 1)]!;
      ground.shade.setW(v, MARK_ALPHA.faint + (MARK_ALPHA.dark - MARK_ALPHA.faint) * slid);
    }
    ground.at.addUpdateRange(piece * 12, 12);
    ground.shade.addUpdateRange(piece * 16, 16);
    ground.at.needsUpdate = ground.shade.needsUpdate = true;
    ground.geometry.setDrawRange(0, marks.count() * 6);
  };

  /** Turns every puff to face the camera, as a square of its size about its middle. */
  const drawSmoke = (camera: Camera) => {
    const m = camera.matrixWorld.elements;
    for (let i = 0; i < smoke.cap; i++) {
      const s = smoke.size[i]! / 2;
      // Its middle sits high enough that the ground cuts off only its thin rim.
      const cx = smoke.x[i]!, cy = Math.max(smoke.h[i]!, smoke.ground[i]! + s * 0.8), cz = -smoke.y[i]!;
      for (let c = 0; c < 4; c++) {
        const r = c & 1 ? s : -s, u = c & 2 ? s : -s;
        air.at.setXYZ(i * 4 + c, cx + m[0]! * r + m[4]! * u, cy + m[1]! * r + m[5]! * u, cz + m[2]! * r + m[6]! * u);
        air.shade.setW(i * 4 + c, smoke.alpha[i]!);
      }
    }
    air.at.needsUpdate = air.shade.needsUpdate = true;
  };

  /**
   * Draws a snapshot's marks and smoke; `dt` is the frame's seconds, and the camera must already be placed.
   * `car` is the car the snapshot is of, when the Player has changed car: its tyres are where its own
   * measurements put them. What is already down stays; no mark runs from the last car's tyres to this one's.
   */
  const update = (snap: Snapshot, dt: number, camera: Camera, car: CarShape = under) => {
    if (car !== under) {
      under = car;
      // Each tyre is lifted, as one that grips is: its next mark starts afresh where this car's tyre is.
      for (let k = 0; k < WHEEL_NAMES.length; k++) {
        marks.lay(k, 0, 0, 0);
        smoke.emit(k, 0, 0, 0, 0, 0, 0);
      }
    }
    const tyres = tyresOf(car);
    const { x, y, yaw } = snap.drawn;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    // The car's velocity over the ground, for the smoke to carry a little of.
    const { forward, left } = snap.velocity;
    const heading = Math.cos(snap.yaw), side = Math.sin(snap.yaw);
    const vx = forward * heading - left * side, vy = forward * side + left * heading;
    for (let k = 0; k < WHEEL_NAMES.length; k++) {
      const name = WHEEL_NAMES[k]!;
      const [px, py] = tyres[name];
      const wx = x + px * cos - py * sin, wy = y + px * sin + py * cos;
      const slide = tyreSlide(snap.wheels[name]);
      const wz = snap.wheels[name].z;
      const laid = marks.lay(k, wx, wy, slide, wz);
      if (laid >= 0) drawPiece(laid);
      smoke.emit(k, wx, wy, vx, vy, slide, dt, wz);
    }
    // With no puff in the air there is nothing to turn to the camera or to draw.
    smokeMesh.visible = smoke.step(dt) > 0;
    if (smokeMesh.visible) drawSmoke(camera);
  };

  /** What is drawn now, for the tests: pieces of mark on the ground and puffs in the air. */
  const seen = () => ({ marks: marks.count(), smoke: smoke.live() });

  return { marks: markMesh, smoke: smokeMesh, update, seen };
};
