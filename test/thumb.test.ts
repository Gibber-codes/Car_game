import { describe, expect, it } from "vitest";
import { bandAt, BRAKE, brakeAt, fillAt, FLICK, flickOf, gasOf, HAND_REVS, pick, REACH, THIRDS, type Box, type Sample } from "../src/parts/hud/thumb";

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

describe("the Throttle the right pad sends", () => {
  it("is full with a thumb on the Throttle, as W is on the keys, and nothing with none", () => {
    expect(gasOf({ throttle: true, handbrake: false })).toBe(1);
    expect(gasOf({ throttle: false, handbrake: false })).toBe(0);
  });

  it("is a light one on the Handbrake, only to keep the engine revving while the clutch is out", () => {
    expect(HAND_REVS).toBe(0.35);
    expect(gasOf({ throttle: false, handbrake: true })).toBe(0.35);
  });

  it("stays under half on the Handbrake, where the Driver reads a light Throttle and holds the revs", () => {
    expect(HAND_REVS).toBeGreaterThan(0);
    expect(HAND_REVS).toBeLessThan(0.5);
  });

  it("stays full when a second finger pulls the Handbrake with the Throttle still held", () => {
    expect(gasOf({ throttle: true, handbrake: true })).toBe(1);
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

  it("is Light, Firm and Hard by thirds of its height, the nearest band held for a thumb just off it", () => {
    expect(bandAt(brake, 350)).toBe("low");
    expect(bandAt(brake, 210)).toBe("mid");
    expect(bandAt(brake, 70)).toBe("high");
    expect(bandAt(brake, 30)).toBe("high");
  });

  it("follows its lines where they are dragged, each a share of its height from the bottom", () => {
    const lines = { low: 50, mid: 90 };
    // 300 px tall, from 360 up to 60: Light runs up to 210, Firm to 90, Hard above.
    expect(bandAt(brake, 220, lines)).toBe("low");
    expect(bandAt(brake, 200, lines)).toBe("mid");
    expect(bandAt(brake, 80, lines)).toBe("high");
    expect(brakeAt(brake, 150, lines)).toBe(BRAKE.mid);
  });

  it("fills up to its band's line, and to the top on Hard", () => {
    expect(fillAt("mid", { low: 50, mid: 90 })).toBe("90%");
    expect(fillAt("low", THIRDS)).toBe("33.33%");
    expect(fillAt("high", THIRDS)).toBe("100%");
  });
});
