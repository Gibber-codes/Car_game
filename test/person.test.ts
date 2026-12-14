import { Box3, Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { theTrack, withRoads } from "../src/parts/map/drawn";
import { columns, figureEight, pastBarrier, type Place } from "../src/parts/map/place";
import { parseRoads, type Road } from "../src/parts/map/roads";
import { makePerson } from "../src/parts/person/model";
import { clearAt, standAt, stepPerson, WALK, type Person, type Steps } from "../src/parts/person/walk";

/** Open, flat ground with nothing on it and no wall. */
const open: Place = { paths: [], grassGrip: 0.55, cones: [], spawn: { x: 0, y: 0, yaw: 0 } };

const still: Steps = { turn: 0, walk: 0 };
const forwards: Steps = { turn: 0, walk: 1 };

/** `p` after `seconds` of `steps`, a frame each 60th of a second. */
const after = (p: Person, steps: Steps, seconds: number, place: Place) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) p = stepPerson(p, steps, 1 / 60, place);
  return p;
};

describe("the Player on foot, on open ground", () => {
  it("jogs forwards the way they face, at about 5 m/s", () => {
    const p = after(standAt(open, 0, 0, 0), forwards, 2, open);
    // Two seconds at 5 m/s is 10 m, less the little lost getting up to speed.
    expect(p.x).toBeGreaterThan(9);
    expect(p.x).toBeLessThan(10);
    expect(p.y).toBeCloseTo(0, 6);
    expect(p.speed).toBeCloseTo(5, 6);
  });

  it("walks backwards at half that", () => {
    const p = after(standAt(open, 0, 0, 0), { turn: 0, walk: -1 }, 2, open);
    expect(p.x).toBeLessThan(-4.5);
    expect(p.x).toBeGreaterThan(-5);
    expect(p.speed).toBeCloseTo(-2.5, 6);
  });

  it("turns left on +1 and right on -1, about 150 degrees in a second, without moving off", () => {
    const left = after(standAt(open, 3, 4, 0), { turn: 1, walk: 0 }, 1, open);
    expect(left.yaw).toBeCloseTo(2.6, 3);
    expect([left.x, left.y]).toEqual([3, 4]);
    expect(after(standAt(open, 3, 4, 0), { turn: -1, walk: 0 }, 1, open).yaw).toBeCloseTo(-2.6, 3);
  });

  it("facing a quarter turn left, forwards is +y", () => {
    const p = after(standAt(open, 0, 0, Math.PI / 2), forwards, 1, open);
    expect(p.y).toBeGreaterThan(4);
    expect(p.x).toBeCloseTo(0, 6);
  });

  it("is at the jog a quarter of a second after setting off, and at rest a quarter of a second after letting go", () => {
    const going = after(standAt(open, 0, 0, 0), forwards, 0.25, open);
    expect(going.speed).toBeCloseTo(5, 6);
    expect(after(standAt(open, 0, 0, 0), forwards, 0.125, open).speed).toBeLessThan(3);
    expect(after(going, still, 0.25, open).speed).toBeCloseTo(0, 6);
    // And truly at rest a moment later, not creeping.
    const stopped = after(going, still, 0.3, open);
    expect(stopped.speed).toBe(0);
    // From 5 m/s to nothing in a quarter of a second is well under a metre.
    expect(stopped.x - going.x).toBeLessThan(0.75);
    expect(after(stopped, still, 1, open).x).toBe(stopped.x);
  });

  it("the stride moves on with the ground covered, one for each 1.6 m, and rests while they stand", () => {
    const jogging = { ...standAt(open, 0, 0, 0), speed: WALK.jog };
    // 0.16 s at 5 m/s is 0.8 m: half a stride.
    expect(stepPerson(jogging, forwards, 0.16, open).stride).toBeCloseTo(Math.PI, 3);
    const stood = after(after(standAt(open, 0, 0, 0), forwards, 1, open), still, 0.5, open);
    expect(after(stood, still, 1, open).stride).toBe(stood.stride);
    expect(after(stood, { turn: 1, walk: 0 }, 1, open).stride).toBe(stood.stride);
  });

  it("a half press walks at half the pace, and more than a whole press is a whole one", () => {
    expect(after(standAt(open, 0, 0, 0), { turn: 0, walk: 0.5 }, 1, open).speed).toBeCloseTo(2.5, 6);
    expect(after(standAt(open, 0, 0, 0), { turn: 3, walk: 3 }, 1, open).speed).toBeCloseTo(5, 6);
    expect(after(standAt(open, 0, 0, 0), { turn: 3, walk: 0 }, 1, open).yaw).toBeCloseTo(2.6, 3);
  });

  it("one long frame goes as far as the same time in short ones", () => {
    const jogging = { ...standAt(open, 0, 0, 0), speed: WALK.jog };
    expect(stepPerson(jogging, forwards, 1, open).x).toBeCloseTo(5, 6);
  });
});

