import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { drivingPad } from "../src/place";
import type { Snapshot } from "../src/sim";
import { createScene } from "../src/view/scene";

const at = (x: number, y: number, yaw: number): Snapshot => ({
  position: { x, y },
  yaw,
  yawRate: 0,
  speed: 10,
  drawn: { x, y, yaw },
});

/** Where a point lands across the screen: -1 the left edge, +1 the right. */
const screenX = (view: ReturnType<typeof createScene>, p: Vector3) => p.clone().project(view.camera).x;

describe("the 3D view", () => {
  it("a Cone ahead and to the car's left is drawn on the left of the screen", () => {
    const view = createScene({ ...drivingPad, cones: [{ x: 15, y: 3 }] }, 16 / 9);
    view.update(at(0, 0, 0), 0);
    const cone = view.cones[0]!.getWorldPosition(new Vector3());
    expect(screenX(view, cone)).toBeLessThan(-0.05);
  });

  it("a car turning left is drawn with its nose swinging to the left", () => {
    const view = createScene(drivingPad, 16 / 9);
    view.update(at(0, 0, 0), 0);
    view.update(at(0, 0, 0.4), 1 / 60);
    const nose = view.car.localToWorld(new Vector3(2, 0, 0));
    expect(screenX(view, nose)).toBeLessThan(-0.02);
  });

  it("the Chase cam turns the short way when the car's heading wraps past half a turn", () => {
    const view = createScene(drivingPad, 16 / 9);
    view.update(at(0, 0, 3.1), 0);
    const before = view.camera.position.clone();
    view.update(at(0, 0, -3.1), 1 / 60);
    expect(view.camera.position.distanceTo(before)).toBeLessThan(0.5);
  });
});
