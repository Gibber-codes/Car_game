import { describe, expect, it } from "vitest";
import { bumpers, figureEight, junctionMarks, type Place } from "../src/parts/map/place";
import tuning from "../src/tuning.json";
import { makeCarView } from "../src/parts/car/carView";
import { theCars } from "../src/parts/car/cars";
import { pathFacts, planOf } from "../src/parts/map/plan";

/** How many times `needle` turns up in `hay`. */
const count = (hay: string, needle: string) => hay.split(needle).length - 1;

describe("the track from above", () => {
  it("draws every path in the place, road and centreline", () => {
    const svg = planOf(figureEight);
    for (const path of figureEight.paths) {
      expect(count(svg, `data-road="${path.name}"`), path.name).toBe(1);
      expect(count(svg, `data-centre="${path.name}"`), path.name).toBe(1);
    }
  });

  it("draws a curb and a grass edge only where a path has them", () => {
    const svg = planOf(figureEight);
    for (const path of figureEight.paths) {
      expect(count(svg, `data-curb="${path.name}"`), path.name).toBe(path.curb > 0 ? 1 : 0);
      expect(count(svg, `data-grass="${path.name}"`), path.name).toBe(path.grass > 0 ? 1 : 0);
    }
  });

  it("draws each road its own width, in metres", () => {
    const svg = planOf(figureEight);
    for (const path of figureEight.paths) expect(svg).toMatch(new RegExp(`data-road="${path.name}"[^>]*stroke-width="${path.width}"`));
  });

  it("draws the tyre wall and the grass inside it, labelled with its size in metres", () => {
    const { wall } = figureEight;
    const svg = planOf(figureEight);
    expect(svg).toContain(`data-wall`);
    expect(svg).toContain(`data-ground="grass"`);
    expect(svg).toContain(`${2 * wall!.rx} m`);
    expect(svg).toContain(`${2 * wall!.ry} m`);
  });

  it("draws the bumpers and a yellow dashed line for each junction, and no concrete apron", () => {
    const svg = planOf(figureEight);
    expect(svg).not.toContain(`data-apron`);
    expect(svg.match(/data-bumper /g)?.length).toBe(bumpers(figureEight).length);
    expect(svg.match(/data-junction /g)?.length).toBe(junctionMarks(figureEight).length);
  });

  it("changes when the track does: a new path is drawn and a place with no wall has none", () => {
    const place: Place = {
      ...figureEight,
      wall: undefined,
      paths: [...figureEight.paths, { name: "new bit", points: [[0, 0], [10, 0], [20, 5]], closed: false, width: 6, curb: 0, grass: 0 }],
    };
    const svg = planOf(place);
    expect(svg).toContain(`data-road="new bit"`);
    expect(svg).not.toContain("data-wall");
  });

  it("gives each path's width, curb, grass and length in metres", () => {
    const facts = pathFacts(figureEight);
    expect(facts.map((f) => f.name)).toEqual(figureEight.paths.map((p) => p.name));
    const eight = facts[0]!;
    expect(eight.width).toBe(18);
    // Two loops of 35 m and the straights between: well over 400 m round.
    expect(eight.length).toBeGreaterThan(400);
    expect(eight.length).toBeLessThan(700);
  });
});

describe("the car to look at", () => {
  it("is the game's car, with four wheels", () => {
    const view = makeCarView(tuning.car);
    expect(Object.keys(view.wheels).sort()).toEqual(["frontLeft", "frontRight", "rearLeft", "rearRight"]);
    expect(view.scene.getObjectById(view.car.id)).toBe(view.car);
  });

  it("steers its front wheels to full lock and never the rears", () => {
    const view = makeCarView(tuning.car);
    view.steer(1);
    const lock = (tuning.car.steerLockDeg * Math.PI) / 180;
    expect(view.wheels.frontLeft.pivot.rotation.y).toBeCloseTo(lock);
    expect(view.wheels.frontRight.pivot.rotation.y).toBeCloseTo(lock);
    expect(view.wheels.rearLeft.pivot.rotation.y).toBe(0);
    view.steer(-0.5);
    expect(view.wheels.frontLeft.pivot.rotation.y).toBeCloseTo(-lock / 2);
  });

  it("spins all four wheels forward at a road speed", () => {
    const view = makeCarView(tuning.car);
    view.roll(10, 0.01);
    for (const w of Object.values(view.wheels)) expect(w.spinner.rotation.z).toBeCloseTo((-10 / tuning.car.wheelRadius) * 0.01);
  });

  it("shows another of the game's cars when one is picked: in place of the first, by its own measurements, the camera where it was", () => {
    const view = makeCarView(tuning.car);
    const first = view.car;
    view.orbit(0.5, 0.1);
    const camera = view.camera.position.clone();
    const pickup = theCars.find((c) => c.id === "pickup")!;
    view.change(pickup.tuning.car, pickup.look);
    expect(view.car).not.toBe(first);
    expect(view.scene.getObjectById(first.id)).toBeUndefined();
    expect(view.scene.getObjectById(view.car.id)).toBe(view.car);
    expect(view.camera.position.distanceTo(camera)).toBe(0);
    // The Pickup, from src/cars.json: 3.2 m between its axles, 42° of lock, wheels 0.38 m in radius.
    expect(view.wheels.frontLeft.pivot.position.x - view.wheels.rearLeft.pivot.position.x).toBeCloseTo(3.2, 6);
    view.steer(1);
    expect(view.wheels.frontLeft.pivot.rotation.y).toBeCloseTo((42 * Math.PI) / 180);
    view.roll(10, 0.01);
    expect(view.wheels.rearRight.spinner.rotation.z).toBeCloseTo((-10 / 0.38) * 0.01);
  });

  it("turns round the car when spun by a finger, and tilts no further than straight down", () => {
    const view = makeCarView(tuning.car);
    const before = view.camera.position.clone();
    view.orbit(0.5, 0);
    expect(view.camera.position.distanceTo(before)).toBeGreaterThan(0.5);
    view.orbit(0, 10);
    expect(view.camera.position.y).toBeGreaterThan(0);
  });
});