describe("the Player on foot, at something solid", () => {
  // The first figure 8: its tyre wall is an oval 104 m by 60 m about the middle, so its face is at y = 60 over x = 0.
  it("walked at the tyre wall for ten seconds, stops against it, their body's round inside its face", () => {
    const p = after(standAt(figureEight, 0, 40, Math.PI / 2), forwards, 10, figureEight);
    expect(p.y).toBeCloseTo(60 - 0.35, 2);
    expect(p.x).toBeCloseTo(0, 6);
  });

  it("walked at the wall at a slant, slides along it", () => {
    // Up and to the right at 45 degrees from 5 m short of the wall: against it within two seconds, then along it at about 3.5 m/s.
    const p = after(standAt(figureEight, 0, 55, Math.PI / 4), forwards, 4, figureEight);
    expect(p.x).toBeGreaterThan(11);
    // Still against the wall, neither through it nor thrown back off it.
    const { depth } = pastBarrier(figureEight, p.x, p.y);
    expect(depth).toBeLessThan(-0.3);
    expect(depth).toBeGreaterThan(-0.4);
  });

  // The 8's right loop is 35 m round about (45, 0), its road 18 m wide, and its bumper stands 5 m off the
  // road's edge: the bumper's near face is at x = 45 + 35 + 9 + 5 = 94 on y = 0, and it is 1.6 m deep.
  // (To a centimetre or so: the bumper is laid in straight pieces a metre long.)
  it("a tenth-of-a-second frame at the full jog does not put them through a bumper", () => {
    let p: Person = { ...standAt(figureEight, 93, 0, 0), speed: WALK.jog };
    for (let i = 0; i < 30; i++) p = stepPerson(p, forwards, 0.1, figureEight);
    expect(p.x).toBeCloseTo(94 - 0.35, 1);
    expect(p.y).toBeCloseTo(0, 2);
  });

  it("nor does one frame a whole second long", () => {
    const p = stepPerson({ ...standAt(figureEight, 93, 0, 0), speed: WALK.jog }, forwards, 1, figureEight);
    expect(p.x).toBeCloseTo(94 - 0.35, 1);
  });

  it("put down inside a bumper, is out of it after a step without being asked to walk", () => {
    const p = stepPerson(standAt(figureEight, 94.3, 0, 0), still, 1 / 60, figureEight);
    expect(p.x).toBeCloseTo(94 - 0.35, 1);
  });

  it("says where there is room to stand: not in a bumper nor against the wall, but on open ground", () => {
    expect(clearAt(figureEight, 94.5, 0)).toBe(false);
    expect(clearAt(figureEight, 93.8, 0)).toBe(false);
    expect(clearAt(figureEight, 0, 59.8)).toBe(false);
    expect(clearAt(figureEight, 93, 0)).toBe(true);
    expect(clearAt(figureEight, 0, 0)).toBe(true);
  });
});

