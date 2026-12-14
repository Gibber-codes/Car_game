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
    expect(px(DEFAULT_LAYOUT.steerLeft)).toEqual({ x: 14, y: 56, w: 145, h: 320 });
    expect(px(DEFAULT_LAYOUT.steerRight)).toMatchObject({ x: 159, y: 56, w: 145 });
    expect(px(DEFAULT_LAYOUT.throttle)).toMatchObject({ x: 679, w: 82 });
    expect(overlaps(DEFAULT_LAYOUT)).toEqual([]);
  });

  it("put the right pad's four columns in order: Brake, Clutch kick, Throttle, Handbrake", () => {
    const order = [...SIDES.feet].sort((a, b) => DEFAULT_LAYOUT[a].x - DEFAULT_LAYOUT[b].x);
    expect(order).toEqual(["brake", "kick", "throttle", "handbrake"]);
    const s = parseLayout(saved);
    expect([...SIDES.feet].sort((a, b) => s[a].x - s[b].x)).toEqual(order);
    for (const id of SIDES.feet) expect(s[id].h, id).toBeCloseTo(100);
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

  it("start the hop button at the top, in the middle of the strip between the Pads, big enough for a thumb", () => {
    // The Pads are each side's outer 36%: the strip between them runs from 36 to 64, and the button is 8.5 wide.
    expect(DEFAULT_LAYOUT.hop).toEqual({ x: 45.75, y: 3.08, w: 8.5, h: 10.77 });
    expect(px(DEFAULT_LAYOUT.hop)).toMatchObject({ w: 72, h: 42 });
    expect(DEFAULT_LAYOUT.hop.w).toBeGreaterThanOrEqual(SMALLEST.w);
    expect(DEFAULT_LAYOUT.hop.h).toBeGreaterThanOrEqual(SMALLEST.h);
    expect(overlaps(DEFAULT_LAYOUT)).toEqual([]);
    expect(overlaps(shown(DEFAULT_LAYOUT, true))).toEqual([]);
  });

  describe("a file saved before the hop button", () => {
    /** Gabriel's layout as it was saved before the button: the Pads the full height, the pause button top middle. */
    const before = (pause: Place) => ({
      pads: {
        hands: { place: { x: 1.66, y: 0, w: 34.34, h: 96.41 }, sections: { steerLeft: { x: 0, y: 0, w: 50, h: 100 }, steerRight: { x: 50, y: 0, w: 50, h: 100 } } },
        feet: {
          place: { x: 61.9, y: 0, w: 38.1, h: 100 },
          sections: { brake: { x: 0, y: 0, w: 13.123, h: 100 }, kick: { x: 13.123, y: 0, w: 28.556, h: 100 }, throttle: { x: 41.68, y: 0, w: 30.735, h: 100 }, handbrake: { x: 72.415, y: 0, w: 27.585, h: 100 } },
        },
      },
      pause,
    });

    it("gets it beside the pause button, in its row, on the side with more room between the Pads", () => {
      // The Pads end at 36 and begin at 61.9, and with Mirror they trade sides, so what is clear either way
      // runs from 38.1 to 61.9. The pause button is 47.61 to 54.61: 9.51 of room on its left, 7.29 on its right.
      const out = parseLayout(before({ x: 47.61, y: 2.58, w: 7, h: 10.77 }));
      // Half a share off the pause button's left edge: 47.61 - 0.5 - 8.5.
      expect(out.hop).toEqual({ x: 38.61, y: 2.58, w: 8.5, h: 10.77 });
      // Further left, the room is on the pause button's right: 40 + 7 + 0.5.
      expect(parseLayout(before({ x: 40, y: 2.58, w: 7, h: 10.77 })).hop).toEqual({ x: 47.5, y: 2.58, w: 8.5, h: 10.77 });
    });

    it("is clear of both Pads and the pause button, with Mirror on or off, and a thumb's size", () => {
      const out = parseLayout(before({ x: 47.61, y: 2.58, w: 7, h: 10.77 }));
      expect(overlaps(out)).toEqual([]);
      expect(overlaps(shown(out, true))).toEqual([]);
      expect(out.hop.w).toBeGreaterThanOrEqual(SMALLEST.w);
      expect(out.hop.h).toBeGreaterThanOrEqual(SMALLEST.h);
    });

    it("keeps it clear of the Gauges and the pedals' guide: it is in the pause button's own row, the Gauges hang below that row and the pedals stand at the screen's foot", () => {
      const out = parseLayout(before({ x: 47.61, y: 2.58, w: 7, h: 10.77 }));
      expect(out.hop.y).toBe(out.pause.y);
      expect(out.hop.y + out.hop.h).toBeCloseTo(out.pause.y + out.pause.h, 6);
    });

    it("with the pause button not between the Pads (a fresh layout has it in the top left corner), gets it in the middle of the strip, in the pause button's row", () => {
      const { hop: _, ...fresh } = copy(DEFAULT_LAYOUT);
      expect(parseLayout(fresh).hop).toEqual(DEFAULT_LAYOUT.hop);
    });

    it("with no room for it between the Pads, still loads with it on the screen beside the pause button, to be placed by hand", () => {
      const tight = before({ x: 45, y: 2.58, w: 7, h: 10.77 });
      tight.pads.hands.place.w = 42;
      tight.pads.feet.place = { x: 54, y: 0, w: 46, h: 100 };
      const out = parseLayout(tight);
      expect(out.hop.w).toBe(8.5);
      expect(out.hop.x).toBeGreaterThanOrEqual(0);
      expect(out.hop.x + out.hop.w).toBeLessThanOrEqual(100);
      expect(overlaps(out).some(([a, b]) => a === "pause" && b === "hop")).toBe(false);
    });

    it("is not the game's own any more: screenLayout.json keeps the button's place, clear of everything", () => {
      expect((saved as { hop?: Place }).hop).toEqual({ x: 38.61, y: 2.58, w: 8.5, h: 10.77 });
      expect(overlaps(parseLayout(saved))).toEqual([]);
      expect(overlaps(shown(parseLayout(saved), true))).toEqual([]);
    });
  });

  it("refuse a file missing a part, with a place not a number, off the screen, or too small for a thumb", () => {
    const { kick, ...noKick } = copy(DEFAULT_LAYOUT);
    expect(() => parseLayout(noKick)).toThrow(/kick/);
    expect(() => parseLayout({ ...copy(DEFAULT_LAYOUT), kick: { ...kick, x: "4" } })).toThrow(/kick/);
    expect(() => parseLayout({ ...copy(DEFAULT_LAYOUT), kick: { ...kick, x: 95 } })).toThrow(/kick/);
    expect(() => parseLayout({ ...copy(DEFAULT_LAYOUT), kick: { ...kick, h: SMALLEST.h - 1 } })).toThrow(/kick/);
    expect(() => parseLayout(null)).toThrow();
  });
});

