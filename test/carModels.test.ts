import { Box3, Color, Mesh, MeshStandardMaterial, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { FIRST_LOOK, type BodyStyle, type CarLook } from "../src/parts/car/look";
import { theCars } from "../src/parts/car/cars";
import { makeCar, type CarShape } from "../src/parts/car/model";
import { wheelPlaces } from "../src/parts/car/sim/car";
import tuning from "../src/tuning.json";

/** The first car's measurements: the Road car's. */
const first: CarShape = tuning.car;

const meshesOf = (o: Object3D) => {
  const found: Mesh[] = [];
  o.traverse((c) => c instanceof Mesh && found.push(c));
  return found;
};

/** The colour a mesh is drawn in, as "#rrggbb". */
const colourOf = (m: Mesh) => `#${(m.material as MeshStandardMaterial).color.getHexString()}`;
const hex = (css: string) => `#${new Color(css).getHexString()}`;

/** The box round everything in `o`, in the car's own frame (x forward, y up, z to its right). */
const boundsOf = (o: Object3D) => {
  o.updateWorldMatrix(true, true);
  return new Box3().setFromObject(o);
};

describe("a car's look", () => {
  it("with no look said it is today's car: the red coupé, box for box", () => {
    const plain = makeCar(first);
    // Fifteen boxes of body, and a tyre, a hub and a spoke on each of four wheels.
    expect(meshesOf(plain.body)).toHaveLength(15);
    expect(meshesOf(plain.car)).toHaveLength(27);
    // Worked by hand for a 2.5 m wheelbase with 52% of the weight on the fronts, a 1.5 m track and 0.33 m wheels:
    // the axles 1.2 m ahead and 1.3 m behind, each bumper 0.8 m past its axle and 0.12 m of trim past that;
    // the bumpers' underside 0.03 m under the sill (1.15 wheel radii up) and the roof 1 m over it; 0.05 m in from the track each side.
    const body = boundsOf(plain.body);
    expect(body.min.x).toBeCloseTo(-2.22, 6);
    expect(body.max.x).toBeCloseTo(2.12, 6);
    expect(body.min.y).toBeCloseTo(0.3495, 6);
    expect(body.max.y).toBeCloseTo(1.3795, 6);
    expect(body.min.z).toBeCloseTo(-0.7, 6);
    expect(body.max.z).toBeCloseTo(0.7, 6);
    // The tyres stand on the ground, their spokes 0.14 m outside the track.
    const whole = boundsOf(plain.car);
    expect(whole.min.y).toBeCloseTo(0, 6);
    expect(whole.max.z).toBeCloseTo(0.89, 6);
    expect(meshesOf(plain.body).filter((m) => colourOf(m) === "#d9452b").length).toBeGreaterThan(5);

    const said = makeCar(first, FIRST_LOOK);
    expect(meshesOf(said.car)).toHaveLength(27);
    expect(boundsOf(said.car).equals(whole)).toBe(true);
    expect(boundsOf(said.body).equals(body)).toBe(true);
  });

  it("is painted the look's colour, and nothing is left the first car's red", () => {
    const blue = makeCar(first, { body: "coupe", paint: "#2b6cd9" });
    const colours = meshesOf(blue.body).map(colourOf);
    // Box for box: what is red on the first car is blue on this one, and everything else is as it was.
    const red = meshesOf(makeCar(first).body).map(colourOf);
    expect(colours).toEqual(red.map((c) => (c === "#d9452b" ? "#2b6cd9" : c)));
    expect(colours).toContain("#2b6cd9");
    expect(colours).not.toContain("#d9452b");
    // The tyres, glass and lamps are no part of the paint.
    expect(meshesOf(blue.wheels.frontLeft.pivot).map(colourOf)).not.toContain("#2b6cd9");
  });

  it("two cars of one colour share one paint, however the colour is written; another colour is its own", () => {
    const paintOf = (look: CarLook) => {
      const painted = meshesOf(makeCar(first, look).body).filter((m) => colourOf(m) === hex(look.paint));
      const materials = new Set(painted.map((m) => m.material));
      expect(materials.size, "one paint on a car").toBe(1);
      return [...materials][0];
    };
    const teal = paintOf({ body: "coupe", paint: "#1f8a70" });
    expect(paintOf({ body: "coupe", paint: "#1f8a70" })).toBe(teal);
    expect(paintOf({ body: "hatch", paint: "#1F8A70" })).toBe(teal);
    expect(paintOf({ body: "coupe", paint: "rgb(31, 138, 112)" })).toBe(teal);
    expect(paintOf({ body: "coupe", paint: "#e8b923" })).not.toBe(teal);
    // Painting a second car leaves the first as it was.
    expect((teal as MeshStandardMaterial).color.getHexString()).toBe("1f8a70");
  });

  it("every box of every body is the one unit cube, so a second car costs no new shapes", () => {
    const styles: BodyStyle[] = ["coupe", "hatch", "muscle", "pickup"];
    const shapes = new Set(styles.flatMap((body) => meshesOf(makeCar(first, { body, paint: "#888888" }).body).map((m) => m.geometry)));
    expect(shapes.size).toBe(1);
  });
});

/** One box of a body: its corners in the car's frame and the colour it is drawn in. */
interface Part {
  min: { x: number; y: number; z: number };
  max: { x: number; y: number; z: number };
  colour: string;
}

const partsOf = (o: Object3D): Part[] => {
  o.updateWorldMatrix(true, true);
  return meshesOf(o).map((m) => {
    const b = new Box3().setFromObject(m);
    return { min: b.min, max: b.max, colour: colourOf(m) };
  });
};

/** The sim's own box for a car: the bumpers 0.8 m past each axle, the sides at the track (`cornerOffsets` in sim/car.ts). */
const simBox = (shape: CarShape) => {
  const front = shape.wheelbase * (1 - shape.frontWeight) + 0.8;
  const back = -(shape.wheelbase * shape.frontWeight + 0.8);
  return { front, back, half: shape.trackWidth / 2, length: front - back, mid: (front + back) / 2 };
};

/** A shape for each body: the Road car's, a small hatchback's, a big pickup's, and the Muscle car's own from the game, the shortest with the most lock. */
const OWN: Record<BodyStyle, CarShape> = {
  coupe: first,
  hatch: { wheelbase: 2.45, frontWeight: 0.6, trackWidth: 1.45, wheelRadius: 0.31, steerLockDeg: 40 },
  muscle: theCars.find((c) => c.id === "muscle")!.tuning.car,
  pickup: { wheelbase: 3.2, frontWeight: 0.56, trackWidth: 1.65, wheelRadius: 0.38, steerLockDeg: 38 },
  // Outside a page the Metro is the hatchback built in code (its model loads on a page only): the Muscle car's own shape, as the game has it.
  metro: theCars.find((c) => c.id === "muscle")!.tuning.car,
};
const STYLES = Object.keys(OWN) as BodyStyle[];
const PAINT = "#2b6cd9";
const GLASS = "#1f2430";

/** Trim such as a bumper may stand this far past the sim's box, metres: today's bumpers stand 0.12 proud. */
const TRIM = 0.125;

describe.each(STYLES)("the %s's body, round a shape of its own", (style) => {
  const shape = OWN[style];
  const sim = simBox(shape);
  const built = () => makeCar(shape, { body: style, paint: PAINT });

  it("comes back as every car does: a body to lean and four wheels to steer and spin, each in its own group", () => {
    const { car, body, wheels } = built();
    expect(body.parent).toBe(car);
    expect(Object.keys(wheels).sort()).toEqual(["frontLeft", "frontRight", "rearLeft", "rearRight"]);
    for (const wheel of Object.values(wheels)) {
      expect(wheel.pivot.parent).toBe(car);
      expect(wheel.spinner.parent).toBe(wheel.pivot);
    }
    // Leaning the body takes no wheel with it.
    expect(meshesOf(car).length - meshesOf(body).length).toBe(12);
  });

  it("is the sim's box: as long as the car that hits the wall, to a bumper's trim, and no wider than its track", () => {
    const body = boundsOf(built().body);
    expect(body.max.x).toBeGreaterThanOrEqual(sim.front - 0.001);
    expect(body.max.x).toBeLessThanOrEqual(sim.front + TRIM);
    expect(body.min.x).toBeLessThanOrEqual(sim.back + 0.001);
    expect(body.min.x).toBeGreaterThanOrEqual(sim.back - TRIM);
    expect(body.max.z).toBeLessThanOrEqual(sim.half);
    expect(body.min.z).toBeGreaterThanOrEqual(-sim.half);
    // Not a thin thing down the middle either: within 10 cm of the track each side, and the same both sides.
    expect(body.max.z).toBeGreaterThan(sim.half - 0.1);
    expect(body.min.z).toBeCloseTo(-body.max.z, 6);
  });

  it("clears the ground, and is no taller than a car is", () => {
    const body = boundsOf(built().body);
    expect(body.min.y).toBeGreaterThan(0.2);
    expect(body.max.y).toBeGreaterThan(1.1);
    expect(body.max.y).toBeLessThan(2);
  });

  it("stands its wheels where the sim has them, on the ground", () => {
    const { wheels } = built();
    const at = wheelPlaces(shape);
    for (const name of Object.keys(at) as (keyof typeof at)[]) {
      const pivot = wheels[name].pivot.position;
      expect(pivot.x).toBeCloseTo(at[name][0], 9);
      // three.js's -z is the sim's +y, the car's left.
      expect(pivot.z).toBeCloseTo(-at[name][1], 9);
      expect(pivot.y).toBeCloseTo(shape.wheelRadius, 9);
      const tyre = boundsOf(wheels[name].pivot);
      expect(tyre.min.y).toBeCloseTo(0, 6);
      expect(tyre.max.y).toBeCloseTo(2 * shape.wheelRadius, 6);
    }
  });

  it("leaves room in its arches for every wheel, the fronts at full lock either way", () => {
    const { body, wheels } = built();
    const parts = partsOf(body);
    const r = shape.wheelRadius, lock = (shape.steerLockDeg * Math.PI) / 180;
    for (const [name, wheel] of Object.entries(wheels)) {
      const straight = boundsOf(wheel.pivot);
      const pivot = wheel.pivot.position;
      // The wheel as a slab as long and tall as the tyre and as wide as the wheel is drawn, turned about its upright.
      const mid = (straight.min.z + straight.max.z) / 2 - pivot.z, wide = (straight.max.z - straight.min.z) / 2;
      const turns = name.startsWith("front") ? [-lock, -lock / 2, 0, lock / 2, lock] : [0];
      for (const turn of turns) {
        const cos = Math.cos(turn), sin = Math.sin(turn);
        const corners = [[-r, -wide], [r, -wide], [r, wide], [-r, wide]].map(([along, across]) => {
          const a = along!, c = across! + mid;
          return { x: pivot.x + a * cos + c * sin, z: pivot.z - a * sin + c * cos };
        });
        for (const part of parts) {
          // Wholly over the tyre's top: clear.
          if (part.min.y >= 2 * r) continue;
          const box = [
            { x: part.min.x, z: part.min.z }, { x: part.max.x, z: part.min.z },
            { x: part.max.x, z: part.max.z }, { x: part.min.x, z: part.max.z },
          ];
          // Two rectangles are apart if, along one's side or the other's, their shadows do not meet.
          const axes = [{ x: 1, z: 0 }, { x: 0, z: 1 }, { x: cos, z: -sin }, { x: sin, z: cos }];
          const apart = axes.some((axis) => {
            const shadow = (points: { x: number; z: number }[]) => points.map((p) => p.x * axis.x + p.z * axis.z);
            const a = shadow(corners), b = shadow(box);
            return Math.max(...a) <= Math.min(...b) + 1e-9 || Math.max(...b) <= Math.min(...a) + 1e-9;
          });
          expect(apart, `${name} turned ${Math.round((turn * 180) / Math.PI)}° touches a box from x ${part.min.x.toFixed(2)} to ${part.max.x.toFixed(2)}, y ${part.min.y.toFixed(2)} to ${part.max.y.toFixed(2)}`).toBe(true);
        }
      }
    }
  });

  it("is one piece: no box of it floats free of the rest", () => {
    const parts = partsOf(built().body);
    const touch = (a: Part, b: Part) =>
      (["x", "y", "z"] as const).every((k) => a.min[k] <= b.max[k] + 0.001 && b.min[k] <= a.max[k] + 0.001);
    const joined = new Set([0]);
    for (let grew = true; grew; ) {
      grew = false;
      parts.forEach((part, i) => {
        if (joined.has(i) || ![...joined].some((j) => touch(part, parts[j]!))) return;
        joined.add(i);
        grew = true;
      });
    }
    const loose = parts.filter((_, i) => !joined.has(i));
    if (style === "coupe") {
      // The first car's rear wing has always been drawn with no stays, 14 cm over its boot: the one loose
      // piece, kept because the coupé stays box for box as it was.
      expect(loose).toHaveLength(1);
      expect(loose[0]!.max.x).toBeLessThan(sim.back + 0.5);
      expect(loose[0]!.colour).not.toBe(PAINT);
    } else {
      expect(loose).toEqual([]);
    }
  });

  it("has its glass where it is seen: on the cabin's outside, both sides, not buried in the paint", () => {
    const parts = partsOf(built().body);
    const glass = parts.filter((p) => p.colour === GLASS);
    expect(glass.length).toBeGreaterThan(0);
    for (const pane of glass) {
      // From the side, at the middle of the pane's own face, nothing else stands further out.
      const x = (pane.min.x + pane.max.x) / 2, y = (pane.min.y + pane.max.y) / 2;
      const outside = parts.filter((p) => p !== pane && p.min.x < x && x < p.max.x && p.min.y < y && y < p.max.y);
      for (const other of outside) {
        expect(other.max.z).toBeLessThan(pane.max.z);
        expect(other.min.z).toBeGreaterThan(pane.min.z);
      }
    }
  });

  it("is few enough boxes for a phone: about thirty at most", () => {
    expect(meshesOf(built().body).length).toBeLessThanOrEqual(30);
  });
});

describe("the four bodies beside each other, all round the first car's measurements", () => {
  const sim = simBox(first);
  const bodies = Object.fromEntries(STYLES.map((style) => [style, partsOf(makeCar(first, { body: style, paint: PAINT }).body)])) as Record<BodyStyle, Part[]>;

  /** The boxes over a spot of the car's plan (x forward, z to its right). */
  const over = (parts: Part[], x: number, z: number) => parts.filter((p) => p.min.x <= x && x <= p.max.x && p.min.z <= z && z <= p.max.z);
  /** How high the body stands over that spot, metres: what is seen of it from the side or from above. 0 where it is not. */
  const topAt = (parts: Part[], x: number, z = 0) => Math.max(0, ...over(parts, x, z).map((p) => p.max.y));
  /** The colour seen from above at that spot. */
  const colourAt = (parts: Part[], x: number, z: number) => over(parts, x, z).reduce((top, p) => (p.max.y > top.max.y ? p : top)).colour;
  const heightOf = (parts: Part[]) => Math.max(...parts.map((p) => p.max.y));
  /** Stations along the car's middle, nose to tail, 2 cm apart, kept just inside the sim's box. */
  const stations = Array.from({ length: Math.floor((sim.length - 0.04) / 0.02) + 1 }, (_, i) => sim.front - 0.02 - i * 0.02);
  /**
   * Where the roof is along the car: the longest unbroken run of stations standing within 12 cm of the car's
   * full height (a bar standing apart from it, such as a roll hoop, is no part of the roof).
   */
  const roofOf = (parts: Part[]) => {
    let best: number[] = [], run: number[] = [];
    for (const x of stations) {
      run = topAt(parts, x) >= heightOf(parts) - 0.12 ? [...run, x] : [];
      if (run.length > best.length) best = run;
    }
    const front = best[0]!, back = best[best.length - 1]!;
    return { front, back, middle: (front + back) / 2 };
  };
  /** From the nose back to where the roof begins: the bonnet and the windscreen. */
  const noseToRoof = (parts: Part[]) => sim.front - roofOf(parts).front;

  it("each is its own height: the muscle car lowest, then the coupé, the hatchback, and the pickup far the tallest", () => {
    const h = (style: BodyStyle) => heightOf(bodies[style]);
    expect(h("coupe")).toBeCloseTo(1.3795, 6);
    expect(h("muscle")).toBeLessThan(h("coupe") - 0.08);
    expect(h("hatch")).toBeGreaterThan(h("coupe") + 0.08);
    expect(h("pickup")).toBeGreaterThan(h("hatch") + 0.15);
  });

  it("the hatchback's roof runs right to its tail, with a spoiler on its end; every other car's stops well short", () => {
    const nearTail = sim.back + 0.3;
    expect(topAt(bodies.hatch, nearTail)).toBeGreaterThan(heightOf(bodies.hatch) - 0.1);
    for (const style of ["coupe", "muscle", "pickup"] as const) {
      expect(topAt(bodies[style], nearTail), style).toBeLessThan(heightOf(bodies[style]) - 0.3);
    }
    // The spoiler: the last of the roof is neither paint nor glass, and stands at least as high as the roof.
    const lip = colourAt(bodies.hatch, sim.back + 0.08, 0);
    expect([PAINT, GLASS]).not.toContain(lip);
    expect(topAt(bodies.hatch, sim.back + 0.08)).toBeGreaterThanOrEqual(topAt(bodies.hatch, sim.mid));
  });

  it("the hatchback has a short bonnet and more glass down its side than the coupé", () => {
    expect(noseToRoof(bodies.hatch)).toBeLessThan(noseToRoof(bodies.coupe) - 0.1);
    const glassSide = (parts: Part[]) => parts.filter((p) => p.colour === GLASS).reduce((sum, p) => sum + (p.max.x - p.min.x) * (p.max.y - p.min.y), 0);
    expect(glassSide(bodies.hatch)).toBeGreaterThan(glassSide(bodies.coupe) * 1.3);
  });

  it("the muscle car has the longest bonnet by far, its short cabin set well back", () => {
    for (const style of ["coupe", "hatch", "pickup"] as const) {
      expect(noseToRoof(bodies.muscle), style).toBeGreaterThan(noseToRoof(bodies[style]) + 0.3);
    }
    const roof = (style: BodyStyle) => roofOf(bodies[style]);
    expect(roof("muscle").front - roof("muscle").back).toBeLessThan(roof("coupe").front - roof("coupe").back - 0.3);
    expect(roof("muscle").middle).toBeLessThan(sim.mid - 0.2);
  });

  it("the muscle car's bonnet is raised down its middle; the coupé's is flat", () => {
    const raised = (parts: Part[]) => {
      const bonnet = stations.filter((x) => x > roofOf(parts).front + 0.3);
      return Math.max(...bonnet.map((x) => topAt(parts, x, 0) - topAt(parts, x, sim.half * 0.6)));
    };
    expect(raised(bodies.muscle)).toBeGreaterThan(0.05);
    expect(raised(bodies.coupe)).toBeCloseTo(0, 6);
  });

  /** The runs of colours seen from above along a line across the car at station `x`, side to side. */
  const across = (parts: Part[], x: number) => {
    const runs: string[] = [];
    for (let z = -sim.half; z <= sim.half; z += 0.005) {
      if (over(parts, x, z).length === 0) continue;
      const colour = colourAt(parts, x, z);
      if (runs[runs.length - 1] !== colour) runs.push(colour);
    }
    return runs;
  };

  it("the muscle car wears two stripes in a second colour over its bonnet and its roof", () => {
    const seen = (parts: Part[]) => new Set(parts.map((p) => p.colour));
    const stripes = [...seen(bodies.muscle)].filter((c) => !seen(bodies.coupe).has(c));
    expect(stripes).toHaveLength(1);
    const stripe = stripes[0]!;
    const roof = roofOf(bodies.muscle);
    // Over the roof: paint, a stripe, paint, a stripe, paint.
    expect(across(bodies.muscle, roof.middle)).toEqual([PAINT, stripe, PAINT, stripe, PAINT]);
    // And two on the bonnet, a hand's length behind the nose and again just ahead of the windscreen.
    for (const x of [sim.front - 0.3, roof.front + 0.4]) {
      expect(across(bodies.muscle, x).filter((c) => c === stripe), `${(sim.front - x).toFixed(2)} m behind the nose`).toHaveLength(2);
    }
  });

  it("the stripes show on any paint: pale on a dark car, dark on a pale one", () => {
    const stripeOn = (paint: string) => {
      const parts = partsOf(makeCar(first, { body: "muscle", paint }).body);
      const colour = across(parts, roofOf(parts).middle)[1]!;
      const light = (c: string) => new Color(c).getHSL({ h: 0, s: 0, l: 0 }).l;
      return light(colour) - light(paint);
    };
    expect(stripeOn("#101418")).toBeGreaterThan(0.5);
    expect(stripeOn("#b3261e")).toBeGreaterThan(0.3);
    expect(stripeOn("#f4f4f0")).toBeLessThan(-0.5);
  });

  it("the muscle car's rear tyres are wider than its fronts, and stand no further out", () => {
    const widths = (style: BodyStyle) => {
      const { wheels } = makeCar(first, { body: style, paint: PAINT });
      const front = boundsOf(wheels.frontRight.pivot), rear = boundsOf(wheels.rearRight.pivot);
      return { front: front.max.z - front.min.z, rear: rear.max.z - rear.min.z, frontOut: front.max.z, rearOut: rear.max.z };
    };
    const muscle = widths("muscle");
    expect(muscle.rear).toBeGreaterThan(muscle.front + 0.05);
    expect(muscle.rearOut).toBeCloseTo(muscle.frontOut, 6);
    expect(widths("coupe").rear).toBeCloseTo(widths("coupe").front, 6);
  });

  it("the pickup rides higher: more air under it between the axles than under any other", () => {
    const under = (parts: Part[]) => Math.min(...over(parts, sim.mid, 0).map((p) => p.min.y));
    for (const style of ["coupe", "hatch", "muscle"] as const) {
      expect(under(bodies.pickup), style).toBeGreaterThan(under(bodies[style]) + 0.08);
    }
  });

  it("the pickup's cab is over its front half, where every other car's roof is behind its middle", () => {
    expect(roofOf(bodies.pickup).middle).toBeGreaterThan(sim.mid + 0.2);
    expect(roofOf(bodies.pickup).back).toBeGreaterThan(sim.mid - 0.3);
    for (const style of ["coupe", "hatch", "muscle"] as const) {
      expect(roofOf(bodies[style]).middle, style).toBeLessThan(sim.mid - 0.2);
    }
  });

  it("the pickup has an open bed behind its cab: sides and a tailgate round a floor well below them", () => {
    const parts = bodies.pickup;
    const cabBack = roofOf(parts).back;
    const side = sim.half - 0.08;
    // Along the bed, from just inside the tailgate to just behind the cab.
    for (let x = sim.back + 0.2; x < cabBack - 0.4; x += 0.1) {
      const floor = topAt(parts, x, 0);
      expect(floor).toBeGreaterThan(0.5);
      expect(topAt(parts, x, side), `the right side ${(x - sim.back).toFixed(1)} m from the tail`).toBeGreaterThan(floor + 0.2);
      expect(topAt(parts, x, -side), `the left side ${(x - sim.back).toFixed(1)} m from the tail`).toBeGreaterThan(floor + 0.2);
    }
    const floor = topAt(parts, sim.back + 0.5, 0);
    // The tailgate across the back, as tall as the sides.
    for (const z of [-0.4, 0, 0.4]) expect(topAt(parts, sim.back + 0.03, z)).toBeGreaterThan(floor + 0.2);
    // And the bed is a good part of the car: at least 1.5 m of it.
    expect(cabBack - sim.back).toBeGreaterThan(1.5);
  });

  it("the pickup's bed floor is seen from the Chase cam, over the tailgate", () => {
    const parts = bodies.pickup;
    // The Chase cam sits 6.5 m behind the car and 2.6 m up (CHASE in src/view/scene.ts).
    const cam = { x: -6.5, y: 2.6, z: 0 };
    /** Whether the straight line from the camera to `p` runs through `box`. */
    const blocked = (p: { x: number; y: number; z: number }, box: Part) => {
      let from = 0, to = 1;
      for (const k of ["x", "y", "z"] as const) {
        const d = p[k] - cam[k];
        if (Math.abs(d) < 1e-12) {
          if (cam[k] < box.min[k] || cam[k] > box.max[k]) return false;
          continue;
        }
        const a = (box.min[k] - cam[k]) / d, b = (box.max[k] - cam[k]) / d;
        from = Math.max(from, Math.min(a, b));
        to = Math.min(to, Math.max(a, b));
      }
      return from < to;
    };
    const cabBack = roofOf(parts).back;
    let seen = 0;
    for (let x = sim.back + 0.1; x < cabBack; x += 0.05) {
      // A spot a finger over the floor, so the floor itself is not what hides it.
      const spot = { x, y: topAt(parts, x, 0) + 0.01, z: 0 };
      if (topAt(parts, x, 0) < topAt(parts, sim.back + 0.5, 0) + 0.05 && !parts.some((box) => blocked(spot, box))) seen += 0.05;
    }
    expect(seen).toBeGreaterThan(0.5);
  });

  it("the pickup has a bull bar: its nose's trim stands far taller than the coupé's bumper", () => {
    const noseTrim = (parts: Part[]) => Math.max(...parts.filter((p) => p.max.x > sim.front + 0.05).map((p) => p.max.y));
    expect(noseTrim(bodies.pickup)).toBeGreaterThan(noseTrim(bodies.coupe) + 0.3);
  });
});
