import {
  AmbientLight,
  Color,
  ConeGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  type Object3D,
} from "three";
import type { Place } from "../place";
import type { Snapshot } from "../sim";
import { makeCar, WHEEL_NAMES, type CarShape } from "./car";

/** The most a wheel is drawn turning in one frame, radians: under a quarter turn, so it never seems to roll backwards. */
export const MAX_TURN_PER_FRAME = 1.2;

// The Chase cam's first numbers, guesses to tune by feel.
const CHASE = { distance: 6.5, height: 2.6, lookHeight: 1, follow: 4 };

/** The simulation's ISO frame (x forward, y left, z up) in three.js (y up): (x, y) becomes (x, 0, -y). */
const toThree = (o: Object3D, x: number, y: number, yaw: number) => {
  o.position.set(x, 0, -y);
  o.rotation.y = yaw;
};

/** The shortest signed turn from heading a to heading b, in (-π, π]. */
const turn = (a: number, b: number) => {
  const d = (b - a) % (2 * Math.PI);
  return d > Math.PI ? d - 2 * Math.PI : d <= -Math.PI ? d + 2 * Math.PI : d;
};

const makeCone = () => {
  const cone = new Mesh(new ConeGeometry(0.25, 0.7, 12), new MeshStandardMaterial({ color: "#ff7a1a" }));
  cone.position.y = 0.35;
  const holder = new Group();
  holder.add(cone);
  return holder;
};

/**
 * The scene the game draws: the Drift pad, its Cones, the car and the Chase cam. No renderer, so tests can use it.
 * `shape` is the simulated car's measurements (the sim's `tuning.car`), so the car drawn is the car driven.
 */
export const createScene = (place: Place, aspect: number, shape: CarShape) => {
  const scene = new Scene();
  scene.background = new Color("#9fc7e8");

  const grass = new Mesh(new PlaneGeometry(2000, 2000), new MeshStandardMaterial({ color: "#5d8f3a", roughness: 1 }));
  grass.rotation.x = -Math.PI / 2;
  const tarmac = new Mesh(
    new PlaneGeometry(place.tarmac.halfLength * 2, place.tarmac.halfWidth * 2),
    new MeshStandardMaterial({ color: "#3b3d42", roughness: 0.9 }),
  );
  tarmac.rotation.x = -Math.PI / 2;
  tarmac.position.y = 0.01;
  scene.add(grass, tarmac);

  const cones = place.cones.map((c) => {
    const cone = makeCone();
    toThree(cone, c.x, c.y, 0);
    scene.add(cone);
    return cone;
  });

  const { car, wheels } = makeCar(shape);
  scene.add(car);
  const lock = (shape.steerLockDeg * Math.PI) / 180;

  const sun = new DirectionalLight("#ffffff", 2.2);
  sun.position.set(30, 60, 20);
  scene.add(sun, new HemisphereLight("#cfe6ff", "#4a6b2a", 0.8), new AmbientLight("#ffffff", 0.2));

  const camera = new PerspectiveCamera(60, aspect, 0.1, 1500);
  let camYaw: number | null = null;

  /** Draws a snapshot; `dt` is the frame's seconds, and 0 puts the Chase cam straight behind the car. */
  const update = (snap: Snapshot, dt: number) => {
    const { x, y, yaw } = snap.drawn;
    toThree(car, x, y, yaw);
    // The fronts show the Player's wheel times full lock (the snapshot has no front wheel angle yet).
    wheels.frontLeft.pivot.rotation.y = wheels.frontRight.pivot.rotation.y = snap.driven.steer * lock;
    for (const name of WHEEL_NAMES) {
      const spinner = wheels[name].spinner;
      // The spoke looks the same every half turn, so past a quarter turn a frame it would seem to
      // stand still or roll backwards: a wheel spinning faster is drawn at that most.
      const turned = Math.max(-MAX_TURN_PER_FRAME, Math.min(MAX_TURN_PER_FRAME, snap.wheels[name].spin * dt));
      spinner.rotation.z = (spinner.rotation.z - turned) % (2 * Math.PI);
    }
    camYaw = camYaw === null || dt === 0 ? yaw : camYaw + turn(camYaw, yaw) * (1 - Math.exp(-CHASE.follow * dt));
    camera.position.set(x - Math.cos(camYaw) * CHASE.distance, CHASE.height, -(y - Math.sin(camYaw) * CHASE.distance));
    camera.lookAt(x, CHASE.lookHeight, -y);
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
  };

  const resize = (next: number) => {
    camera.aspect = next;
    camera.updateProjectionMatrix();
  };

  return { scene, camera, car, wheels, cones, update, resize };
};
