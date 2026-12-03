import { describe, expect, it } from "vitest";
import saved from "../src/parts/hud/screenLayout.json";
import { THIRDS } from "../src/parts/hud/thumb";
import {
  DEFAULT_LAYOUT,
  corners,
  dividers,
  dividerMoved,
  filled,
  bandLines,
  bandMoved,
  bandsFitted,
  putBack,
  padDividers,
  padMoved,
  padSized,
  padOf,
  SIDES,
  sizedInPad,
  dragged,
  layoutCss,
  layoutText,
  overlaps,
  parseLayout,
  PART_IDS,
  rulers,
  shown,
  SMALLEST,
  stick,
  type Place,
  type ScreenLayout,
} from "../src/parts/hud/screenLayout";

/** A place in px on the reference phone, 844 × 390, rounded. */
const px = (p: Place) => ({ x: Math.round((p.x * 844) / 100), y: Math.round((p.y * 390) / 100), w: Math.round((p.w * 844) / 100), h: Math.round((p.h * 390) / 100) });
const right = (p: Place) => p.x + p.w;
const copy = (l: ScreenLayout): ScreenLayout => JSON.parse(JSON.stringify(l));

describe("the Screen layout's places", () => {
  it("start as each side's outer 36% of the screen, 14 px from its edges, its sections touching as one pad", () => {
    expect(px(DEFAULT_LAYOUT.steerLeft)).toEqual({ x: 14, y: 253, w: 145, h: 123 });
    expect(px(DEFAULT_LAYOUT.steerRight)).toMatchObject({ x: 159, y: 253, w: 145 });
    expect(px(DEFAULT_LAYOUT.throttle)).toMatchObject({ x: 682, w: 148 });
    expect(px(DEFAULT_LAYOUT.hands)).toMatchObject({ x: 14, y: 56, w: 290 });
    expect(overlaps(DEFAULT_LAYOUT)).toEqual([]);
  });

  it("are the game's: the saved file is read whole", () => {
    expect(Object.keys(parseLayout(saved)).sort()).toEqual([...PART_IDS, "bands"].sort());
  });

  it("are read back from their own text, and a part's other keys are dropped", () => {
    expect(parseLayout(JSON.parse(layoutText(DEFAULT_LAYOUT)))).toEqual(DEFAULT_LAYOUT);
    const extra = { ...copy(DEFAULT_LAYOUT), pause: { ...DEFAULT_LAYOUT.pause, colour: "red" } };
    expect(parseLayout(extra).pause).toEqual(DEFAULT_LAYOUT.pause);
  });

  it("put the pause button in place of the top row in a file saved before the pause menu, dropping Reset car, Settings and Record", () => {
    const { pause: _, ...before } = copy(DEFAULT_LAYOUT);
    const old = { ...before, reset: { x: 3, y: 2, w: 11.85, h: 10.77 }, settings: { x: 15, y: 2, w: 11, h: 10.77 }, record: { x: 27, y: 2, w: 10, h: 10.77 } };
    const out = parseLayout(old);
    expect(out.pause).toEqual({ ...DEFAULT_LAYOUT.pause, x: 3, y: 2 });
    expect(Object.keys(out)).not.toContain("reset");
  });

  it("start the pause button at the top left, big enough for a thumb", () => {
    expect(px(DEFAULT_LAYOUT.pause)).toMatchObject({ x: 14, y: 12 });
    expect(DEFAULT_LAYOUT.pause.w).toBeGreaterThanOrEqual(SMALLEST.w);
  });

  it("refuse a file missing a part, with a place not a number, off the screen, or too small for a thumb", () => {
    const { kick, ...noKick } = copy(DEFAULT_LAYOUT);
    expect(() => parseLayout(noKick)).toThrow(/kick/);
    expect(() => parseLayout({ ...copy(DEFAULT_LAYOUT), kick: { ...kick, x: "4" } })).toThrow(/kick/);
    expect(() => parseLayout({ ...copy(DEFAULT_LAYOUT), kick: { ...kick, x: 90 } })).toThrow(/kick/);
    expect(() => parseLayout({ ...copy(DEFAULT_LAYOUT), kick: { ...kick, h: SMALLEST.h - 1 } })).toThrow(/kick/);
    expect(() => parseLayout(null)).toThrow();
  });
});