describe("the Player on foot, where a road is raised", () => {
  const flat: Place = { paths: [], grassGrip: 0.55, cones: [], wall: { x: 0, y: 0, rx: 150, ry: 100 }, ground: "concrete", spawn: { x: 0, y: 0, yaw: 0 } };
  // A bridge 18 m wide along y = 0, 5 m up all the way: on columns, the floor open beneath it.
  const deck: Road = { name: "deck", kind: "asphalt", bridge: true, through: [[-60, 0, { z: 5 }], [0, 0, { z: 5 }], [60, 0, { z: 5 }]] };
  const bridge = withRoads(flat, parseRoads([deck]));
  // Midway between two of its columns, so nothing stands in the way beneath.
  const first = columns(bridge)[0]!, second = columns(bridge)[1]!;
  const between = (first.x + second.x) / 2;

  it("put down on a bridge, stands at its height, and walks along it up there", () => {
    const up = standAt(bridge, 3, 0, 0, 5);
    expect(up.z).toBe(5);
    const on = after(up, forwards, 2, bridge);
    expect(on.x).toBeGreaterThan(12);
    expect(on.z).toBe(5);
  });

  it("put down with no height said, stands on the floor beneath, and walks right under the bridge on it", () => {
    const under = standAt(bridge, between, -30, Math.PI / 2);
    expect(under.z).toBe(0);
    let p = under, highest = 0;
    for (let i = 0; i < 12 * 60; i++) (p = stepPerson(p, forwards, 1 / 60, bridge)), (highest = Math.max(highest, p.z));
    expect(p.y).toBeGreaterThan(20);
    expect(p.x).toBeCloseTo(between, 6);
    expect(highest).toBe(0);
  });

  it("walked at a column beneath the bridge, stops against it", () => {
    // A column is 1 m round under the road's middle.
    const p = after(standAt(bridge, first.x, -10, Math.PI / 2), forwards, 4, bridge);
    expect(p.y).toBeCloseTo(-(1 + 0.35), 2);
    expect(p.z).toBe(0);
  });

  it("up on the bridge, is held at its edge and does not step off", () => {
    // The road's edge is 9 m from its middle.
    const p = after(standAt(bridge, 3, 0, Math.PI / 2, 5), forwards, 4, bridge);
    expect(p.y).toBeCloseTo(9 - 0.35, 2);
    expect(p.z).toBe(5);
  });

  it("walks up a ramp from the floor to the top", () => {
    // Level at 5 m as far as x = 0, then down to the floor at x = 60.
    const ramp = withRoads(flat, parseRoads([{ ...deck, through: [[-60, 0, { z: 5 }], [0, 0, { z: 5 }], [60, 0, { z: 0 }]] }]));
    const foot = standAt(ramp, 59, 0, Math.PI);
    expect(foot.z).toBeLessThan(0.3);
    const half = after(foot, forwards, 6, ramp);
    expect(half.z).toBeGreaterThan(1.5);
    expect(half.z).toBeLessThan(3.5);
    const top = after(half, forwards, 7, ramp);
    expect(top.x).toBeLessThan(0);
    expect(top.z).toBeCloseTo(5, 2);
  });
});

describe("the Player on foot, in the Stadium", () => {
  // The Stadium's roads, wall and floor alone, wherever its Garage and its cars come to stand.
  const stadium: Place = { ...theTrack, solids: [] };

  // The 8's right loop is 35 m round about (45, 0): its far end is at (80, 0), a bridge 5 m up on columns.
  it("at the far end of the 8's loop, stands up on the bridge or on the floor beneath it, as they are put", () => {
    expect(standAt(stadium, 80, 0, 0, 5).z).toBeCloseTo(5, 1);
    expect(standAt(stadium, 80, 0, 0).z).toBe(0);
  });

  it("walks in from the wall's side under the bridge and out onto the infield, on the floor all the way", () => {
    let p = standAt(stadium, 95, 3, Math.PI), highest = 0;
    for (let i = 0; i < 8 * 60; i++) (p = stepPerson(p, forwards, 1 / 60, stadium)), (highest = Math.max(highest, p.z));
    // The road is 18 m wide, so it is overhead from x = 89 to x = 71.
    expect(p.x).toBeLessThan(65);
    expect(highest).toBe(0);
  });

  it("jogs the 8 from the start up into the left loop, climbing with the road", () => {
    const { x, y, yaw } = stadium.spawn;
    const p = after(standAt(stadium, x, y, yaw, 0), forwards, 30, stadium);
    // Half a minute at the jog is 150 m, less what a brush with the road's edge costs: well up the loop, which rises to 5 m.
    expect(p.x).toBeLessThan(-40);
    expect(p.z).toBeGreaterThan(4);
  });
});

