import { describe, expect, it } from "vitest";
import { playsOnKeys } from "../src/parts/hud/device";
import { LOOK, lookOf, MOUSE, mouseLookOf } from "../src/parts/hud/stick";

/** A browser whose media queries answer yes to these. */
const browser = (...yes: string[]) => (q: string) => yes.includes(q);

// On a computer the game plays on the keys and the mouse (Gabriel, 2026-12-17); on a phone, by touch.
describe("keys or touch", () => {
  it("a computer, with a mouse and no touch screen, plays on the keys", () => {
    expect(playsOnKeys(browser("(any-pointer: fine)"))).toBe(true);
  });

  it("a phone, and a touch laptop with a mouse too, keep the Pads", () => {
    expect(playsOnKeys(browser("(any-pointer: coarse)"))).toBe(false);
    expect(playsOnKeys(browser("(any-pointer: fine)", "(any-pointer: coarse)"))).toBe(false);
    // A browser that answers neither is taken for a phone, the game's first home.
    expect(playsOnKeys(browser())).toBe(false);
  });
});

describe("the mouse look on foot", () => {
  it("turns the way a finger's drag does, right turns right and up looks up, but finer per pixel", () => {
    expect(mouseLookOf(100, 0).turnBy).toBeLessThan(0);
    expect(mouseLookOf(0, -100).pitchBy).toBeGreaterThan(0);
    expect(Math.sign(mouseLookOf(37, -12).turnBy)).toBe(Math.sign(lookOf(37, -12).turnBy));
    expect(MOUSE.perPx).toBeLessThan(LOOK.perPx);
    expect(mouseLookOf(0, 0)).toEqual({ turnBy: 0, pitchBy: 0 });
  });
});
