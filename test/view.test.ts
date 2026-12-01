import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { driftPad } from "../src/place";
import { createSim, readSim } from "../src/sim";
import tuning from "../src/tuning.json";
import { createScene } from "../src/view/scene";

/** A real snapshot of a car standing at (x, y) facing yaw. */
const at = (x: number, y: number, yaw: number) => readSim(createSim(tuning, driftPad, { x, y, yaw, speed: 10 }));

/** Where a point lands across the screen: -1 the left edge, +1 the right. It must be in front of the camera and on screen. */
const screenX = (view: ReturnType<typeof createScene>, p: Vector3) => {
  const ndc = p.clone().project(view.camera);
  expect(Math.abs(ndc.x), "on screen across").toBeLessThan(1);
  expect(Math.abs(ndc.y), "on screen up and down").toBeLessThan(1);
  expect(Math.abs(ndc.z), "in front of the camera").toBeLessThan(1);
  return ndc.x;
};

describe("the 3D view", () => {
  it("a Cone ahead and to the car's left is drawn on the left of the screen", () => {
    const view = createScene({ ...driftPad, cones: [{ x: 15, y: 3 }] }, 16 / 9);
    view.update(at(0, 0, 0), 0);
    const cone = view.cones[0]!.getWorldPosition(new Vector3());
    expect(screenX(view, cone)).toBeLessThan(-0.05);
  });

  it("a car turning left is drawn with its nose swinging to the left", () => {
    const view = createScene(driftPad, 16 / 9);
    view.update(at(0, 0, 0), 0);
    view.update(at(0, 0, 0.4), 1 / 60);
    const nose = view.car.localToWorld(new Vector3(2, 0, 0));
    expect(screenX(view, nose)).toBeLessThan(-0.02);
  });

  it("the Chase cam turns the short way when the car's heading wraps past half a turn", () => {
    const view = createScene(driftPad, 16 / 9);
    view.update(at(0, 0, 3.1), 0);
    const before = view.camera.position.clone();
    view.update(at(0, 0, -3.1), 1 / 60);
    expect(view.camera.position.distanceTo(before)).toBeLessThan(0.5);
  });
});