describe("the Player's figure", () => {
  /** How tall the figure stands and how far its lowest point is off the ground, as it is posed. */
  const measure = (figure: Object3D) => {
    figure.updateMatrixWorld(true);
    const box = new Box3().setFromObject(figure);
    return { top: box.max.y, foot: box.min.y, box };
  };
  /** Where one of its named pieces is, in the figure's own frame (x forwards, y up, z to its right). */
  const where = (figure: Object3D, name: string) => {
    figure.updateMatrixWorld(true);
    const piece = figure.getObjectByName(name);
    expect(piece, name).toBeDefined();
    return figure.worldToLocal(piece!.getWorldPosition(new Vector3()));
  };

  it("stands about 1.75 m tall with its feet on the ground, its origin between them", () => {
    const { person, pose } = makePerson();
    pose(0, 0);
    const { top, foot, box } = measure(person);
    expect(top).toBeCloseTo(1.75, 1);
    expect(foot).toBeCloseTo(0, 3);
    // No wider than the body's round the walking gives it, or it would be drawn into walls.
    expect(box.max.z).toBeLessThanOrEqual(0.36);
    expect(box.min.z).toBeGreaterThanOrEqual(-0.36);
    const left = where(person, "left boot"), right = where(person, "right boot");
    // Three.js's -z is its left.
    expect(left.z).toBeLessThan(0);
    expect(right.z).toBeGreaterThan(0);
    expect(left.z + right.z).toBeCloseTo(0, 6);
  });

  it("faces +x: its boots' toes and its visor are forward of its middle", () => {
    const { person, pose } = makePerson();
    pose(0, 0);
    expect(where(person, "visor").x).toBeGreaterThan(0.1);
    expect(where(person, "left boot").x).toBeGreaterThan(0);
  });

  it("mid-stride at the jog its legs are apart, one boot well ahead of the other, and its feet still on the ground", () => {
    const { person, pose } = makePerson();
    pose(Math.PI / 2, 5);
    const gap = where(person, "left boot").x - where(person, "right boot").x;
    expect(Math.abs(gap)).toBeGreaterThan(0.6);
    expect(measure(person).foot).toBeCloseTo(0, 3);
    // Half a stride on, the other boot leads.
    pose((3 * Math.PI) / 2, 5);
    const back = where(person, "left boot").x - where(person, "right boot").x;
    expect(Math.sign(back)).toBe(-Math.sign(gap));
    expect(Math.abs(back)).toBeCloseTo(Math.abs(gap), 6);
  });

  it("each arm swings against its own leg", () => {
    const { person, pose } = makePerson();
    pose(Math.PI / 2, 5);
    const boots = where(person, "left boot").x - where(person, "right boot").x;
    const hands = where(person, "left hand").x - where(person, "right hand").x;
    expect(Math.abs(hands)).toBeGreaterThan(0.2);
    expect(Math.sign(hands)).toBe(-Math.sign(boots));
  });

  it("the faster they go the further the legs swing, backwards as forwards", () => {
    const { person, pose } = makePerson();
    const gapAt = (speed: number) => {
      pose(Math.PI / 2, speed);
      return Math.abs(where(person, "left boot").x - where(person, "right boot").x);
    };
    expect(gapAt(2.5)).toBeGreaterThan(0.2);
    expect(gapAt(2.5)).toBeLessThan(gapAt(5) - 0.2);
    expect(gapAt(-2.5)).toBeCloseTo(gapAt(2.5), 6);
  });

  it("at rest it stands straight, legs together and arms down, wherever in a stride it stopped", () => {
    const { person, pose } = makePerson();
    pose(Math.PI / 2, 5);
    pose(Math.PI / 2, 0);
    expect(where(person, "left boot").x).toBeCloseTo(where(person, "right boot").x, 6);
    expect(where(person, "left hand").x).toBeCloseTo(where(person, "right hand").x, 6);
    const { top, foot } = measure(person);
    expect(top).toBeCloseTo(1.75, 1);
    expect(foot).toBeCloseTo(0, 3);
  });

  it("two figures share their boxes' shape and their materials, so a second costs the phone little", () => {
    const meshes = (figure: Object3D) => {
      const all: { geometry: unknown; material: unknown }[] = [];
      figure.traverse((o) => "geometry" in o && all.push(o as never));
      return all;
    };
    const a = meshes(makePerson().person), b = meshes(makePerson().person);
    expect(a.length).toBeGreaterThan(8);
    expect(new Set([...a, ...b].map((m) => m.geometry)).size).toBe(1);
    expect(new Set(b.map((m) => m.material)).size).toBeLessThanOrEqual(6);
    expect(new Set([...a, ...b].map((m) => m.material)).size).toBe(new Set(b.map((m) => m.material)).size);
  });
});

