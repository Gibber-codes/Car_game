import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, type Material } from "three";

/**
 * The low-poly car. Source: made for this project, in code, from three.js boxes and cylinders; no
 * third-party asset, so nothing to credit. Every box shares one geometry and the four wheels share
 * three, with seven shared materials: light enough for a phone. The car's frame: x forward, y up, z to its right (three.js's -z is its left).
 */

/** The car's measurements the model is built round, metres: the same ones the simulation uses. */
export interface CarShape {
  wheelbase: number;
  frontWeight: number;
  trackWidth: number;
  wheelRadius: number;
  /** The front wheels' full lock, degrees: the wheel arches leave room for it. */
  steerLockDeg: number;
}

/** One wheel: `pivot` turns about the upright with the steer, `spinner` inside it rolls about the axle. */
export interface WheelModel {
  pivot: Group;
  spinner: Group;
}

export const WHEEL_NAMES = ["frontLeft", "frontRight", "rearLeft", "rearRight"] as const;
export type WheelModelName = (typeof WHEEL_NAMES)[number];

const paint = new MeshStandardMaterial({ color: "#d9452b", roughness: 0.5, flatShading: true });
const glass = new MeshStandardMaterial({ color: "#1f2430", roughness: 0.2, flatShading: true });
const trim = new MeshStandardMaterial({ color: "#26272b", roughness: 0.8, flatShading: true });
const rubber = new MeshStandardMaterial({ color: "#161616", roughness: 0.95, flatShading: true });
const rim = new MeshStandardMaterial({ color: "#c9ccd2", roughness: 0.35, metalness: 0.6, flatShading: true });
const lamp = new MeshStandardMaterial({ color: "#fff4d6", emissive: "#fff4d6", emissiveIntensity: 0.6 });
const tail = new MeshStandardMaterial({ color: "#9a1010", emissive: "#ff2020", emissiveIntensity: 0.4 });

// One unit cube, scaled into every box of the body.
const unitBox = new BoxGeometry(1, 1, 1);

const box = (w: number, h: number, d: number, m: Material, x: number, y: number, z = 0) => {
  const mesh = new Mesh(unitBox, m);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  return mesh;
};

/** How wide each tyre is, metres. */
const TYRE_WIDTH = 0.24;

/** The wheels' parts for radius `r`, made once per car and shared by all four. */
const wheelParts = (r: number) => ({
  // Eight sides reads as round at a phone's size and keeps the triangles few.
  tyre: new CylinderGeometry(r, r, TYRE_WIDTH, 8),
  hub: new CylinderGeometry(r * 0.6, r * 0.6, TYRE_WIDTH + 0.02, 8),
});

const makeWheel = (r: number, parts: ReturnType<typeof wheelParts>): WheelModel => {
  const spinner = new Group();
  const tyre = new Mesh(parts.tyre, rubber);
  tyre.rotation.x = Math.PI / 2;
  const hub = new Mesh(parts.hub, rim);
  hub.rotation.x = Math.PI / 2;
  // A spoke across the rim, so the wheel is seen to spin.
  const spoke = box(r * 1.15, r * 0.22, TYRE_WIDTH + 0.04, trim, 0, 0);
  spinner.add(tyre, hub, spoke);
  const pivot = new Group();
  pivot.add(spinner);
  return { pivot, spinner };
};

/**
 * The car's model with its origin at the centre of mass on the ground, where the simulation's position is.
 * `body` holds everything but the wheels, so it can lean on its springs while the wheels stay on the road.
 */
export const makeCar = (shape: CarShape) => {
  const car = new Group();
  const body = new Group();
  car.add(body);
  const r = shape.wheelRadius;
  const toFront = shape.wheelbase * (1 - shape.frontWeight);
  const toRear = shape.wheelbase * shape.frontWeight;
  const mid = (toFront - toRear) / 2;
  const length = shape.wheelbase + 1.6;
  const front = mid + length / 2, back = mid - length / 2;
  const half = shape.trackWidth / 2;
  // Narrower than the track, so the wheels stand out from the body and are seen to steer and spin.
  const width = shape.trackWidth - 0.1;
  // Wheel arches: by the wheels the lower body is narrow enough for a front wheel at full lock
  // (its inner corner swings in by about half its width plus its radius times the sine of the lock),
  // and the deck above clears the tyre's top.
  const core = 2 * (half - TYRE_WIDTH / 2 - r * Math.sin((shape.steerLockDeg * Math.PI) / 180));
  const arch = r + 0.12;

  const sill = r * 1.15;
  const deckBottom = 2 * r + 0.05;
  const deckTop = sill + 0.45;
  const lowH = deckBottom - sill;
  const lowY = (sill + deckBottom) / 2;
  const span = (from: number, to: number, m: Material, w: number) => box(to - from, lowH, w, m, (from + to) / 2, lowY);
  body.add(
    // The deck over the wheels, full width and length.
    box(length, deckTop - deckBottom, width, paint, mid, (deckBottom + deckTop) / 2),
    // Below it: a narrow core all along, and full-width sills and aprons wherever no wheel is.
    span(back, front, paint, core),
    span(-toRear + arch, toFront - arch, paint, width),
    span(toFront + arch, front, paint, width),
    span(back, -toRear - arch, paint, width),
    box(length * 0.36, 0.12, width * 0.96, paint, mid + length * 0.3, sill + 0.5),
    box(length * 0.5, 0.5, width * 0.86, glass, mid - length * 0.08, sill + 0.7),
    box(length * 0.46, 0.06, width * 0.88, paint, mid - length * 0.08, sill + 0.97),
    box(0.16, 0.22, width, trim, front + 0.04, sill + 0.08),
    box(0.16, 0.22, width, trim, back - 0.04, sill + 0.08),
    box(0.04, 0.1, 0.34, lamp, front + 0.01, sill + 0.34, width * 0.32),
    box(0.04, 0.1, 0.34, lamp, front + 0.01, sill + 0.34, -width * 0.32),
    box(0.04, 0.1, 0.34, tail, back - 0.01, sill + 0.34, width * 0.32),
    box(0.04, 0.1, 0.34, tail, back - 0.01, sill + 0.34, -width * 0.32),
    box(0.3, 0.06, width * 0.9, trim, back + 0.2, sill + 0.62),
  );

  const at: Record<WheelModelName, [number, number]> = {
    frontLeft: [toFront, -half], frontRight: [toFront, half], rearLeft: [-toRear, -half], rearRight: [-toRear, half],
  };
  const parts = wheelParts(r);
  const wheels = {} as Record<WheelModelName, WheelModel>;
  for (const name of WHEEL_NAMES) {
    const wheel = makeWheel(r, parts);
    wheel.pivot.position.set(at[name][0], r, at[name][1]);
    car.add(wheel.pivot);
    wheels[name] = wheel;
  }
  return { car, body, wheels };
};
