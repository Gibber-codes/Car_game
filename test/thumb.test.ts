import { describe, expect, it } from "vitest";
import { bandAt, BRAKE, brakeAt, fillAt, FLICK, flickOf, GAS, gasAt, pick, REACH, STEER, steerAt, THIRDS, type Box, type Sample } from "../src/parts/hud/thumb";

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
  const throttle = { top: 100, bottom: 400 };

  it("is Low on its bottom third, for driving", () => {
    expect(bandAt(throttle, 390)).toBe("low");
    expect(gasAt(throttle, 320)).toBe(GAS.low);
  });

  it("is Mid on its middle third, for drifting", () => {
    expect(bandAt(throttle, 250)).toBe("mid");
    expect(gasAt(throttle, 220)).toBe(GAS.mid);
  });

  it("is High on its top third, for burnouts, so a thumb slid down from the Clutch kick lands there", () => {
    expect(bandAt(throttle, 110)).toBe("high");
    expect(gasAt(throttle, 190)).toBe(GAS.high);
  });

  it("rises band by band, and holds the nearest band for a thumb just off it", () => {
    expect(GAS.low).toBeLessThan(GAS.mid);
    expect(GAS.mid).toBeLessThan(GAS.high);
    expect(gasAt(throttle, 430)).toBe(GAS.low);
    expect(gasAt(throttle, 70)).toBe(GAS.high);
  });

  it("follows its lines where they are dragged, each a share of its height from the bottom", () => {
    const lines = { low: 50, mid: 90 };
    // 300 px tall: Low runs up to 250, Mid to 130, High above.
    expect(bandAt(throttle, 260, lines)).toBe("low");
    expect(bandAt(throttle, 240, lines)).toBe("mid");
    expect(bandAt(throttle, 120, lines)).toBe("high");
    expect(gasAt(throttle, 200, lines)).toBe(GAS.mid);
    expect(fillAt("mid", lines)).toBe("90%");
    expect(fillAt("low", THIRDS)).toBe("33.33%");
  });
});

describe("steering, a slider across ◀ and ▶", () => {
  const [left, right] = [hands[0]!, hands[1]!];
  // ◀'s outer edge to ▶'s: 14 to 278, the middle at 146, each half 132 px.
  const at = (share: number) => 146 - share * 132;

  it("is full left at ◀'s outer edge and full right at ▶'s, reached a little before them", () => {
    expect(steerAt(left, right, 14)).toBe(1);
    expect(steerAt(left, right, at(STEER.full))).toBe(1);
    expect(steerAt(left, right, 278)).toBe(-1);
    expect(steerAt(left, right, 300)).toBe(-1);
  });

  it("is straight in the middle, and turns more the further out the thumb slides", () => {
    expect(steerAt(left, right, 146)).toBe(0);
    expect(steerAt(left, right, at(STEER.straight))).toBe(0);
    const a = steerAt(left, right, at(0.3)), b = steerAt(left, right, at(0.6));
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(b).toBeLessThan(1);
    expect(steerAt(left, right, 146 + 0.6 * 132)).toBeCloseTo(-b);
  });

  it("follows the buttons wherever they are", () => {
    expect(steerAt({ left: 700, right: 760 }, { left: 760, right: 820 }, 700)).toBe(1);
    expect(steerAt({ left: 700, right: 760 }, { left: 760, right: 820 }, 820)).toBe(-1);
  });
});

describe("how hard the Brake presses", () => {
  const brake = { top: 60, bottom: 360 };

  it("has three levels, harder the higher the thumb", () => {
    expect(brakeAt(brake, 350)).toBe(BRAKE.low);
    expect(brakeAt(brake, 210)).toBe(BRAKE.mid);
    expect(brakeAt(brake, 70)).toBe(BRAKE.high);
    expect(BRAKE.low).toBeLessThan(BRAKE.mid);
    expect(BRAKE.high).toBe(1);
  });

  it("is Light just below it, where a thumb slid up from the steering comes on", () => {
    expect(brakeAt(brake, 380)).toBe(BRAKE.low);
  });

  it("is past half from Firm up, so a held Brake still reverses at a standstill", () => {
    expect(BRAKE.mid).toBeGreaterThan(0.5);
  });
});
