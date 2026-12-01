import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, type Material } from "three";

/**
 * The low-poly car, built from three.js primitives in this file (no model file, no licence: our own,
 * free to use like CC0). 23 meshes of a few hundred triangles and seven shared materials, light
 * enough for a phone. The car's frame: x forward, y up, z to its right (three.js's -z is its left).
 */

/** The car's measurements the model is built round, metres: the same ones the simulation uses. */
export interface CarShape {
  wheelbase: number;
  frontWeight: number;
  trackWidth: number;
  wheelRadius: number;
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

const box = (w: number, h: number, d: number, m: Material, x: number, y: number, z = 0) => {
  const mesh = new Mesh(new BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
};

const makeWheel = (r: number): WheelModel => {
  const width = 0.24;
  const spinner = new Group();
  // Eight sides reads as round at a phone's size and keeps the triangles few.
  const tyre = new Mesh(new CylinderGeometry(r, r, width, 8), rubber);
  tyre.rotation.x = Math.PI / 2;
  const hub = new Mesh(new CylinderGeometry(r * 0.6, r * 0.6, width + 0.02, 8), rim);
  hub.rotation.x = Math.PI / 2;
  // A spoke across the rim, so the wheel is seen to spin.
  const spoke = box(r * 1.15, r * 0.22, width + 0.04, trim, 0, 0);
  spinner.add(tyre, hub, spoke);
  const pivot = new Group();
  pivot.add(spinner);
  return { pivot, spinner };
};

/** The car's model with its origin at the centre of mass on the ground, where the simulation's position is. */
export const makeCar = (shape: CarShape) => {
  const car = new Group();
  const r = shape.wheelRadius;
  const toFront = shape.wheelbase * (1 - shape.frontWeight);
  const toRear = shape.wheelbase * shape.frontWeight;
  const mid = (toFront - toRear) / 2;
  const length = shape.wheelbase + 1.6;
  // Narrower than the track, so the wheels stand out from the body and are seen to steer and spin.
  const width = shape.trackWidth - 0.1;

  // Body: a low slab, a sloped bonnet line made of a shorter block, the cabin set back, bumpers and lamps.
  const sill = r * 1.15;
  car.add(
    box(length, 0.45, width, paint, mid, sill + 0.22),
    box(length * 0.36, 0.12, width * 0.96, paint, mid + length * 0.3, sill + 0.5),
    box(length * 0.5, 0.5, width * 0.86, glass, mid - length * 0.08, sill + 0.7),
    box(length * 0.46, 0.06, width * 0.88, paint, mid - length * 0.08, sill + 0.97),
    box(0.16, 0.22, width, trim, mid + length / 2 + 0.04, sill + 0.08),
    box(0.16, 0.22, width, trim, mid - length / 2 - 0.04, sill + 0.08),
    box(0.04, 0.1, 0.34, lamp, mid + length / 2 + 0.01, sill + 0.34, width * 0.32),
    box(0.04, 0.1, 0.34, lamp, mid + length / 2 + 0.01, sill + 0.34, -width * 0.32),
    box(0.04, 0.1, 0.34, tail, mid - length / 2 - 0.01, sill + 0.34, width * 0.32),
    box(0.04, 0.1, 0.34, tail, mid - length / 2 - 0.01, sill + 0.34, -width * 0.32),
    box(0.3, 0.06, width * 0.9, trim, mid - length / 2 + 0.2, sill + 0.62),
  );

  const half = shape.trackWidth / 2;
  const at: Record<WheelModelName, [number, number]> = {
    frontLeft: [toFront, -half], frontRight: [toFront, half], rearLeft: [-toRear, -half], rearRight: [-toRear, half],
  };
  const wheels = {} as Record<WheelModelName, WheelModel>;
  for (const name of WHEEL_NAMES) {
    const wheel = makeWheel(r);
    wheel.pivot.position.set(at[name][0], r, at[name][1]);
    car.add(wheel.pivot);
    wheels[name] = wheel;
  }
  return { car, wheels };
};
