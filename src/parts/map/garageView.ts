import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial, Vector3, type Material } from "three";
import { SIDE_WALL } from "./garage";
import type { Garage } from "./place";
import { makeShop } from "./shopView";

// The Garage's look: a painted floor with a white line between the bays and a number at each, the back
// and side walls, a flat roof, and across the front a beam with a stripe of colour on a pier each side.
// Built from flat faces, no images, in the scenery's style.
//
// The Chase cam sits 6.5 m behind the car and the Player on foot is followed from a few metres back, so in
// the Garage the camera is often outside it: behind the back wall, beyond a side wall or over the roof. So
// the walls and the roof are drawn on their inside faces only. From outside they are not there and the
// camera sees in; from inside, and through the front, they close the room.

const FLOOR = "#4b5158";
const LINE = new Color("#eeeeee");
const THRESHOLD = new Color("#f2c230");
const BACK = new Color("#cfcdc6");
const SIDE = new Color("#bdbbb4");
const ROOF = new Color("#b0aea8");
const BEAM = new Color("#3a3d42");
const STRIPE = new Color("#d6262b");

/** How high the beam across the front stands over the roof's underside, and how deep it is front to back, metres. */
const BEAM_HIGH = 1;
const BEAM_DEEP = 0.6;
/** How far up the walls the band of colour runs, metres: from and to. */
const BAND = [0.9, 1.2] as const;

/** A spot in the Garage's own frame: metres towards its front from the floor's middle, to its left, and up. */
type Spot = readonly [ahead: number, left: number, up: number];

/** Flat faces gathered into one geometry, each with its colour and wound to be seen from the side it looks to. */
const faces = () => {
  const pos: number[] = [];
  const col: number[] = [];
  // The group's own frame in three.js: x to the Garage's front, y up, z to its right.
  const at = ([ahead, left, up]: Spot) => new Vector3(ahead, up, -left);
  return {
    /** A four-cornered face through these spots, in order round it, seen from the side `looks` points to. */
    add(corners: readonly [Spot, Spot, Spot, Spot], looks: Spot, colour: Color) {
      const [a, b, c, d] = corners.map(at) as [Vector3, Vector3, Vector3, Vector3];
      const wound = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).dot(at(looks)) > 0;
      for (const v of wound ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) {
        pos.push(v.x, v.y, v.z);
        col.push(colour.r, colour.g, colour.b);
      }
    },
    /** A face on the floor, `up` over the ground, looking up. */
    flat(ahead0: number, ahead1: number, left0: number, left1: number, up: number, colour: Color) {
      this.add([[ahead0, left0, up], [ahead1, left0, up], [ahead1, left1, up], [ahead0, left1, up]], [0, 0, 1], colour);
    },
    geometry() {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
      geometry.setAttribute("color", new Float32BufferAttribute(col, 3));
      geometry.computeVertexNormals();
      return geometry;
    },
  };
};

/** Lays a flat layer over the track's own (its concrete is 1, a road 4, its paint 5), without flicker at a distance: as `layer` in track.ts. */
const layer = <M extends Material>(material: M, order: number) => {
  material.polygonOffset = true;
  material.polygonOffsetFactor = -order;
  material.polygonOffsetUnits = -order * 4;
  return material;
};

/** A figure's strokes as a seven-bar display has them: top, top right, bottom right, bottom, bottom left, top left, middle. */
const BARS: Record<string, string> = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg" };
/** A painted figure's width, height and stroke, metres, and the gap between two of them. */
const FIGURE = { wide: 0.5, tall: 0.9, stroke: 0.11, gap: 0.2 };

/**
 * A bay's number painted on the floor about (ahead, left), read by someone looking in through the front:
 * its top towards the back wall, and its right to their right, which is the Garage's left.
 */
const paintNumber = (paint: ReturnType<typeof faces>, number: number, ahead: number, left: number, up: number) => {
  const { wide: w, tall: h, stroke: t, gap } = FIGURE;
  // Each bar as a box in the figure's own frame: across from its middle, and up from its middle.
  const bars: Record<string, readonly [u0: number, u1: number, v0: number, v1: number]> = {
    a: [-w / 2, w / 2, h / 2 - t, h / 2],
    b: [w / 2 - t, w / 2, 0, h / 2],
    c: [w / 2 - t, w / 2, -h / 2, 0],
    d: [-w / 2, w / 2, -h / 2, -h / 2 + t],
    e: [-w / 2, -w / 2 + t, -h / 2, 0],
    f: [-w / 2, -w / 2 + t, 0, h / 2],
    g: [-w / 2, w / 2, -t / 2, t / 2],
  };
  const figures = [...String(number)];
  figures.forEach((figure, k) => {
    const middle = left + (k - (figures.length - 1) / 2) * (w + gap);
    for (const bar of BARS[figure] ?? "") {
      const [u0, u1, v0, v1] = bars[bar]!;
      paint.flat(ahead - v1, ahead - v0, middle + u0, middle + u1, up, LINE);
    }
  });
};