describe("Mirror", () => {
  const m = shown(DEFAULT_LAYOUT, true);

  it("moves the thumbs' areas to the other half, ◀ still left of ▶, and leaves the top row", () => {
    for (const id of ["steerLeft", "steerRight", "hands"] as const) expect(m[id].x, id).toBeGreaterThanOrEqual(50);
    for (const id of ["throttle", "kick", "feet"] as const) expect(right(m[id]), id).toBeLessThanOrEqual(50);
    expect(m.steerLeft.x).toBeLessThan(m.steerRight.x);
    expect(px(m.steerRight)).toMatchObject({ x: 685, w: 145 });
    expect(m.pause).toEqual(DEFAULT_LAYOUT.pause);
  });

  it("undoes itself, so a change made on the mirrored screen maps back", () => {
    expect(shown(m, true)).toEqual(DEFAULT_LAYOUT);
    expect(shown(DEFAULT_LAYOUT, false)).toEqual(DEFAULT_LAYOUT);
  });
});

describe("the layout's CSS", () => {
  it("places every part, and again under Mirror, as shares of the screen inside its safe area", () => {
    const css = layoutCss(DEFAULT_LAYOUT);
    for (const sel of [".steer.left", ".steer.right", ".slot-hands", ".slot-feet", ".throttle", ".kick", ".pause-btn"]) {
      expect(css).toContain(`.btn${sel} {`);
      expect(css).toContain(`.mirror .btn${sel} {`);
    }
    expect(css).toContain("left: calc(var(--safe-l) + (100% - var(--safe-l) - var(--safe-r)) * 0.0166)");
  });
});

describe("dragging a part", () => {
  const p: Place = { x: 10, y: 10, w: 20, h: 20 };

  it("moves it whole, kept on the screen", () => {
    expect(dragged(p, "move", 5, -3)).toEqual({ x: 15, y: 7, w: 20, h: 20 });
    expect(dragged(p, "move", 200, 200)).toEqual({ x: 80, y: 80, w: 20, h: 20 });
    expect(dragged(p, "move", -50, -50)).toEqual({ x: 0, y: 0, w: 20, h: 20 });
  });

  it("resizes by an edge or a corner, the other edges staying put", () => {
    expect(dragged(p, "w", -4, 99)).toEqual({ x: 6, y: 10, w: 24, h: 20 });
    expect(dragged(p, "se", 5, 6)).toEqual({ x: 10, y: 10, w: 25, h: 26 });
    expect(dragged(p, "n", 0, 30)).toEqual({ x: 10, y: 30 - SMALLEST.h, w: 20, h: SMALLEST.h });
    expect(dragged(p, "e", 500, 0)).toEqual({ x: 10, y: 10, w: 90, h: 20 });
  });

  it("sticks a moved edge to another part's edge within reach", () => {
    const other: Place = { x: 40, y: 50, w: 10, h: 10 };
    expect(stick({ x: 10.6, y: 10, w: 29, h: 20 }, "move", [other], 1)).toMatchObject({ x: 11, w: 29 });
    expect(stick({ x: 10, y: 10, w: 29.4, h: 20 }, "e", [other], 1)).toMatchObject({ x: 10, w: 30 });
    expect(stick({ x: 10, y: 10, w: 25, h: 20 }, "e", [other], 1)).toMatchObject({ w: 25 });
  });

  it("tells which parts overlap", () => {
    const l = copy(DEFAULT_LAYOUT);
    l.throttle = { ...l.feet };
    expect(overlaps(l)).toEqual([["feet", "throttle"]]);
  });
});