describe("Mirror", () => {
  const m = shown(DEFAULT_LAYOUT, true);

  it("moves the thumbs' areas to the other half, ◀ still left of ▶, and leaves the top row", () => {
    for (const id of SIDES.hands) expect(m[id].x, id).toBeGreaterThanOrEqual(50);
    for (const id of SIDES.feet) expect(right(m[id]), id).toBeLessThanOrEqual(50);
    expect(m.steerLeft.x).toBeLessThan(m.steerRight.x);
    expect(px(m.steerRight)).toMatchObject({ x: 685, w: 145 });
    expect(m.pause).toEqual(DEFAULT_LAYOUT.pause);
    expect(m.hop).toEqual(DEFAULT_LAYOUT.hop);
  });

  it("undoes itself, so a change made on the mirrored screen maps back", () => {
    expect(shown(m, true)).toEqual(DEFAULT_LAYOUT);
    expect(shown(DEFAULT_LAYOUT, false)).toEqual(DEFAULT_LAYOUT);
  });
});

describe("the layout's CSS", () => {
  it("places every part, and again under Mirror, as shares of the screen inside its safe area", () => {
    const css = layoutCss(DEFAULT_LAYOUT);
    for (const sel of [".steer.left", ".steer.right", ".brake", ".kick", ".throttle", ".handbrake", ".pause-btn", ".hop-btn"]) {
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
    l.throttle = { ...l.brake };
    expect(overlaps(l)).toEqual([["brake", "throttle"]]);
  });
});

describe("the pads", () => {
  it("each go round one thumb's sections", () => {
    expect(padOf(DEFAULT_LAYOUT, SIDES.hands)).toEqual({ x: 1.66, y: 14.36, w: 34.34, h: 82.05 });
    expect(padOf(DEFAULT_LAYOUT, SIDES.feet)).toEqual({ x: 64, y: 14.36, w: 34.35, h: 82.05 });
  });

  it("are split by a dotted line wherever two sections meet, drawn once", () => {
    expect(dividers(DEFAULT_LAYOUT, "steerLeft")).toEqual({ top: false, left: false });
    expect(dividers(DEFAULT_LAYOUT, "steerRight")).toEqual({ top: false, left: true });
    expect(dividers(DEFAULT_LAYOUT, "brake")).toEqual({ top: false, left: false });
    expect(dividers(DEFAULT_LAYOUT, "kick")).toEqual({ top: false, left: true });
    expect(dividers(DEFAULT_LAYOUT, "throttle")).toEqual({ top: false, left: true });
    expect(dividers(DEFAULT_LAYOUT, "handbrake")).toEqual({ top: false, left: true });
  });

  it("round only the sections' corners that are the pad's own", () => {
    expect(corners(DEFAULT_LAYOUT, "steerLeft")).toEqual([true, false, false, true]);
    expect(corners(DEFAULT_LAYOUT, "throttle")).toEqual([false, false, false, false]);
    expect(corners(DEFAULT_LAYOUT, "handbrake")).toEqual([false, true, true, false]);
    expect(corners(shown(DEFAULT_LAYOUT, true), "handbrake")).toEqual([true, false, false, true]);
  });

  it("never draw a line between sections of different thumbs, or far apart", () => {
    const apart = { ...DEFAULT_LAYOUT, steerRight: { ...DEFAULT_LAYOUT.steerRight, x: 30 } };
    expect(dividers(apart, "steerRight").left).toBe(false);
    expect(dividers(DEFAULT_LAYOUT, "pause")).toEqual({ top: false, left: false });
  });

  it("follow Mirror, the lines too", () => {
    const m = shown(DEFAULT_LAYOUT, true);
    expect(padOf(m, SIDES.hands).x).toBeCloseTo(100 - 1.66 - 34.34);
    expect(dividers(m, "brake")).toEqual({ top: false, left: true });
    expect(layoutCss(DEFAULT_LAYOUT)).toContain(".mirror .pad-hands");
  });
});

describe("a Pad as one object", () => {
  const L = DEFAULT_LAYOUT;

  it("moves whole, its Sections with it, kept on the screen", () => {
    const out = padMoved(L, "feet", -10, 50);
    expect(out.throttle.x).toBeCloseTo(L.throttle.x - 10);
    expect(out.kick.x - out.brake.x).toBeCloseTo(L.kick.x - L.brake.x);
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
    expect(padSized(L, "feet", { ...pad, w: 15 })).toEqual(L);
  });

  it("is saved with each Section as a share of its Pad, and read back as it was", () => {
    const file = JSON.parse(layoutText(L));
    expect(file.pads.hands.place).toEqual(padOf(L, SIDES.hands));
    expect(file.pads.feet.sections.brake).toEqual({ x: 0, y: 0, w: expect.closeTo(23.87, 2), h: 100 });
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
  const upright = (l: ScreenLayout, side: "hands" | "feet") => padDividers(l, side).find((d) => d.axis === "x")!;

  it("is each line where a Pad's Sections meet, one line however many Sections it runs past", () => {
    expect(padDividers(L, "hands")).toEqual([]);
    expect(padDividers(L, "feet").map((d) => [d.axis, d.at])).toEqual([["x", 72.2], ["x", 80.4], ["x", 90.15]]);
  });

  it("is never the line between ◀ and ▶: that one is locked in the middle", () => {
    for (const m of [false, true]) expect(padDividers(shown(L, m), "hands").filter((d) => d.axis === "x")).toEqual([]);
  });

  it("dragged, grows the Sections one side and shrinks the other, the Pad staying put", () => {
    const out = dividerMoved(L, upright(L, "feet"), 75);
    expect(out.brake.w).toBeCloseTo(75 - 64);
    expect(out.kick.x).toBe(75);
    expect(out.kick.x + out.kick.w).toBeCloseTo(80.4);
    expect(padOf(out, SIDES.feet)).toEqual(padOf(L, SIDES.feet));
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
    const out = shown(dividerMoved(m, d, d.at + 2), true);
    expect(padOf(out, SIDES.feet)).toEqual(padOf(L, SIDES.feet));
    expect(SIDES.feet.some((id) => Math.abs(Math.abs(out[id].w - L[id].w) - 2) < 0.01)).toBe(true);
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

describe("the Brake's bands, the only button cut into them", () => {
  const L = DEFAULT_LAYOUT;

  it("start as thirds, and a file without them reads as thirds", () => {
    expect(L.bands).toEqual({ brake: THIRDS });
    const { bands: _, ...flat } = copy(L);
    expect(parseLayout(flat).bands).toEqual(L.bands);
    expect(parseLayout({ ...flat, bands: {} }).bands).toEqual(L.bands);
  });

  it("are saved and read back", () => {
    const l = bandMoved(L, "brake", "low", 20);
    expect(parseLayout(JSON.parse(layoutText(l))).bands).toEqual({ brake: { low: 20, mid: 66.67 } });
  });

  it("refuse lines out of order or off the button", () => {
    expect(() => parseLayout({ ...copy(L), bands: { brake: { low: 70, mid: 40 } } })).toThrow(/brake/);
    expect(() => parseLayout({ ...copy(L), bands: { brake: { low: -5, mid: 50 } } })).toThrow(/brake/);
  });

  it("each line dragged stops where a band would be smaller than a thumb", () => {
    // The Brake is 82% of the screen tall: a thumb's 9% is 10.97% of it.
    expect(bandMoved(L, "brake", "low", 0).bands.brake.low).toBeCloseTo(10.97, 1);
    expect(bandMoved(L, "brake", "mid", 20).bands.brake.mid).toBeCloseTo(33.33 + 10.97, 1);
    expect(bandMoved(L, "brake", "mid", 100).bands.brake.mid).toBeCloseTo(100 - 10.97, 1);
    expect(bandMoved(L, "brake", "mid", 80).bands.brake.low).toBe(33.33);
  });

  it("are lines on the screen where the editor can grab them, and the Throttle has none", () => {
    const lines = bandLines(L);
    expect(lines.map((b) => [b.button, b.line])).toEqual([["brake", "low"], ["brake", "mid"]]);
    const low = lines[0]!;
    // Light runs a third up the Brake, so its line is two thirds down it: 14.36 + 82.05 × 0.6667.
    expect(low.y).toBeCloseTo(69.06, 2);
    expect([low.from, low.to]).toEqual([L.brake.x, L.brake.x + L.brake.w]);
  });

  it("are drawn as each band's share of its button, and the Throttle is drawn whole", () => {
    const css = layoutCss(bandMoved(L, "brake", "low", 20));
    expect(css).toContain('.brake .band[data-band="low"] { flex: 0 0 20%; }');
    expect(css).toContain('.brake .band[data-band="mid"] { flex: 0 0 46.67%; }');
    expect(css).not.toContain(".throttle .band");
  });

  it("stay at least a thumb tall when their button is made smaller", () => {
    const wide = { ...L, bands: { brake: { low: 15, mid: 85 } } };
    const short = { ...wide, brake: { ...wide.brake, y: 76.41, h: 20 } };
    const { low, mid } = bandsFitted(short).bands.brake;
    // A thumb's 9% of the screen is 45% of a button 20% tall, past a third: each band takes a third.
    expect([low, mid]).toEqual([33.33, 66.67]);
    expect(bandsFitted(L)).toBe(L);
  });

  it("never pass the top of their button, whatever the file held", () => {
    const odd = { ...L, bands: { brake: { low: 90, mid: 95 } } };
    const out = bandMoved(odd, "brake", "mid", 99);
    expect(out.bands.brake.mid).toBeLessThan(100);
    expect(out.bands.brake.low).toBeLessThan(out.bands.brake.mid);
    expect(() => parseLayout(JSON.parse(layoutText(out)))).not.toThrow();
  });
});

describe("a file saved when the Throttle had bands", () => {
  const L = DEFAULT_LAYOUT;
  const old = { ...copy(L), bands: { throttle: { low: 23.02, mid: 52.31 }, brake: { low: 20, mid: 50 } } };

  it("still loads, the Throttle's lines dropped and the Brake's kept", () => {
    expect(parseLayout(old).bands).toEqual({ brake: { low: 20, mid: 50 } });
  });

  it("loads whatever its Throttle's lines were, since nothing reads them", () => {
    expect(parseLayout({ ...copy(L), bands: { throttle: { low: 70, mid: 40 } } }).bands).toEqual({ brake: THIRDS });
    expect(parseLayout({ ...copy(L), bands: { throttle: "thirds", brake: THIRDS } }).bands).toEqual({ brake: THIRDS });
  });

  it("is written back without them", () => {
    expect(JSON.parse(layoutText(parseLayout(old))).bands).toEqual({ brake: { low: 20, mid: 50 } });
    expect(layoutText(parseLayout(old))).toContain('"bands": {"brake":{"low":20,"mid":50}}');
  });

  it("is no longer the game's own: screenLayout.json holds only the Brake's", () => {
    expect(Object.keys((saved as { bands: object }).bands)).toEqual(["brake"]);
  });
});

describe("putting a button back", () => {
  const L = DEFAULT_LAYOUT;
  const moved = { ...padMoved(L, "feet", -10, 0), bands: { brake: { low: 20, mid: 50 } } };

  it("puts back a Section's whole Pad, and the Brake's bands with the Pad it is in", () => {
    const out = putBack(moved, "kick");
    for (const id of SIDES.feet) expect(out[id]).toEqual(L[id]);
    expect(out.bands).toEqual(L.bands);
    expect(putBack(moved, "steerLeft").bands.brake).toEqual({ low: 20, mid: 50 });
  });

  it("puts back a button in no Pad alone", () => {
    const out = putBack({ ...moved, pause: { ...L.pause, x: 40 } }, "pause");
    expect(out.pause).toEqual(L.pause);
    expect(out.kick).toEqual(moved.kick);
  });
});

describe("sizing a button in a pad", () => {
  const L = DEFAULT_LAYOUT;

  it("drags the dotted line: the button across it is sized too, so the pad stays whole", () => {
    // The Clutch kick's right edge pulled across: the Throttle's left follows.
    const out = sizedInPad(L, "kick", { ...L.kick, w: 10 });
    expect(out.kick.x + out.kick.w).toBeCloseTo(82.2);
    expect(out.throttle.x).toBeCloseTo(82.2);
    expect(out.throttle.x + out.throttle.w).toBeCloseTo(90.15);
    expect(overlaps(out)).toEqual([]);
  });

  it("takes the buttons beside it along the same line", () => {
    // ◀'s top pulled down: ▶'s top goes with it.
    const out = sizedInPad(L, "steerLeft", { ...L.steerLeft, y: 30, h: 66.41 });
    expect(out.steerRight.y).toBeCloseTo(30);
  });

  it("drags the pad's rim, every button's edge along it", () => {
    const out = sizedInPad(L, "brake", { ...L.brake, y: 20, h: 76.41 });
    for (const id of SIDES.feet) expect(out[id].y, id).toBeCloseTo(20);
    expect(padOf(out, SIDES.feet).y).toBeCloseTo(20);
  });

  it("refuses a size that would leave a button smaller than a thumb", () => {
    expect(sizedInPad(L, "kick", { ...L.kick, w: 16 })).toEqual(L);
  });

  it("sizes a button in no pad alone", () => {
    const out = sizedInPad(L, "pause", { ...L.pause, w: 14 });
    expect(out.pause.w).toBe(14);
    expect(out.kick).toEqual(L.kick);
  });
});

describe("filled: a Pad's Sections leave no gaps in it", () => {
  // Steer ▶ stops short of the pad's foot and its right edge, the Brake short of the foot, the Clutch
  // kick below the top, and a gap between the Throttle and the Handbrake.
  const gappy = {
    pads: {
      hands: {
        place: { x: 1.66, y: 2.98, w: 34.68, h: 94.38 },
        sections: {
          steerLeft: { x: 0, y: 0, w: 49.337, h: 100 },
          steerRight: { x: 49.337, y: 0, w: 49.683, h: 80 },
        },
      },
      feet: {
        place: { x: 63.78, y: 0, w: 36.22, h: 100 },
        sections: {
          brake: { x: 0, y: 0, w: 24, h: 90.7 },
          kick: { x: 24, y: 11.16, w: 23, h: 88.84 },
          throttle: { x: 47, y: 0, w: 28, h: 100 },
          handbrake: { x: 78, y: 0, w: 22, h: 100 },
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
    expect(out.brake.h).toBeCloseTo(100, 2);
    expect(out.kick.y).toBeCloseTo(0, 2);
    // Grown, never moved past a neighbour: the Throttle still ends where the Handbrake starts.
    expect(out.throttle.x + out.throttle.w).toBeCloseTo(out.handbrake.x, 2);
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
      { side: "hands", edge: "left", across: [1.66, 18.83, 36], down: [14.36, 96.41], bands: [] },
      { side: "feet", edge: "right", across: [64, 72.2, 80.4, 90.15, 98.35], down: [14.36, 96.41], bands: [69.06, 41.71] },
    ]);
  });

  it("move with Mirror: the hands' ruler goes up the right edge", () => {
    const [hands, feet] = rulers(shown(DEFAULT_LAYOUT, true));
    expect(hands).toEqual({ side: "hands", edge: "right", across: [64, 81.17, 98.34], down: [14.36, 96.41], bands: [] });
    expect(feet!.edge).toBe("left");
  });

  it("mark the Brake's two band lines up the side, as the bottom marks the columns, and none for the Throttle", () => {
    // The feet's Pad the whole screen tall, so a line 25% up the Brake is 75% down the screen.
    const tall = padSized(DEFAULT_LAYOUT, "feet", { ...padOf(DEFAULT_LAYOUT, SIDES.feet), y: 0, h: 100 });
    const [hands, feet] = rulers({ ...tall, bands: { brake: { low: 25, mid: 60 } } });
    expect(hands!.bands).toEqual([]);
    expect(feet!.bands).toEqual([75, 40]);
  });

  it("mark a line once, however many Sections meet on it", () => {
    for (const r of rulers(parseLayout(saved))) {
      for (const marks of [r.across, r.down]) for (let i = 1; i < marks.length; i++) expect(marks[i]! - marks[i - 1]!).toBeGreaterThan(2);
    }
  });
});
