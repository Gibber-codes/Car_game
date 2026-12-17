import { BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, type Material } from "three";
import { FIRST_LOOK, type BodyStyle, type CarLook } from "./look";
import { dressed, loadMetro, METRO } from "./metro";

/**
 * The low-poly cars. Source: made for this project, in code, from three.js boxes and cylinders; no
 * third-party asset, so nothing to credit. Every box of every car shares one geometry and a car's four
 * wheels share three; the materials are shared too, one paint for each colour and eight more between all
 * the cars: light enough for a phone. The car's frame: x forward, y up, z to its right (three.js's -z is its left).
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

const glass = new MeshStandardMaterial({ color: "#1f2430", roughness: 0.2, flatShading: true });
const trim = new MeshStandardMaterial({ color: "#26272b", roughness: 0.8, flatShading: true });
const rubber = new MeshStandardMaterial({ color: "#161616", roughness: 0.95, flatShading: true });
const rim = new MeshStandardMaterial({ color: "#c9ccd2", roughness: 0.35, metalness: 0.6, flatShading: true });
const lamp = new MeshStandardMaterial({ color: "#fff4d6", emissive: "#fff4d6", emissiveIntensity: 0.6 });
const tail = new MeshStandardMaterial({ color: "#9a1010", emissive: "#ff2020", emissiveIntensity: 0.4 });
// The muscle car's stripes: pale on most paints, dark on a pale one, so they always show.
const paleStripe = new MeshStandardMaterial({ color: "#f1ede2", roughness: 0.5, flatShading: true });
const darkStripe = new MeshStandardMaterial({ color: "#1b1c20", roughness: 0.5, flatShading: true });

// One paint for each colour, made the first time a car wears it and shared by every car of that colour after.
const paints = new Map<string, MeshStandardMaterial>();
const paintOf = (css: string) => {
  const colour = new Color(css);
  // Keyed by the colour itself, so "#D9452B" and "rgb(217, 69, 43)" are the one paint.
  const key = colour.getHexString();
  let paint = paints.get(key);
  if (!paint) {
    paint = new MeshStandardMaterial({ color: colour, roughness: 0.5, flatShading: true });
    paints.set(key, paint);
  }
  return paint;
};

/** The stripe that shows on `paint`: how bright the paint looks decides it (yellow and white are bright, red and blue are not). */
const stripeOn = (paint: MeshStandardMaterial) => {
  const { r, g, b } = paint.color;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? darkStripe : paleStripe;
};

// One unit cube, scaled into every box of the body.
const unitBox = new BoxGeometry(1, 1, 1);

const box = (w: number, h: number, d: number, m: Material, x: number, y: number, z = 0) => {
  const mesh = new Mesh(unitBox, m);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  return mesh;
};

/** A box said by where it runs: `from` to `to` along the car, `bottom` to `top` up it, `w` wide about `z`. */
const slab = (from: number, to: number, bottom: number, top: number, w: number, m: Material, z = 0) =>
  box(to - from, top - bottom, w, m, (from + to) / 2, (bottom + top) / 2, z);

/** How wide each tyre is, metres. */
const TYRE_WIDTH = 0.24;

const madeWheels = new Map<number, { tyre: CylinderGeometry; hub: CylinderGeometry }>();
/**
 * The wheels' parts for radius `r`, made once for each radius and shared by every wheel of it, as paints are
 * by colour: the Car page builds a car at each pick, and parts made anew each time were never let go.
 */
const wheelParts = (r: number) => {
  let parts = madeWheels.get(r);
  if (!parts) {
    // Eight sides reads as round at a phone's size and keeps the triangles few.
    parts = { tyre: new CylinderGeometry(r, r, TYRE_WIDTH, 8), hub: new CylinderGeometry(r * 0.6, r * 0.6, TYRE_WIDTH + 0.02, 8) };
    madeWheels.set(r, parts);
  }
  return parts;
};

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
 * Where the sim's car is, for a body to be built round: the axles `toFront` ahead of and `toRear` behind the
 * centre of mass, the bumpers 0.8 m past each (`front`, `back`), so the body is the box that hits the wall.
 */