/**
 * The Garage, drawn (a group named "garage"), standing where the map's `Garage` says and facing the way it
 * does: "garage floor" and "garage paint" lie on the ground, "garage inside" is the walls' and the roof's
 * inside faces, "garage front" the beam and the piers.
 */
export const makeGarage = (garage: Garage): Group => {
  // A Garage with a model of its own (the repair shop, DSM-55) is drawn from it, not built here.
  if (garage.model) return makeShop(garage);
  const { width, depth, high } = garage;
  const [back, front, side] = [-depth / 2, depth / 2, width / 2];
  const bay = width / garage.bays.length;

  const floor = faces();
  floor.flat(back, front, -side, side, 0.02, LINE);

  const paint = faces();
  // A line between each two bays, stopping short of the back wall and where the yellow line across the
  // threshold begins: the two at one height on one another would flicker.
  for (let i = 1; i < garage.bays.length; i++) paint.flat(back + 0.3, front - 0.2, -side + i * bay - 0.06, -side + i * bay + 0.06, 0.03, LINE);
  paint.flat(front - 0.2, front, -side, side, 0.03, THRESHOLD);
  // Bay 1 is the first on the left looking in, which is the Garage's own right.
  garage.bays.forEach((_, i) => paintNumber(paint, i + 1, front - 1.2, -side + (i + 0.5) * bay, 0.03));

  const inside = faces();
  /** A wall's inside face from spot to spot along the ground, with its band of colour a hair off it. */
  const wall = (a: readonly [number, number], b: readonly [number, number], looks: Spot, colour: Color) => {
    inside.add([[...a, 0], [...b, 0], [...b, high], [...a, high]], looks, colour);
    const off = (p: readonly [number, number]): [number, number] => [p[0] + looks[0] * 0.02, p[1] + looks[1] * 0.02];
    inside.add([[...off(a), BAND[0]], [...off(b), BAND[0]], [...off(b), BAND[1]], [...off(a), BAND[1]]], looks, STRIPE);
  };
  wall([back, -side], [back, side], [1, 0, 0], BACK);
  wall([back, side], [front, side], [0, -1, 0], SIDE);
  wall([back, -side], [front, -side], [0, 1, 0], SIDE);
  inside.add([[back, -side, high], [front, -side, high], [front, side, high], [back, side, high]], [0, 0, -1], ROOF);

  const face = faces();
  const out = side + SIDE_WALL;
  // The beam: a box across the top of the front, over the opening and both walls, its underside level with the roof's.
  const [b0, b1, top] = [front - BEAM_DEEP, front + 0.1, high + BEAM_HIGH];
  face.add([[b1, -out, high], [b1, out, high], [b1, out, top], [b1, -out, top]], [1, 0, 0], BEAM);
  face.add([[b0, -out, high], [b0, out, high], [b0, out, top], [b0, -out, top]], [-1, 0, 0], BEAM);
  face.add([[b0, -out, top], [b1, -out, top], [b1, out, top], [b0, out, top]], [0, 0, 1], BEAM);
  // Its underside only out past the roof's own, which runs to the front at the same height: two faces on one another flicker.
  face.add([[front, -out, high], [b1, -out, high], [b1, out, high], [front, out, high]], [0, 0, -1], BEAM);
  for (const way of [1, -1]) face.add([[b0, way * out, high], [b1, way * out, high], [b1, way * out, top], [b0, way * out, top]], [0, way, 0], BEAM);
  // Its stripe of colour, along the middle of its face.
  face.add([[b1 + 0.02, -out, high + 0.35], [b1 + 0.02, out, high + 0.35], [b1 + 0.02, out, high + 0.65], [b1 + 0.02, -out, high + 0.65]], [1, 0, 0], STRIPE);
  // A pier each side: the end of each side wall, seen from the front.
  for (const way of [1, -1]) face.add([[front, way * side, 0], [front, way * out, 0], [front, way * out, high], [front, way * side, high]], [1, 0, 0], SIDE);

  const group = new Group();
  group.name = "garage";
  const add = (name: string, from: ReturnType<typeof faces>, material: Material) => {
    const mesh = new Mesh(from.geometry(), material);
    mesh.name = name;
    group.add(mesh);
  };
  add("garage floor", floor, layer(new MeshLambertMaterial({ color: FLOOR }), 4));
  add("garage paint", paint, layer(new MeshLambertMaterial({ vertexColors: true }), 5));
  // Under the roof a face looking down is lit only by what the sky's light gives it from below, a dark green: the
  // inside glows a little of its own, as a lit room does, so the ceiling is grey, not black.
  add("garage inside", inside, new MeshLambertMaterial({ vertexColors: true, emissive: "#34343a" }));
  add("garage front", face, new MeshLambertMaterial({ vertexColors: true }));
  // The map's (x, y, z) is three.js's (x, z, -y), and a turn about its up is the Garage's heading.
  group.position.set(garage.x, 0, -garage.y);
  group.rotation.y = garage.yaw;
  return group;
};
