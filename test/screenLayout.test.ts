import { describe, expect, it } from "vitest";
import saved from "../src/parts/hud/screenLayout.json";
import {
  DEFAULT_LAYOUT,
  dragged,
  layoutCss,
  layoutText,
  overlaps,
  parseLayout,
  PART_IDS,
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
  it("start where the areas were: each side's outer 36% of the screen, 14 px from its edges, 6 px apart", () => {
    expect(px(DEFAULT_LAYOUT.steerLeft)).toEqual({ x: 14, y: 259, w: 142, h: 117 });
    expect(px(DEFAULT_LAYOUT.steerRight)).toEqual({ x: 162, y: 259, w: 142, h: 117 });
    expect(px(DEFAULT_LAYOUT.throttle)).toMatchObject({ x: 688, w: 142 });
    expect(px(DEFAULT_LAYOUT.hands)).toMatchObject({ x: 14, y: 56, w: 290 });
    expect(overlaps(DEFAULT_LAYOUT)).toEqual([]);
  });

  it("are the game's: the saved file is read whole", () => {
    expect(Object.keys(parseLayout(saved)).sort()).toEqual([...PART_IDS].sort());
  });

  it("are read back from their own text, and a part's other keys are dropped", () => {
    expect(parseLayout(JSON.parse(layoutText(DEFAULT_LAYOUT)))).toEqual(DEFAULT_LAYOUT);
    const extra = { ...copy(DEFAULT_LAYOUT), reset: { ...DEFAULT_LAYOUT.reset, colour: "red" } };
    expect(parseLayout(extra).reset).toEqual(DEFAULT_LAYOUT.reset);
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
    expect(px(m.steerRight)).toMatchObject({ x: 688, w: 142 });
    for (const id of ["reset", "settings", "record"] as const) expect(m[id]).toEqual(DEFAULT_LAYOUT[id]);
  });

  it("undoes itself, so a change made on the mirrored screen maps back", () => {
    expect(shown(m, true)).toEqual(DEFAULT_LAYOUT);
    expect(shown(DEFAULT_LAYOUT, false)).toEqual(DEFAULT_LAYOUT);
  });
});

describe("the layout's CSS", () => {
  it("places every part, and again under Mirror, as shares of the screen inside its safe area", () => {
    const css = layoutCss(DEFAULT_LAYOUT);
    for (const sel of [".steer.left", ".steer.right", ".slot-hands", ".slot-feet", ".throttle", ".kick", ".reset", ".settings-btn", ".record"]) {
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