interface Frame {
  r: number;
  toFront: number;
  toRear: number;
  mid: number;
  length: number;
  front: number;
  back: number;
  /** The body's full width: narrower than the track, so the wheels stand out from it and are seen to steer and spin. */
  width: number;
  /** How wide the body may be beside a wheel, low down, for a front wheel to reach full lock. */
  core: number;
  /** How far either side of an axle the wheel's arch runs. */
  arch: number;
}

const frameOf = (shape: CarShape): Frame => {
  const r = shape.wheelRadius;
  const toFront = shape.wheelbase * (1 - shape.frontWeight);
  const toRear = shape.wheelbase * shape.frontWeight;
  const mid = (toFront - toRear) / 2;
  const length = shape.wheelbase + 1.6;
  const half = shape.trackWidth / 2;
  return {
    r, toFront, toRear, mid, length,
    front: mid + length / 2,
    back: mid - length / 2,
    width: shape.trackWidth - 0.1,
    // Wheel arches: by the wheels the lower body is narrow enough for a front wheel at full lock
    // (its inner corner swings in by about half its width plus its radius times the sine of the lock),
    // and the deck above clears the tyre's top.
    core: 2 * (half - TYRE_WIDTH / 2 - r * Math.sin((shape.steerLockDeg * Math.PI) / 180)),
    arch: r + 0.12,
  };
};

/**
 * The body below the glass, the same plan for every car: a deck over the wheels, full width and length,
 * `deckBottom` to `deckTop`; below it down to the `sill` a narrow core all along, and full-width sills and
 * aprons wherever no wheel is.
 */
const lower = (f: Frame, paint: Material, sill: number, deckBottom: number, deckTop: number) => [
  slab(f.back, f.front, deckBottom, deckTop, f.width, paint),
  slab(f.back, f.front, sill, deckBottom, f.core, paint),
  slab(-f.toRear + f.arch, f.toFront - f.arch, sill, deckBottom, f.width, paint),
  slab(f.toFront + f.arch, f.front, sill, deckBottom, f.width, paint),
  slab(f.back, -f.toRear - f.arch, sill, deckBottom, f.width, paint),
];

/**
 * A bumper across one end, standing 0.12 m proud of the sim's box as trim may. `wrap` is how far it stands out
 * round each corner too, so its side is not drawn in the same place as the paint's (the first car's is, by 4 cm).
 */
const bumper = (f: Frame, end: number, sill: number, wrap = 0) =>
  box(0.16, 0.22, f.width + 2 * wrap, trim, end + Math.sign(end - f.mid) * 0.04, sill + 0.08);

/** A pair of lamps, one each side: `w` wide, `h` tall, `z` out from the middle, on the face of the car at `end`. */
const lamps = (end: number, m: Material, y: number, z: number, w: number, h: number, mid: number) => {
  const x = end + Math.sign(end - mid) * 0.01;
  return [box(0.04, h, w, m, x, y, z), box(0.04, h, w, m, x, y, -z)];
};

type Body = (f: Frame, paint: Material, stripe: Material) => Mesh[];

/** The first car: a low coupé, its cabin a little behind the middle, a boot with a wing over it. */
const coupe: Body = (f, paint) => {
  const { length, width, mid, front, back } = f;
  const sill = f.r * 1.15;
  return [
    ...lower(f, paint, sill, 2 * f.r + 0.05, sill + 0.45),
    box(length * 0.36, 0.12, width * 0.96, paint, mid + length * 0.3, sill + 0.5),
    box(length * 0.5, 0.5, width * 0.86, glass, mid - length * 0.08, sill + 0.7),
    box(length * 0.46, 0.06, width * 0.88, paint, mid - length * 0.08, sill + 0.97),
    bumper(f, front, sill),
    bumper(f, back, sill),
    ...lamps(front, lamp, sill + 0.34, width * 0.32, 0.34, 0.1, mid),
    ...lamps(back, tail, sill + 0.34, width * 0.32, 0.34, 0.1, mid),
    box(0.3, 0.06, width * 0.9, trim, back + 0.2, sill + 0.62),
  ];
};