describe("the pads", () => {
  it("each go round one thumb's sections", () => {
    expect(padOf(DEFAULT_LAYOUT, SIDES.hands)).toEqual({ x: 1.66, y: 14.36, w: 34.34, h: 82.05 });
    expect(padOf(DEFAULT_LAYOUT, SIDES.feet)).toEqual({ x: 64, y: 14.36, w: 34.35, h: 82.05 });
  });

  it("are split by a dotted line wherever two sections meet, drawn once", () => {
    expect(dividers(DEFAULT_LAYOUT, "hands")).toEqual({ top: false, left: false });
    expect(dividers(DEFAULT_LAYOUT, "steerLeft")).toEqual({ top: true, left: false });
    expect(dividers(DEFAULT_LAYOUT, "steerRight")).toEqual({ top: true, left: true });
    expect(dividers(DEFAULT_LAYOUT, "feet")).toEqual({ top: false, left: false });
    expect(dividers(DEFAULT_LAYOUT, "kick")).toEqual({ top: false, left: true });
    expect(dividers(DEFAULT_LAYOUT, "throttle")).toEqual({ top: true, left: true });
  });

  it("round only the sections' corners that are the pad's own", () => {
    expect(corners(DEFAULT_LAYOUT, "hands")).toEqual([true, true, false, false]);
    expect(corners(DEFAULT_LAYOUT, "steerLeft")).toEqual([false, false, false, true]);
    expect(corners(DEFAULT_LAYOUT, "throttle")).toEqual([false, false, true, false]);
    expect(corners(shown(DEFAULT_LAYOUT, true), "throttle")).toEqual([false, false, false, true]);
  });

  it("never draw a line between sections of different thumbs, or far apart", () => {
    const apart = { ...DEFAULT_LAYOUT, steerRight: { ...DEFAULT_LAYOUT.steerRight, x: 30 } };
    expect(dividers(apart, "steerRight").left).toBe(false);
    expect(dividers(DEFAULT_LAYOUT, "pause")).toEqual({ top: false, left: false });
  });

  it("follow Mirror, the lines too", () => {
    const m = shown(DEFAULT_LAYOUT, true);
    expect(padOf(m, SIDES.hands).x).toBeCloseTo(100 - 1.66 - 34.34);
    expect(dividers(m, "feet")).toEqual({ top: false, left: true });
    expect(layoutCss(DEFAULT_LAYOUT)).toContain(".mirror .pad-hands");
  });
});

describe("a Pad as one object", () => {
  const L = DEFAULT_LAYOUT;

  it("moves whole, its Sections with it, kept on the screen", () => {
    const out = padMoved(L, "feet", -10, 50);
    expect(out.throttle.x).toBeCloseTo(L.throttle.x - 10);
    expect(out.kick.x - out.feet.x).toBeCloseTo(L.kick.x - L.feet.x);
    expect(padOf(out, SIDES.feet).y + padOf(out, SIDES.feet).h).toBeCloseTo(100);
    expect(out.steerLeft).toEqual(L.steerLeft);
  });

  it("sizes by its rim, every Section keeping its share of it", () => {
    const pad = padOf(L, SIDES.hands);
    const out = padSized(L, "hands", { ...pad, w: pad.w / 2 });
    expect(out.steerLeft.w).toBeCloseTo(L.steerLeft.w / 2, 1);
    expect(out.steerRight.x).toBeCloseTo(pad.x + (L.steerRight.x - pad.x) / 2, 1);
    expect(padOf(out, SIDES.hands).w).toBeCloseTo(pad.w / 2, 1);
  });

  it("refuses a size that leaves a Section smaller than a thumb", () => {
    const pad = padOf(L, SIDES.feet);
    expect(padSized(L, "feet", { ...pad, h: 20 })).toEqual(L);
  });

  it("is saved with each Section as a share of its Pad, and read back as it was", () => {
    const file = JSON.parse(layoutText(L));
    expect(file.pads.hands.place).toEqual(padOf(L, SIDES.hands));
    expect(file.pads.feet.sections.feet).toEqual({ x: 0, y: 0, w: expect.closeTo(48.97, 2), h: 100 });
    expect(parseLayout(file)).toEqual(L);
  });

  it("carries its Sections when its place is changed by hand in the file", () => {
    const file = JSON.parse(layoutText(L));
    file.pads.feet.place.x -= 10;
    expect(parseLayout(file).throttle.x).toBeCloseTo(L.throttle.x - 10);
  });

  it("refuses a file whose Section leaves its Pad", () => {
    const file = JSON.parse(layoutText(L));
    file.pads.feet.sections.kick.x = 80;
    expect(() => parseLayout(file)).toThrow(/kick/);
  });

  it("refuses a Section placed at the top of a file that has Pads, rather than lose it", () => {
    const file = { ...JSON.parse(layoutText(L)), throttle: { x: 70, y: 30, w: 17, h: 60 } };
    expect(() => parseLayout(file)).toThrow(/throttle.*pads/);
  });
});