describe("the Player on foot, walked with the joystick and looking about (first person, 2026-12-11)", () => {
  it("stands looking level, and stood still has no pace either way", () => {
    const p = standAt(open, 0, 0, 0);
    expect(p.pitch).toBe(0);
    expect(p.side).toBe(0);
  });

  it("steps sideways on `side`, +1 to their left, at WALK.side, facing the way they did", () => {
    const left = after(standAt(open, 0, 0, 0), { turn: 0, walk: 0, side: 1 }, 2, open);
    expect(left.yaw).toBe(0);
    expect(left.side).toBeCloseTo(WALK.side, 6);
    expect(left.speed).toBe(0);
    // Facing +x, their left is +y: 2 s at the pace, less the quarter second getting to it.
    expect(left.x).toBeCloseTo(0, 6);
    expect(left.y).toBeGreaterThan(WALK.side * 1.7);
    expect(left.y).toBeLessThan(WALK.side * 2);
    const right = after(standAt(open, 0, 0, Math.PI / 2), { turn: 0, walk: 0, side: -1 }, 1, open);
    // Facing +y, their right is +x.
    expect(right.x).toBeGreaterThan(WALK.side * 0.7);
    expect(right.y).toBeCloseTo(0, 6);
  });

  it("a joystick pushed on a slant goes on a slant, and never faster than the jog however far it is pushed", () => {
    const p = after(standAt(open, 0, 0, 0), { turn: 0, walk: 1, side: 1 }, 2, open);
    expect(Math.atan2(p.y, p.x)).toBeGreaterThan(0.5);
    expect(Math.atan2(p.y, p.x)).toBeLessThan(Math.PI / 4 + 0.01);
    expect(Math.hypot(p.speed, p.side)).toBeLessThanOrEqual(WALK.jog + 1e-9);
  });

  it("turns by `turnBy` radians at once, as a finger drags the view round, whatever the frame's length", () => {
    const p = stepPerson(standAt(open, 2, 3, 0.5), { turn: 0, walk: 0, turnBy: -0.3 }, 1 / 60, open);
    expect(p.yaw).toBeCloseTo(0.2, 9);
    expect([p.x, p.y]).toEqual([2, 3]);
    expect(stepPerson(standAt(open, 2, 3, 0.5), { turn: 0, walk: 0, turnBy: -0.3 }, 0.1, open).yaw).toBeCloseTo(0.2, 9);
  });

  it("looks up and down by `pitchBy`, no further than WALK.lookUp either way", () => {
    const up = stepPerson(standAt(open, 0, 0, 0), { turn: 0, walk: 0, pitchBy: 0.4 }, 1 / 60, open);
    expect(up.pitch).toBeCloseTo(0.4, 9);
    expect(stepPerson(up, { turn: 0, walk: 0, pitchBy: 5 }, 1 / 60, open).pitch).toBe(WALK.lookUp);
    expect(stepPerson(up, { turn: 0, walk: 0, pitchBy: -9 }, 1 / 60, open).pitch).toBe(-WALK.lookUp);
    // Looking up or down they still walk along the ground, the way they face.
    const walked = after({ ...up, pitch: 1 }, forwards, 1, open);
    expect(walked.z).toBe(0);
    expect(walked.x).toBeGreaterThan(3);
  });

  it("stepping sideways into the tyre wall, stops against it as walking into it does", () => {
    // Facing +x at (0, 40) on the first 8's place, the wall is off to their left (+y).
    const p = after(standAt(figureEight, 0, 40, 0), { turn: 0, walk: 0, side: 1 }, 10, figureEight);
    expect(pastBarrier(figureEight, p.x, p.y + WALK.body).depth).toBeLessThan(0.02);
  });
});