/**
 * A hatchback: a short bonnet, then a tall cabin that runs right to a near-upright tail, glass all the way
 * with pillars over it, the tailgate under its rear window, and a small spoiler off the end of the roof.
 */
const hatch: Body = (f, paint) => {
  const { length: L, width: w, mid, front, back } = f;
  const sill = f.r * 1.15;
  // The waist a little higher than the coupé's, and the roof 0.6 m over it.
  const deck = sill + 0.5, roof = deck + 0.61;
  const tailEnd = back + 0.03 * L, screen = front - 0.26 * L;
  // The pillars and the tailgate stand just outside the glass, so they are seen on it.
  const out = w * 0.44;
  return [
    ...lower(f, paint, sill, 2 * f.r + 0.05, deck),
    // The bonnet, short, running in under the windscreen's foot.
    slab(front - 0.28 * L, front - 0.02 * L, deck - 0.01, deck + 0.08, w * 0.96, paint),
    slab(tailEnd, screen, deck, deck + 0.56, w * 0.86, glass),
    slab(back + 0.04 * L, front - 0.3 * L, deck + 0.55, roof, w * 0.88, paint),
    // The tailgate under the rear window, and a pillar up each corner beside it.
    slab(back + 0.02 * L, back + 0.06 * L, deck, deck + 0.24, w * 0.88, paint),
    slab(back + 0.02 * L, back + 0.1 * L, deck, deck + 0.56, 0.09, paint, out - 0.045),
    slab(back + 0.02 * L, back + 0.1 * L, deck, deck + 0.56, 0.09, paint, -(out - 0.045)),
    // A thin pillar behind each front door.
    slab(mid - 0.01 * L, mid + 0.03 * L, deck, deck + 0.56, 0.05, paint, out - 0.025),
    slab(mid - 0.01 * L, mid + 0.03 * L, deck, deck + 0.56, 0.05, paint, -(out - 0.025)),
    // The roof spoiler, out over the rear window as far as the bumper's line.
    slab(back, back + 0.07 * L, roof - 0.01, roof + 0.04, w * 0.8, trim),
    bumper(f, front, sill, 0.01),
    bumper(f, back, sill, 0.01),
    ...lamps(front, lamp, sill + 0.34, w * 0.32, 0.34, 0.1, mid),
    // Tall tail lamps up the corners.
    ...lamps(back, tail, sill + 0.4, w * 0.4, 0.12, 0.2, mid),
  ];
};

/**
 * A muscle car: a long bonnet with a scoop down its middle, a short low cabin set well back, a fastback
 * rear window down to a short boot with a lip on its end, a chin under the nose, and two stripes over
 * bonnet, roof and boot.
 */
const muscle: Body = (f, paint, stripe) => {
  const { length: L, width: w, mid, front, back } = f;
  const sill = f.r * 1.15;
  const deck = sill + 0.45, bonnet = deck + 0.07, roof = deck + 0.43;
  // Each stripe a tenth of the body wide, either side of the scoop, lying a centimetre thick on the paint.
  const stripes = (from: number, to: number, on: number) =>
    [1, -1].map((side) => slab(from, to, on, on + 0.012, w * 0.1, stripe, side * w * 0.15));
  return [
    ...lower(f, paint, sill, 2 * f.r + 0.05, deck),
    // The bonnet: nearly half the car.
    slab(front - 0.47 * L, front - 0.02 * L, deck - 0.01, bonnet, w * 0.96, paint),
    slab(front - 0.36 * L, front - 0.16 * L, bonnet - 0.01, bonnet + 0.08, w * 0.14, trim),
    // The cabin, low and short.
    slab(back + 0.24 * L, front - 0.44 * L, deck, deck + 0.38, w * 0.84, glass),
    slab(back + 0.26 * L, front - 0.47 * L, deck + 0.37, roof, w * 0.86, paint),
    // The fastback: the rear window stepping down to the boot.
    slab(back + 0.13 * L, back + 0.25 * L, deck, deck + 0.2, w * 0.8, glass),
    // The lip across the boot's end.
    slab(back, back + 0.03 * L, deck, deck + 0.09, w * 0.94, trim),
    // The chin, under the nose and the front bumper.
    slab(front - 0.12, front + 0.12, sill - 0.1, sill, w * 0.94, trim),
    bumper(f, front, sill, 0.01),
    bumper(f, back, sill, 0.01),
    ...lamps(front, lamp, sill + 0.34, w * 0.32, 0.34, 0.1, mid),
    // Tail lamps nearly the car's width.
    ...lamps(back, tail, sill + 0.36, w * 0.24, w * 0.4, 0.08, mid),
    ...stripes(front - 0.47 * L, front - 0.02 * L, bonnet),
    ...stripes(back + 0.26 * L, front - 0.47 * L, roof),
    ...stripes(back + 0.03 * L, back + 0.13 * L, deck),
  ];
};