describe("a Divider", () => {
  const L = DEFAULT_LAYOUT;
  const level = (l: ScreenLayout, side: "hands" | "feet") => padDividers(l, side).find((d) => d.axis === "y")!;
  const upright = (l: ScreenLayout, side: "hands" | "feet") => padDividers(l, side).find((d) => d.axis === "x")!;

  it("is each line where a Pad's Sections meet, one line however many Sections it runs past", () => {
    expect(padDividers(L, "hands")).toEqual([{ side: "hands", axis: "y", at: 64.87, from: 1.66, to: 36 }]);
    expect(padDividers(L, "feet")).toEqual([
      { side: "feet", axis: "x", at: 80.82, from: 14.36, to: 96.41 },
      { side: "feet", axis: "y", at: 32.36, from: 80.82, to: 98.35 },
    ]);
  });

  it("is never the line between ◀ and ▶: that one is locked in the middle", () => {
    for (const m of [false, true]) expect(padDividers(shown(L, m), "hands").filter((d) => d.axis === "x")).toEqual([]);
  });

  it("dragged, grows the Sections one side and shrinks the other, the Pad staying put", () => {
    const out = dividerMoved(L, level(L, "hands"), 50);
    expect(out.hands.h).toBeCloseTo(50 - L.hands.y);
    expect(out.steerLeft.y).toBe(50);
    expect(out.steerRight.y + out.steerRight.h).toBeCloseTo(96.41);
    expect(padOf(out, SIDES.hands)).toEqual(padOf(L, SIDES.hands));
    expect(overlaps(out)).toEqual([]);
  });

  it("stops where a Section would be smaller than a thumb", () => {
    const narrowest = (l: ScreenLayout) => Math.min(...SIDES.feet.map((id) => l[id].w));
    expect(narrowest(dividerMoved(L, upright(L, "feet"), 0))).toBe(SMALLEST.w);
    expect(narrowest(dividerMoved(L, upright(L, "feet"), 100))).toBe(SMALLEST.w);
  });

  it("works on the mirrored screen, mapped back by Mirror", () => {
    const m = shown(L, true);
    const d = upright(m, "feet");
    const out = shown(dividerMoved(m, d, d.at + 5), true);
    expect(padOf(out, SIDES.feet)).toEqual(padOf(L, SIDES.feet));
    expect(SIDES.feet.some((id) => Math.abs(Math.abs(out[id].w - L[id].w) - 5) < 0.01)).toBe(true);
  });
});

describe("the steering's middle line", () => {
  it("is locked in the middle of ◀ and ▶: a file with it elsewhere loads with it in the middle", () => {
    const l = parseLayout({ ...DEFAULT_LAYOUT, steerLeft: { ...DEFAULT_LAYOUT.steerLeft, w: 10 }, steerRight: { ...DEFAULT_LAYOUT.steerRight, x: 11.66, w: 24.34 } });
    expect(l.steerLeft.w).toBeCloseTo(l.steerRight.w);
    expect(l.steerLeft.x + l.steerLeft.w).toBeCloseTo(l.steerRight.x);
    expect(l.steerLeft.x).toBeCloseTo(1.66);
    expect(l.steerRight.x + l.steerRight.w).toBeCloseTo(36);
  });

  it("stays in the middle as the Pad is sized, and the saved layout has it there", () => {
    const l = filled(sizedInPad(DEFAULT_LAYOUT, "steerLeft", { ...DEFAULT_LAYOUT.steerLeft, w: 8 }));
    expect(l.steerLeft.w).toBeCloseTo(l.steerRight.w);
    const s = parseLayout(saved);
    expect(s.steerLeft.w).toBeCloseTo(s.steerRight.w, 1);
  });
});

