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
  Vector3,
  type Object3D,
} from "three";
import type { Place } from "../parts/map/place";
import { footprint, type Snapshot } from "../parts/car/sim";
import type { ChaseView } from "../parts/hud/chaseView";
import { makeEffects } from "../parts/car/effectsView";
import type { CarLook } from "../parts/car/look";
import { makeCar, WHEEL_NAMES, type CarShape } from "../parts/car/model";
import { makePerson } from "../parts/person/model";
import type { Person } from "../parts/person/walk";
import { cutAway } from "../parts/map/shopView";
import { makeSky, makeTrack, sunFrom } from "../parts/map/track";
import tuning from "../tuning.json";

/** The most a wheel is drawn turning in one frame, radians: under a quarter turn, so it never seems to roll backwards. */
export const MAX_TURN_PER_FRAME = 1.2;

// The Chase cam's numbers, guesses to tune by feel.
const CHASE = tuning.chase;
/** The views that follow behind the car: how far back and how high, and the height they look at, metres. */
const FOLLOWING: Record<Exclude<ChaseView, "bumper">, { distance: number; height: number; lookHeight: number }> = {
  behind: CHASE,
  high: { distance: 11, height: 8, lookHeight: 0.5 },
};
/** The bumper view: fixed to the car this far inside its nose, so a wall it is pressed on stays in front, and this high, metres. */
const BUMPER = { inside: 0.2, height: 0.6 };

/**
 * On foot the camera is the Player's eyes (first person, Gabriel, 2026-12-11): this many metres over the
 * ground they stand on, looking the way they face and as far up as they look (the walk's `pitch`).
 */
export const EYE = 1.65;

/**
 * How far the body leans on its springs, radians per m/s² of the car's acceleration: it rolls away from
 * a turn and squats under Throttle, dives under Brake, so the car is seen to carry its weight (decision 0012).
 * About 6° of roll and 3° of pitch at 1 g, twice a road car's, so it reads from the Chase cam (Gabriel's
 * recording, 2026-12-08: "I should have more weight transfer, at least more of a visual indicator"); at most `LEAN.most`.
 * The roll grows faster than the turn (to the power `rollCurve`), so a slight bend leans it under a degree and a
 * Drift fully: doubled straight through, a gentle bend leaned it 2° ("way too exaggerated", Gabriel, 2026-12-08).
 * These are the first car's: each car leans its own look's `lean` times as far, its most too (a soft, tall
 * Pickup 1.6 times).
 */
export const LEAN = { roll: 0.011, rollCurve: 1.7, pitch: 0.0056, most: 0.12 };
const G = 9.81;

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

/** A car as the scene builds it: its measurements, in its Tuning, and its look. One of the game's cars (a `CarSpec`) is one. */
export interface SceneCar {
  look?: CarLook;
  tuning: { car: CarShape };
}

/**
 * What the scene draws in a frame: each car's snapshot, in the order the scene was given the cars; which
 * the Player is in (null on foot) and which they were in last; and the Player on foot (null in a car). The
 * world's `readWorld` gives exactly this.
 */
export interface Seen {
  cars: readonly { snapshot: Snapshot }[];
  driving: number | null;
  last: number;
  person: Person | null;
}

const isList = (cars: CarShape | readonly SceneCar[]): cars is readonly SceneCar[] => Array.isArray(cars);

/**
 * The scene the game draws: the track, the sky, its Cones, every car, the Player on foot, the tyre marks and smoke, and the Chase cam. No renderer, so tests can use it.
 * `cars` is the game's cars, each built round its own measurements (its sim's `tuning.car`) with its own look, so
 * each car drawn is the car driven; or one car's measurements alone, for a scene with the first car's look
 * and no other. `show` draws the world; `update` draws one snapshot, of the first car with the Player in it.
 */
