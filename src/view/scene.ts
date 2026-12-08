import {
  Color,
  ConeGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  type Object3D,
} from "three";
import type { Place } from "../parts/map/place";
import type { Snapshot } from "../parts/car/sim";
import { makeEffects } from "../parts/car/effectsView";
import { makeCar, WHEEL_NAMES, type CarShape } from "../parts/car/model";
import { makeSky, makeTrack, sunFrom } from "../parts/map/track";
import tuning from "../tuning.json";

/** The most a wheel is drawn turning in one frame, radians: under a quarter turn, so it never seems to roll backwards. */
export const MAX_TURN_PER_FRAME = 1.2;

// The Chase cam's numbers, guesses to tune by feel.
const CHASE = tuning.chase;

/**
 * How far the body leans on its springs, radians per m/s² of the car's acceleration: it rolls away from
 * a turn and squats under Throttle, dives under Brake, so the car is seen to carry its weight (decision 0012).
 * About 6° of roll and 3° of pitch at 1 g, twice a road car's, so it reads from the Chase cam (Gabriel's
 * recording, 2026-12-08: "I should have more weight transfer, at least more of a visual indicator"); at most `LEAN.most`.
 */
export const LEAN = { roll: 0.011, pitch: 0.0056, most: 0.12 };

/** The simulation's ISO frame (x forward, y left, z up) in three.js (y up): (x, y, z) becomes (x, z, -y). */
const toThree = (o: Object3D, x: number, y: number, yaw: number, z = 0) => {
  o.position.set(x, z, -y);
  o.rotation.y = yaw;
};

/** The shortest signed turn from heading a to heading b, in (-π, π]. */
const turn = (a: number, b: number) => {
  const d = (b - a) % (2 * Math.PI);
  return d > Math.PI ? d - 2 * Math.PI : d <= -Math.PI ? d + 2 * Math.PI : d;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * The heading the Chase cam settles behind: the nose, swung towards where the car is going while it goes
 * forwards, so in a Drift it looks down the road with the car sideways in frame. At most travelMaxDeg off
 * the nose, and none of it in reverse, at a crawl or sliding backwards in a spin.
 */
const chaseHeading = (snap: Snapshot) => {
  const { forward, left } = snap.velocity;
  const share = clamp((forward - CHASE.travelFromSpeed) / (CHASE.travelFullSpeed - CHASE.travelFromSpeed), 0, 1);
  const most = (CHASE.travelMaxDeg * Math.PI) / 180;
  return snap.drawn.yaw + share * clamp(Math.atan2(left, forward), -most, most);
};

const makeCone = () => {
  const cone = new Mesh(new ConeGeometry(0.25, 0.7, 12), new MeshStandardMaterial({ color: "#ff7a1a" }));
  cone.position.y = 0.35;
  const holder = new Group();
  holder.add(cone);
  return holder;
};

/**
 * The scene the game draws: the track, the sky, its Cones, the car, its tyre marks and smoke, and the Chase cam. No renderer, so tests can use it.
 * `shape` is the simulated car's measurements (the sim's `tuning.car`), so the car drawn is the car driven.
 */
export const createScene = (place: Place, aspect: number, shape: CarShape) => {
  const scene = new Scene();
  const track = makeTrack(place);
  scene.background = new Color(track.horizon);
  scene.fog = track.fog;
  const sunDir = sunFrom(place);
  const sky = makeSky(sunDir);
  scene.add(sky, track.group);

  const cones = place.cones.map((c) => {
    const cone = makeCone();
    toThree(cone, c.x, c.y, 0);
    scene.add(cone);
    return cone;
  });

  const { car, body, wheels } = makeCar(shape);
  // Turned to its heading first, then pitched and rolled to the ground it stands on.
  car.rotation.order = "YZX";
  scene.add(car);
  // Tyre marks and tyre smoke: left in the world where the tyres slid, so in the scene, not on the car.
  const effects = makeEffects(shape);
  scene.add(effects.marks, effects.smoke);
  const lock = (shape.steerLockDeg * Math.PI) / 180;

  // The sun lights the scene from where the sky draws it, so the road's sheen sits under it.
  const sun = new DirectionalLight("#fff3e0", 2.6);
  sun.position.copy(sunDir).multiplyScalar(100);
  scene.add(sun, new HemisphereLight("#cfe6ff", "#3d5f26", 0.9));

  const camera = new PerspectiveCamera(60, aspect, 0.1, 1500);
  let camYaw: number | null = null;

  /** Draws a snapshot; `dt` is the frame's seconds, and 0 puts the Chase cam straight behind it (see chaseHeading). */
  const update = (snap: Snapshot, dt: number) => {
    const { x, y, z, yaw } = snap.drawn;
    toThree(car, x, y, yaw, z);
    // It sits on its four wheels' ground: nose up where the fronts are higher, the top to the right where the left are.
    const w = snap.wheels;
    car.rotation.z = Math.atan2((w.frontLeft.z + w.frontRight.z - w.rearLeft.z - w.rearRight.z) / 2, shape.wheelbase);
    car.rotation.x = Math.atan2((w.frontLeft.z + w.rearLeft.z - w.frontRight.z - w.rearRight.z) / 2, shape.trackWidth);
    // The car's frame has z to its right, so a turn left (accel.left +) rolls the top that way, and Throttle lifts the nose.
    body.rotation.x = clamp(snap.accel.left * LEAN.roll, -LEAN.most, LEAN.most);
    body.rotation.z = clamp(snap.accel.forward * LEAN.pitch, -LEAN.most, LEAN.most);
    // The fronts show the Player's wheel times full lock (the snapshot has no front wheel angle yet).
    wheels.frontLeft.pivot.rotation.y = wheels.frontRight.pivot.rotation.y = snap.driven.steer * lock;
    for (const name of WHEEL_NAMES) {
      const spinner = wheels[name].spinner;
      // The spoke looks the same every half turn, so past a quarter turn a frame it would seem to
      // stand still or roll backwards: a wheel spinning faster is drawn at that most.
      const turned = Math.max(-MAX_TURN_PER_FRAME, Math.min(MAX_TURN_PER_FRAME, snap.wheels[name].spin * dt));
      spinner.rotation.z = (spinner.rotation.z - turned) % (2 * Math.PI);
    }
    const aim = chaseHeading(snap);
    camYaw = camYaw === null || dt === 0 ? aim : camYaw + turn(camYaw, aim) * (1 - Math.exp(-CHASE.follow * dt));
    // As high over the car's ground as it is over flat ground.
    camera.position.set(x - Math.cos(camYaw) * CHASE.distance, z + CHASE.height, -(y - Math.sin(camYaw) * CHASE.distance));
    camera.lookAt(x, z + CHASE.lookHeight, -y);
    sky.position.copy(camera.position);
    camera.updateMatrixWorld();
    effects.update(snap, dt, camera);
    scene.updateMatrixWorld();
  };

  const resize = (next: number) => {
    camera.aspect = next;
    camera.updateProjectionMatrix();
  };

  return { scene, camera, car, body, wheels, cones, effects, update, resize };
};