describe("the bands of the Throttle and the Brake", () => {
  const L = DEFAULT_LAYOUT;

  it("start as thirds, and a file without them reads as thirds", () => {
    expect(L.bands).toEqual({ throttle: THIRDS, brake: THIRDS });
    const { bands: _, ...flat } = copy(L);
    expect(parseLayout(flat).bands).toEqual(L.bands);
  });

  it("are saved and read back", () => {
    const l = bandMoved(L, "throttle", "low", 20, false);
    expect(parseLayout(JSON.parse(layoutText(l))).bands.throttle).toEqual({ low: 20, mid: 66.67 });
  });

  it("refuse lines out of order or off the button", () => {
    expect(() => parseLayout({ ...copy(L), bands: { throttle: { low: 70, mid: 40 }, brake: THIRDS } })).toThrow(/throttle/);
    expect(() => parseLayout({ ...copy(L), bands: { throttle: THIRDS, brake: { low: -5, mid: 50 } } })).toThrow(/brake/);
  });

  it("each line dragged stops where a band would be smaller than a thumb", () => {
    // The Throttle is 64% of the screen tall: a thumb's 9% is 14.05% of it.
    expect(bandMoved(L, "throttle", "low", 0, false).bands.throttle.low).toBeCloseTo(14.05, 1);
    expect(bandMoved(L, "throttle", "mid", 20, false).bands.throttle.mid).toBeCloseTo(33.33 + 14.05, 1);
    expect(bandMoved(L, "throttle", "mid", 100, false).bands.throttle.mid).toBeCloseTo(100 - 14.05, 1);
    expect(bandMoved(L, "throttle", "mid", 80, false).bands.brake).toEqual(THIRDS);
  });

  it("are measured on the place that holds the Brake, which Brake with the steering trades", () => {
    // In the feet's place (82% tall) a thumb is 10.98% of it; in the hands' (50.5%), 17.82%.
    expect(bandMoved(L, "brake", "low", 0, false).bands.brake.low).toBeCloseTo(10.98, 1);
    expect(bandMoved(L, "brake", "low", 0, true).bands.brake.low).toBeCloseTo(17.82, 1);
  });

  it("are lines on the screen where the editor can grab them", () => {
    const lines = bandLines(L, false);
    const low = lines.find((b) => b.button === "throttle" && b.line === "low")!;
    expect(low.y).toBeCloseTo(L.throttle.y + L.throttle.h * (1 - 33.33 / 100));
    expect([low.from, low.to]).toEqual([L.throttle.x, L.throttle.x + L.throttle.w]);
    expect(lines.find((b) => b.button === "brake")!.from).toBe(L.feet.x);
  });

  it("are drawn as each band's share of its button", () => {
    expect(layoutCss(bandMoved(L, "throttle", "low", 20, false))).toContain('.throttle .band[data-band="low"] { flex: 0 0 20%; }');
  });

  it("stay at least a thumb tall when their button is made smaller", () => {
    const wide = { ...L, bands: { ...L.bands, throttle: { low: 15, mid: 85 } } };
    const level = padDividers(wide, "feet").find((d) => d.axis === "y")!;
    const short = dividerMoved(wide, level, 96.41 - 20);
    expect(short.throttle.h).toBeCloseTo(20);
    const { low, mid } = bandsFitted(short, false).bands.throttle;
    // A thumb's 9% of the screen is 45% of a button 20% tall, past a third: each band takes a third.
    expect([low, mid]).toEqual([33.33, 66.67]);
    expect(bandsFitted(L, false)).toBe(L);
  });

  it("never pass the top of their button, whatever the file held", () => {
    const odd = { ...L, bands: { ...L.bands, throttle: { low: 90, mid: 95 } } };
    const out = bandMoved(odd, "throttle", "mid", 99, false);
    expect(out.bands.throttle.mid).toBeLessThan(100);
    expect(out.bands.throttle.low).toBeLessThan(out.bands.throttle.mid);
    expect(() => parseLayout(JSON.parse(layoutText(out)))).not.toThrow();
  });
});