export const createScene = (place: Place, aspect: number, cars: CarShape | readonly SceneCar[]) => {
  const specs: readonly SceneCar[] = isList(cars) ? cars : [{ tuning: { car: cars } }];
  if (!specs.length) throw new Error("The scene has no car to draw");
  const shape = specs[0]!.tuning.car;
  const scene = new Scene();
  const track = makeTrack(place);
  scene.background = new Color(track.horizon);
  scene.fog = track.fog;
  const sunDir = sunFrom(place);
  const sky = makeSky(sunDir);
  scene.add(sky, track.group);
  const garage = track.group.getObjectByName("garage");
  const lookedAt = new Vector3();

  const cones = place.cones.map((c) => {
    const cone = makeCone();
    toThree(cone, c.x, c.y, 0);
    scene.add(cone);
    return cone;
  });

  const models = specs.map((spec) => {
    const model = makeCar(spec.tuning.car, spec.look);
    // Turned to its heading first, then pitched and rolled to the ground it stands on.
    model.car.rotation.order = "YZX";
    scene.add(model.car);
    return { ...model, shape: spec.tuning.car, lean: spec.look?.lean ?? 1 };
  });
  const { car, body, wheels } = models[0]!;
  // The Player on foot: not drawn while they are in a car.
  const figure = makePerson();
  figure.person.visible = false;
  scene.add(figure.person);
  // Tyre marks and tyre smoke: left in the world where the tyres slid, so in the scene, not on a car.
  const effects = makeEffects(shape);
  scene.add(effects.marks, effects.smoke);

  // The sun lights the scene from where the sky draws it, so the road's sheen sits under it.
  const sun = new DirectionalLight("#fff3e0", 2.6);
  sun.position.copy(sunDir).multiplyScalar(100);
  scene.add(sun, new HemisphereLight("#cfe6ff", "#3d5f26", 0.9));

  const camera = new PerspectiveCamera(60, aspect, 0.1, 1500);
  let chaseView: ChaseView = "behind";
  let camYaw: number | null = null;
  /** Which car the Player was in on the last frame drawn (null on foot); not yet known before the first. */
  let wasIn: number | null | undefined;

  /** Draws one car where its snapshot says: on its wheels' ground, leaning on its springs, its fronts turned and all four rolling. A car standing in its bay has nothing to lean from or roll with, so it stands. */
  const drawCar = ({ car, body, wheels, shape, lean }: (typeof models)[number], snap: Snapshot, dt: number) => {
    const { x, y, z, yaw } = snap.drawn;
    toThree(car, x, y, yaw, z);
    // It sits on its four wheels' ground: nose up where the fronts are higher, the top to the right where the left are.
    const w = snap.wheels;
    car.rotation.z = Math.atan2((w.frontLeft.z + w.frontRight.z - w.rearLeft.z - w.rearRight.z) / 2, shape.wheelbase);
    car.rotation.x = Math.atan2((w.frontLeft.z + w.rearLeft.z - w.frontRight.z - w.rearRight.z) / 2, shape.trackWidth);
    // The car's frame has z to its right, so a turn left (accel.left +) rolls the top that way, and Throttle lifts the nose.
    const sideways = snap.accel.left, most = LEAN.most * lean;
    body.rotation.x = clamp(Math.sign(sideways) * G * LEAN.roll * lean * (Math.abs(sideways) / G) ** LEAN.rollCurve, -most, most);
    body.rotation.z = clamp(snap.accel.forward * LEAN.pitch * lean, -most, most);
    // The fronts show the sim's own angle, which at speed points only a little past the front axle's travel,
    // not the Player's wheel times full lock: in a Drift those were far apart (Gabriel, 2026-12-08).
    wheels.frontLeft.pivot.rotation.y = wheels.frontRight.pivot.rotation.y = snap.steerAngle;
    for (const name of WHEEL_NAMES) {
      const spinner = wheels[name].spinner;
      // The spoke looks the same every half turn, so past a quarter turn a frame it would seem to
      // stand still or roll backwards: a wheel spinning faster is drawn at that most.
      const turned = Math.max(-MAX_TURN_PER_FRAME, Math.min(MAX_TURN_PER_FRAME, snap.wheels[name].spin * dt));
      spinner.rotation.z = (spinner.rotation.z - turned) % (2 * Math.PI);
    }
  };

  /** The car the Player drives as last drawn, for a view picked between frames; null on foot. */
  let driven: { model: (typeof models)[number]; snap: Snapshot } | null = null;

  /** Puts the camera where the view picked has it for the car driven, the following views at camYaw's heading. */
  const placeCamera = () => {
    // The bumper view is inside the nose, so it alone does not draw its own car.
    for (const model of models) model.car.visible = !(chaseView === "bumper" && model === driven?.model);
    if (driven && camYaw !== null) follow(driven.model, driven.snap.drawn, camYaw);
    sky.position.copy(camera.position);
    camera.updateMatrixWorld();
  };

  /** The Chase cam on one car, drawn at `at`: on its nose, or following behind it along `heading`. */
  const follow = ({ car, shape }: (typeof models)[number], at: Snapshot["drawn"], heading: number) => {
    if (chaseView === "bumper") {
      const nose = footprint(shape).front - BUMPER.inside;
      camera.position.copy(car.localToWorld(lookedAt.set(nose, BUMPER.height, 0)));
      camera.lookAt(car.localToWorld(lookedAt.set(nose + 10, BUMPER.height, 0)));
      cutAway(garage, camera.position, camera.position);
    } else {
      const { distance, height, lookHeight } = FOLLOWING[chaseView];
      // As high over the ground they are on as it is over flat ground.
      camera.position.set(at.x - Math.cos(heading) * distance, at.z + height, -(at.y - Math.sin(heading) * distance));
      camera.lookAt(lookedAt.set(at.x, at.z + lookHeight, -at.y));
      // The shop's walls and roof between the car and the camera are not drawn while they are (shopView.ts).
      cutAway(garage, lookedAt, camera.position);
    }
  };

  /** Changes the Chase cam's view, at once: between frames too, so one picked while paused is seen. */
  const setView = (next: ChaseView) => {
    chaseView = next;
    placeCamera();
  };

  /**
   * Draws the world: every car where its snapshot says, and the camera: the Chase cam, in the view
   * picked, on the car the Player drives, or on foot their own eyes. Their figure is never drawn: on foot it would fill the view.
   * `dt` is the frame's seconds, and 0 puts the Chase cam straight behind (see chaseHeading); so does
   * getting into a car, rather than swing it across.
   */
  const show = (seen: Seen, dt: number) => {
    models.forEach((model, i) => {
      const snap = seen.cars[i]?.snapshot;
      if (snap) drawCar(model, snap, dt);
    });
    const me = seen.person;
    figure.person.visible = false;
    // The car the Player drives, or on foot the one they left: the gauges', the marks' and the smoke's.
    const mine = Math.min(seen.driving ?? seen.last, models.length - 1);
    const snap = seen.cars[mine]!.snapshot;
    const hopped = seen.driving !== wasIn;
    wasIn = seen.driving;
    driven = me ? null : { model: models[mine]!, snap };
    if (me) {
      // Their eyes: straight along the way they face, tilted as they look, turned with them this frame.
      const pitch = me.pitch ?? 0;
      camera.position.set(me.x, me.z + EYE, -me.y);
      camera.lookAt(me.x + Math.cos(pitch) * Math.cos(me.yaw), me.z + EYE + Math.sin(pitch), -(me.y + Math.cos(pitch) * Math.sin(me.yaw)));
      camYaw = null;
      cutAway(garage, camera.position, camera.position);
    } else {
      const aim = chaseHeading(snap);
      camYaw = camYaw === null || dt === 0 || hopped ? aim : camYaw + turn(camYaw, aim) * (1 - Math.exp(-CHASE.follow * dt));
    }
    placeCamera();
    effects.update(snap, dt, camera, models[mine]!.shape);
    scene.updateMatrixWorld();
  };

  /** Draws one snapshot, of the first car with the Player in it, as the game with one car did; `dt` as for `show`. */
  const update = (snap: Snapshot, dt: number) => show({ cars: [{ snapshot: snap }], driving: 0, last: 0, person: null }, dt);

  const resize = (next: number) => {
    camera.aspect = next;
    camera.updateProjectionMatrix();
  };

  return { scene, camera, car, body, wheels, cars: models, person: figure.person, cones, effects, show, update, setView, resize };
};