/**
 * A pickup: riding 0.1 m higher on taller arches, a square upright cab over the front half behind a tall
 * bonnet, an open bed behind it (a floor, two sides and a tailgate) with a roll hoop at the cab's back, and
 * a heavy bumper with a bull bar on the nose.
 */
const pickup: Body = (f, paint) => {
  const { length: L, width: w, mid, front, back } = f;
  const sill = f.r * 1.15 + 0.1;
  // The bed's floor and the bonnet's foot.
  const deck = 2 * f.r + 0.26;
  const waist = deck + 0.32, roof = deck + 0.8, bedTop = deck + 0.3;
  const cabBack = back + 0.46 * L, cabFront = front - 0.26 * L;
  // The bed's sides, the hoop's legs and the body's flanks all end here.
  const flank = w * 0.49;
  return [
    ...lower(f, paint, sill, 2 * f.r + 0.14, deck),
    // The bonnet, tall and square to the nose, and the cab up to its waist.
    slab(cabFront - 0.05, front, deck - 0.01, deck + 0.26, 2 * flank, paint),
    slab(cabBack, cabFront, deck - 0.01, waist, 2 * flank, paint),
    // The cab's glass, upright all round, a pillar up each back corner, and its roof.
    slab(cabBack + 0.03, cabFront - 0.06, waist, deck + 0.74, w * 0.88, glass),
    slab(cabBack, cabBack + 0.12, waist, deck + 0.74, 0.1, paint, w * 0.45 - 0.05),
    slab(cabBack, cabBack + 0.12, waist, deck + 0.74, 0.1, paint, -(w * 0.45 - 0.05)),
    slab(cabBack, cabFront - 0.03, deck + 0.73, roof, w * 0.92, paint),
    // The bed: a dark liner on its floor, a side along each edge and the tailgate across the back.
    slab(back + 0.08, cabBack, deck, deck + 0.015, 2 * flank - 0.16, trim),
    slab(back, cabBack, deck - 0.01, bedTop, 0.08, paint, flank - 0.04),
    slab(back, cabBack, deck - 0.01, bedTop, 0.08, paint, -(flank - 0.04)),
    slab(back, back + 0.08, deck - 0.01, bedTop, 2 * flank, paint),
    // The roll hoop, standing on the bed's sides just behind the cab, as high as the roof.
    slab(cabBack - 0.2, cabBack - 0.12, bedTop, deck + 0.78, 0.08, trim, flank - 0.04),
    slab(cabBack - 0.2, cabBack - 0.12, bedTop, deck + 0.78, 0.08, trim, -(flank - 0.04)),
    slab(cabBack - 0.2, cabBack - 0.12, deck + 0.7, deck + 0.78, 2 * flank, trim),
    // The heavy front bumper, and the bull bar standing on it: two uprights and a rail before the grille.
    slab(front - 0.1, front + 0.12, sill - 0.02, sill + 0.26, w + 0.02, trim),
    slab(front + 0.03, front + 0.11, sill + 0.2, deck + 0.24, 0.07, trim, w * 0.2),
    slab(front + 0.03, front + 0.11, sill + 0.2, deck + 0.24, 0.07, trim, -w * 0.2),
    slab(front + 0.03, front + 0.11, deck + 0.17, deck + 0.24, w * 0.4 + 0.07, trim),
    bumper(f, back, sill, 0.01),
    ...lamps(front, lamp, deck + 0.12, w * 0.34, 0.26, 0.12, mid),
    // Tail lamps up the bed's back corners.
    ...lamps(back, tail, deck + 0.16, w * 0.43, 0.1, 0.22, mid),
  ];
};

