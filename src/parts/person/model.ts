import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Material } from "three";

/**
 * The Player on foot, as a low-poly figure. Source: made for this project, in code, from three.js boxes, as
 * the car is; no third-party asset, so nothing to credit. Every box shares one geometry and there are six
 * shared materials: light enough for a phone. Its frame is the car's model's: x forward, y up, z to its right
 * (three.js's -z is its left), its origin on the ground between its feet.
 */

const jacket = new MeshStandardMaterial({ color: "#2456a6", roughness: 0.7, flatShading: true });
const trousers = new MeshStandardMaterial({ color: "#2b2d33", roughness: 0.85, flatShading: true });
const leather = new MeshStandardMaterial({ color: "#161616", roughness: 0.9, flatShading: true });
const skin = new MeshStandardMaterial({ color: "#d9a781", roughness: 0.8, flatShading: true });
const shell = new MeshStandardMaterial({ color: "#f1efe8", roughness: 0.35, flatShading: true });
const glass = new MeshStandardMaterial({ color: "#1f2430", roughness: 0.2, flatShading: true });

// One unit cube, scaled into every box of the figure.
const unitBox = new BoxGeometry(1, 1, 1);

const box = (name: string, w: number, h: number, d: number, m: Material, x: number, y: number, z = 0) => {
  const mesh = new Mesh(unitBox, m);
  mesh.name = name;
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  return mesh;
};

/** How high the hips are, metres: where each leg swings from, and what the rest stands on. */
const HIP = 0.86;
/** How high the shoulders are above the hips, metres: where each arm swings from. */
const SHOULDER = 0.52;
/** How far each leg is from the middle, and each arm, metres. */
const LEG_OUT = 0.1, ARM_OUT = 0.27;
/** A boot: how long it is, how tall, and how far forward of the leg its middle sits, metres. */
const BOOT = { length: 0.27, high: 0.1, forward: 0.05 };

/** The furthest a leg swings from straight down, radians, at a full jog. A first guess, as the rest are. */
const MOST_SWING = 0.65;
/** The pace, m/s, at which the legs swing their furthest: the walking's jog. Slower, they swing less. */
const FULL_SWING_AT = 5;
/** How far an arm swings for the leg's swing. */
const ARM_SWING = 0.8;
/** How far the body leans into a full jog from the hips, radians; backwards, it leans back. */
const LEAN = 0.12;

/** How far below the hip a leg's boot reaches, swung `a` radians forward: its toe or its heel, whichever is lower. */
const reach = (a: number) => {
  const heel = BOOT.forward - BOOT.length / 2, toe = BOOT.forward + BOOT.length / 2;
  return HIP * Math.cos(a) - Math.min(heel * Math.sin(a), toe * Math.sin(a));
};

/**
 * The figure, about 1.75 m tall, facing +x, and `pose`, which sets its legs and arms for how far through a
 * stride it is (radians) and how fast it is going (m/s, backwards negative): swung from the hips and the
 * shoulders, further the faster it goes, each arm against its own leg, and straight at rest. Its lower boot
 * stays on the ground, so it dips as its legs part. The boots, hands, helmet and visor are named.
 */
export const makePerson = (): { person: Group; pose: (stride: number, speed: number) => void } => {
  const person = new Group();
  // All of it, lowered as the legs part so a boot is always on the ground.
  const figure = new Group();
  person.add(figure);

  const leg = (side: "left" | "right") => {
    const pivot = new Group();
    pivot.position.set(0, HIP, side === "left" ? -LEG_OUT : LEG_OUT);
    pivot.add(
      box(`${side} leg`, 0.15, HIP - BOOT.high, 0.15, trousers, 0, -(HIP - BOOT.high) / 2),
      box(`${side} boot`, BOOT.length, BOOT.high, 0.16, leather, BOOT.forward, -HIP + BOOT.high / 2),
    );
    figure.add(pivot);
    return pivot;
  };
  const leftLeg = leg("left"), rightLeg = leg("right");

  // Everything above the hips, leant from them.
  const top = new Group();
  top.position.y = HIP;
  figure.add(top);
  top.add(
    box("jacket", 0.24, 0.58, 0.42, jacket, 0, 0.27),
    box("head", 0.18, 0.12, 0.18, skin, 0, 0.6),
    // A crash helmet, as a drift driver climbing out would have on: its top is the figure's, 1.75 m up.
    box("helmet", 0.28, 0.27, 0.28, shell, 0, 0.755),
    box("visor", 0.04, 0.09, 0.24, glass, 0.14, 0.77),
  );
  const arm = (side: "left" | "right") => {
    const pivot = new Group();
    pivot.position.set(0, SHOULDER, side === "left" ? -ARM_OUT : ARM_OUT);
    pivot.add(box(`${side} arm`, 0.11, 0.56, 0.11, jacket, 0, -0.26), box(`${side} hand`, 0.1, 0.1, 0.1, skin, 0, -0.59));
    top.add(pivot);
    return pivot;
  };
  const leftArm = arm("left"), rightArm = arm("right");

  const pose = (stride: number, speed: number) => {
    const go = Math.min(1, Math.abs(speed) / FULL_SWING_AT);
    // About z, the axis across the figure: more than 0 swings a leg's boot forward.
    const swing = Math.sin(stride) * MOST_SWING * go;
    leftLeg.rotation.z = swing;
    rightLeg.rotation.z = -swing;
    leftArm.rotation.z = -swing * ARM_SWING;
    rightArm.rotation.z = swing * ARM_SWING;
    top.rotation.z = -Math.sign(speed) * LEAN * go;
    figure.position.y = Math.max(reach(swing), reach(-swing)) - HIP;
  };
  pose(0, 0);
  return { person, pose };
};