describe("putting a button back", () => {
  const L = DEFAULT_LAYOUT;
  const moved = { ...padMoved(L, "feet", -10, 0), bands: { throttle: { low: 20, mid: 50 }, brake: { low: 20, mid: 50 } } };

  it("puts back a Section's whole Pad, and the bands of the buttons in it", () => {
    const out = putBack(moved, "kick", false);
    for (const id of SIDES.feet) expect(out[id]).toEqual(L[id]);
    // The Throttle is in the feet's Pad, and so is the Brake with Brake with the steering off.
    expect(out.bands).toEqual(L.bands);
    expect(putBack(moved, "kick", true).bands.brake).toEqual({ low: 20, mid: 50 });
  });

  it("puts back a button in no Pad alone", () => {
    const out = putBack({ ...moved, pause: { ...L.pause, x: 40 } }, "pause", false);
    expect(out.pause).toEqual(L.pause);
    expect(out.kick).toEqual(moved.kick);
  });
});

describe("sizing a button in a pad", () => {
  const L = DEFAULT_LAYOUT;

  it("drags the dotted line: the button across it is sized too, so the pad stays whole", () => {
    // The Clutch kick's bottom pulled down: the Throttle's top follows.
    const out = sizedInPad(L, "kick", { ...L.kick, h: 24 });
    expect(out.kick.y + out.kick.h).toBeCloseTo(38.36);
    expect(out.throttle.y).toBeCloseTo(38.36);
    expect(out.throttle.y + out.throttle.h).toBeCloseTo(96.41);
    expect(overlaps(out)).toEqual([]);
  });

  it("takes the buttons beside it along the same line", () => {
    // ◀'s top pulled up: ▶'s top and the Brake's bottom go with it.
    const out = sizedInPad(L, "steerLeft", { ...L.steerLeft, y: 60, h: 36.41 });
    expect(out.steerRight.y).toBeCloseTo(60);
    expect(out.hands.y + out.hands.h).toBeCloseTo(60);
  });

  it("drags the pad's rim, every button's edge along it", () => {
    const out = sizedInPad(L, "hands", { ...L.hands, x: 4, w: 32 });
    expect(out.steerLeft.x).toBeCloseTo(4);
    expect(out.steerRight.x).toBe(L.steerRight.x);
    expect(padOf(out, SIDES.hands).x).toBeCloseTo(4);
  });

  it("refuses a size that would leave a button smaller than a thumb", () => {
    expect(sizedInPad(L, "kick", { ...L.kick, h: 80 })).toEqual(L);
  });

  it("sizes a button in no pad alone", () => {
    const out = sizedInPad(L, "pause", { ...L.pause, w: 14 });
    expect(out.pause.w).toBe(14);
    expect(out.kick).toEqual(L.kick);
  });
});

describe("filled: a Pad's Sections leave no gaps in it", () => {
  // Gabriel's layout of 2026-12-02: Steer ▶ stops short of the pad's foot and its right edge, the
  // Handbrake short of the foot, the Brake a share in from the left, and the Clutch kick below the top.
  const gappy = {
    pads: {
      hands: {
        place: { x: 1.66, y: 2.98, w: 34.68, h: 94.38 },
        sections: {
          steerLeft: { x: 0, y: 67.949, w: 49.337, h: 32.051 },
          steerRight: { x: 49.337, y: 67.949, w: 49.683, h: 23.13 },
          hands: { x: 0.98, y: 0, w: 99.02, h: 67.949 },
        },
      },
      feet: {
        place: { x: 63.78, y: 0, w: 36.22, h: 100 },
        sections: {
          feet: { x: 0, y: 0, w: 39.012, h: 90.7 },
          throttle: { x: 39.012, y: 30.88, w: 60.988, h: 69.12 },
          kick: { x: 39.012, y: 11.16, w: 60.988, h: 19.72 },
        },
      },
    },
    pause: { x: 47.2, y: 3.85, w: 7, h: 10.77 },
  };

  /** The area of a Pad its Sections cover, as a share of the Pad's. */
  const covered = (l: ReturnType<typeof filled>, side: keyof typeof SIDES) => {
    const pad = padOf(l, SIDES[side]);
    const area = SIDES[side].reduce((sum, id) => sum + l[id].w * l[id].h, 0);
    return area / (pad.w * pad.h);
  };

  it("grows each Section out to the next Section or the Pad's rim", () => {
    const out = filled(parseLayout(gappy));
    for (const side of ["hands", "feet"] as const) expect(covered(out, side)).toBeCloseTo(1, 3);
    const hands = padOf(out, SIDES.hands);
    expect(out.steerRight.y + out.steerRight.h).toBeCloseTo(hands.y + hands.h, 2);
    expect(out.steerRight.x + out.steerRight.w).toBeCloseTo(hands.x + hands.w, 2);
    expect(out.hands.x).toBeCloseTo(hands.x, 2);
    expect(out.feet.h).toBeCloseTo(100, 2);
    expect(out.kick.y).toBeCloseTo(0, 2);
    // Grown, never moved past a neighbour: the Clutch kick still ends where the Throttle starts.
    expect(out.kick.y + out.kick.h).toBeCloseTo(out.throttle.y, 2);
  });

  it("leaves a layout with no gaps as it was", () => {
    expect(filled(DEFAULT_LAYOUT)).toEqual(DEFAULT_LAYOUT);
  });

  it("is how the game reads the file: the saved layout has no gaps", () => {
    const out = parseLayout(gappy);
    for (const side of ["hands", "feet"] as const) expect(covered(out, side)).toBeCloseTo(1, 3);
  });
});