// The Metro's body is a model, loaded on a page (`metro.ts`): until it is in, and in the tests, it is the hatchback.
const BODIES: Record<BodyStyle, Body> = { coupe, hatch, muscle, pickup, metro: hatch };

/**
 * The Metro put on a car built as a hatchback, once its model is in, in its true proportions: body and wheels are one
 * size, the one that stands its axles on the sim's. So its wheels are drawn a little smaller and nearer its middle
 * than the sim has them (a look only), each in its own spinner, mirrored on the right. Its sides then come out
 * within 2 cm of the sim's box (`test/cars.test.ts`).
 */
const dressAsMetro = (f: Frame, paint: Material, body: Group, wheels: Record<WheelModelName, WheelModel>) =>
  loadMetro()?.then(
    (metro) => {
      const size = (f.toFront + f.toRear) / METRO.wheelbase;
      const shell = dressed(metro.body, paint, glass);
      shell.scale.setScalar(size);
      shell.position.x = f.mid;
      body.clear();
      body.add(shell);
      for (const name of WHEEL_NAMES) {
        const wheel = dressed(metro.wheel, paint, glass);
        wheel.scale.set(size, size, name.endsWith("Right") ? -size : size);
        wheels[name].pivot.position.y = METRO.wheelRadius * size;
        wheels[name].pivot.position.z = (name.endsWith("Right") ? 1 : -1) * METRO.halfTrack * size;
        wheels[name].spinner.clear();
        wheels[name].spinner.scale.set(1, 1, 1);
        wheels[name].spinner.position.set(0, 0, 0);
        wheels[name].spinner.add(wheel);
      }
    },
    (error) => console.warn("The Metro's look was not read:", error),
  );

/** How much wider than the fronts a body's rear tyres are drawn: the muscle car's are fat. 1 if not said. */
const REAR_TYRES: Partial<Record<BodyStyle, number>> = { muscle: 1.3 };

/**
 * A car's model with its origin at the centre of mass on the ground, where the simulation's position is.
 * `shape` is the simulated car's measurements and `look` which body is built round them and its paint: every
 * body is the sim's own box (the bumpers 0.8 m past each axle, inside the track), so what is drawn is what
 * hits the wall. With no look it is the first car.
 * `body` holds everything but the wheels, so it can lean on its springs while the wheels stay on the road.
 */
export const makeCar = (shape: CarShape, look: CarLook = FIRST_LOOK) => {
  const car = new Group();
  const body = new Group();
  car.add(body);
  const f = frameOf(shape);
  const paint = paintOf(look.paint);
  body.add(...BODIES[look.body](f, paint, stripeOn(paint)));

  const r = f.r, half = shape.trackWidth / 2;
  const at: Record<WheelModelName, [number, number]> = {
    frontLeft: [f.toFront, -half], frontRight: [f.toFront, half], rearLeft: [-f.toRear, -half], rearRight: [-f.toRear, half],
  };
  const parts = wheelParts(r);
  const fat = REAR_TYRES[look.body] ?? 1;
  const wheels = {} as Record<WheelModelName, WheelModel>;
  for (const name of WHEEL_NAMES) {
    const wheel = makeWheel(r, parts);
    wheel.pivot.position.set(at[name][0], r, at[name][1]);
    if (fat !== 1 && name.startsWith("rear")) {
      // Stretched along the axle, which its roll turns about, and moved in so the extra is all on the
      // inside: the pivot stays where the sim has the wheel and the tyre stands no further out than a front.
      wheel.spinner.scale.z = fat;
      wheel.spinner.position.z = (-Math.sign(at[name][1]) * (TYRE_WIDTH + 0.04) * (fat - 1)) / 2;
    }
    car.add(wheel.pivot);
    wheels[name] = wheel;
  }
  if (look.body === "metro") void dressAsMetro(f, paint, body, wheels);
  return { car, body, wheels };
};
