import { describe, expect, it } from "vitest";
import { LOOK, lookOf, STICK, stickOf } from "../src/parts/hud/stick";

// The joystick and the look pad on foot (first person, 2026-12-11): a finger on the left walks, one on the right looks.
describe("the joystick", () => {
  const r = STICK.radius;
  it("pushed up walks forwards, down backwards, right steps right and left steps left", () => {
    expect(stickOf(0, -r)).toMatchObject({ walk: 1, side: 0 });
    expect(stickOf(0, r)).toMatchObject({ walk: -1, side: 0 });
    // +1 is to the Player's left, as the map's +y is.
    expect(stickOf(r, 0)).toMatchObject({ walk: 0, side: -1 });
    expect(stickOf(-r, 0)).toMatchObject({ walk: 0, side: 1 });
  });

  it("does nothing inside its dead middle, then grows from 0 at its edge to 1 at the rim", () => {
    expect(stickOf(0, -r * STICK.dead * 0.9)).toMatchObject({ walk: 0, side: 0 });
    expect(stickOf(0, -r * STICK.dead).walk).toBeCloseTo(0, 9);
    expect(stickOf(0, -r * (STICK.dead + 1) / 2).walk).toBeCloseTo(0.5, 9);
  });

  it("past the rim is the rim: the push is never more than 1, and the knob stays on the rim", () => {
    const far = stickOf(3 * r, -4 * r);
    expect(Math.hypot(far.walk, far.side)).toBeCloseTo(1, 9);
    expect(far.walk).toBeCloseTo(0.8, 9);
    expect(far.side).toBeCloseTo(-0.6, 9);
    expect(Math.hypot(far.knob.x, far.knob.y)).toBeCloseTo(r, 9);
    expect(stickOf(5, 7).knob).toEqual({ x: 5, y: 7 });
  });
});

describe("the look pad", () => {
  it("a drag to the right turns the view right, up looks up, by LOOK.perPx radians a pixel", () => {
    const right = lookOf(100, 0);
    expect(right.turnBy).toBeCloseTo(-100 * LOOK.perPx, 9);
    expect(right.pitchBy).toBeCloseTo(0, 9);
    const up = lookOf(0, -50);
    expect(up.pitchBy).toBeCloseTo(50 * LOOK.perPx, 9);
  });

  it("a drag across most of a phone's width turns the view about half way round", () => {
    expect(Math.abs(lookOf(-450, 0).turnBy)).toBeGreaterThan(Math.PI * 0.4);
    expect(Math.abs(lookOf(-450, 0).turnBy)).toBeLessThan(Math.PI * 0.8);
  });
});
