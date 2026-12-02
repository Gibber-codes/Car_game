import { describe, expect, it } from "vitest";
import { FLICK, flickOf, GAS, gasAt, pick, REACH, type Box, type Sample } from "../src/parts/hud/thumb";

// The hands' side on a phone held sideways: ◀ and ▶ at the bottom, the Handbrake across both above.
const hands: Box[] = [
  { id: "left", left: 14, top: 250, right: 140, bottom: 380 },
  { id: "right", left: 152, top: 250, right: 278, bottom: 380 },
  { id: "handbrake", left: 14, top: 180, right: 278, bottom: 240 },
];

describe("the button under a thumb", () => {
  it("is the one it is on", () => {
    expect(pick(hands, 60, 300)).toBe("left");
    expect(pick(hands, 200, 300)).toBe("right");
    expect(pick(hands, 150, 200)).toBe("handbrake");
  });

  it("in a gap, is the nearest, so a slide from ◀ to ▶ never lets go between them", () => {
    expect(pick(hands, 144, 300)).toBe("left");
    expect(pick(hands, 148, 300)).toBe("right");
    expect(pick(hands, 100, 244)).toBe("handbrake");
    expect(pick(hands, 100, 247)).toBe("left");
  });

  it("just off the edge still counts, but a thumb slid well away holds nothing", () => {
    expect(pick(hands, 300, 300)).toBe("right");
    expect(pick(hands, 278 + REACH + 1, 300)).toBeNull();
    expect(pick(hands, 150, 180 - REACH - 1)).toBeNull();
  });
});

const path = (...points: [number, number, number][]): Sample[] => points.map(([x, y, t]) => ({ x, y, t }));

describe("a Gear flick, read as the thumb lifts", () => {
  it("is a quick move up or down", () => {
    expect(flickOf(path([100, 300, 0], [100, 300 - FLICK.px, FLICK.ms / 2]))).toBe("up");
    expect(flickOf(path([100, 300, 0], [102, 300 + FLICK.px, FLICK.ms / 2]))).toBe("down");
  });

  it("is never a slow slide, however far, so sliding up onto the Handbrake never shifts", () => {
    // 100 px up over a second, reported every 16 ms as a phone does.
    const slow = Array.from({ length: 63 }, (_, i): [number, number, number] => [100, 300 - i * 1.6, i * 16]);
    expect(flickOf(path(...slow))).toBeNull();
  });

  it("is never a short twitch", () => {
    expect(flickOf(path([100, 300, 0], [100, 300 - FLICK.px / 2, 30]))).toBeNull();
  });

  it("is never a move that is not clearly up or down, so steering never shifts", () => {
    expect(flickOf(path([100, 300, 0], [100 + FLICK.px, 300 - FLICK.px, 50]))).toBeNull();
  });

  it("counts only the latest moments of a long touch", () => {
    // Held still for a second, then flicked up.
    expect(flickOf(path([100, 300, 0], [100, 300, 1000], [100, 300 - FLICK.px, 1000 + FLICK.ms / 2]))).toBe("up");
  });

  it("knows a thumb stayed put until its next move, however late that is reported", () => {
    // Down, then one late move up and the lift: it went up just before the lift, so it was a flick.
    expect(flickOf(path([100, 300, 0], [100, 240, 200], [100, 240, 205]))).toBe("up");
  });
});

describe("how far the Throttle opens", () => {
  const throttle = { top: 100, bottom: 300 };

  it("is full anywhere on its top half, as a plain press was", () => {
    expect(gasAt(throttle, 100)).toBe(1);
    expect(gasAt(throttle, 200)).toBe(1);
    expect(gasAt(throttle, 300 - 200 * GAS.fullFrom)).toBeCloseTo(1);
  });

  it("eases down as the thumb slides toward its bottom edge, never to nothing while held", () => {
    const high = gasAt(throttle, 230);
    const low = gasAt(throttle, 280);
    expect(high).toBeLessThan(1);
    expect(low).toBeLessThan(high);
    expect(gasAt(throttle, 300)).toBe(GAS.least);
    expect(gasAt(throttle, 330)).toBe(GAS.least);
  });
});