describe("the speed and gear sit under the pause button; the Drift meter is in the top left, not with them", () => {
  const rulesFor = (css: string, sel: string) => css.split("\n").filter((r) => r.startsWith(`${sel} {`));

  it("centred under it, wherever it is placed", () => {
    const l = { ...DEFAULT_LAYOUT, pause: { x: 40, y: 4, w: 8, h: 10 } };
    const [g] = rulesFor(layoutCss(l), ".gauges");
    expect(g).toContain("left: calc(var(--safe-l) + (100% - var(--safe-l) - var(--safe-r)) * 0.44)");
    expect(g).toContain("top: calc(var(--safe-t) + (100% - var(--safe-t) - var(--safe-b)) * 0.14 + 6px)");
    expect(rulesFor(layoutCss(l), ".drift-meter")).toEqual([]);
  });

  it("the pause button never mirrors, so neither do they", () => {
    const l = { ...DEFAULT_LAYOUT, pause: { x: 40, y: 4, w: 8, h: 10 } };
    const css = layoutCss(l);
    expect(rulesFor(css, ".mirror .gauges")).toEqual([]);
  });
});

describe("the rulers at the screen's edges, showing where the invisible buttons are", () => {
  it("mark every line of each Pad along the bottom, and its level lines up the screen's side nearest it", () => {
    expect(rulers(DEFAULT_LAYOUT)).toEqual([
      { side: "hands", edge: "left", across: [1.66, 18.83, 36], down: [14.36, 64.87, 96.41], bands: [] },
      { side: "feet", edge: "right", across: [64, 80.82, 98.35], down: [14.36, 32.36, 96.41], bands: [75.06, 53.71, 69.06, 41.71] },
    ]);
  });

  it("move with Mirror: the hands' ruler goes up the right edge", () => {
    const [hands, feet] = rulers(shown(DEFAULT_LAYOUT, true));
    expect(hands).toEqual({ side: "hands", edge: "right", across: [64, 81.17, 98.34], down: [14.36, 64.87, 96.41], bands: [] });
    expect(feet!.edge).toBe("left");
  });

  it("mark the Throttle's and the Brake's band lines up the side, as the bottom marks the columns, the Brake's wherever Brake with the steering puts it", () => {
    const l = parseLayout(saved);
    const t = l.bands.throttle, b = l.bands.brake;
    const [hands, feet] = rulers(l, false);
    expect(hands!.bands).toEqual([]);
    expect(feet!.bands).toEqual([100 - t.low, 100 - t.mid, 100 - b.low, 100 - b.mid].map((v) => Math.round(v * 100) / 100));
    const [handsOn, feetOn] = rulers(l, true);
    expect(feetOn!.bands).toEqual([100 - t.low, 100 - t.mid].map((v) => Math.round(v * 100) / 100));
    expect(handsOn!.bands).toHaveLength(2);
    for (const y of handsOn!.bands) expect(y).toBeLessThan(l.hands.y + l.hands.h);
  });

  it("mark a line once, however many Sections meet on it", () => {
    for (const r of rulers(parseLayout(saved))) {
      for (const marks of [r.across, r.down]) for (let i = 1; i < marks.length; i++) expect(marks[i]! - marks[i - 1]!).toBeGreaterThan(2);
    }
  });
});
