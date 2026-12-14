/**
 * The Screen layout as it is placed on the HUD page's editor: where each button sits and how big it is,
 * as shares of the screen inside its safe area (0 to 100), so it keeps its place on any phone held on
 * its side. Saved in screenLayout.json, which the game reads. Pure, so the tests and the dev server's
 * save read it without a page.
 */

import { THIRDS, type Bands } from "./thumb";

export const PART_IDS = ["steerLeft", "steerRight", "brake", "kick", "throttle", "handbrake", "pause", "hop"] as const;
export type PartId = (typeof PART_IDS)[number];

/** x and y from the screen's top left, w and h: every one a share of the screen, 0 to 100. */
export interface Place {
  x: number;
  y: number;
  w: number;
  h: number;
}
/**
 * The buttons cut into Bands, whose lines are placed too: only the Brake (Light, Firm, Hard). The Throttle
 * was one until 2026-12-09 (Low, Mid, High); it is one plain button now.
 */
export const BANDED = ["brake"] as const;
export type Banded = (typeof BANDED)[number];
export type ScreenLayout = Record<PartId, Place> & { bands: Record<Banded, Bands> };

/**
 * Each part's name in the editor, the HUD's element it places, and whether Mirror moves it to the other
 * half.
 */
export const PARTS: Record<PartId, { name: string; css: string; mirrors: boolean }> = {
  steerLeft: { name: "Steer ◀", css: ".steer.left", mirrors: true },
  steerRight: { name: "Steer ▶", css: ".steer.right", mirrors: true },
  brake: { name: "Brake", css: ".brake", mirrors: true },
  kick: { name: "Clutch kick", css: ".kick", mirrors: true },
  throttle: { name: "Throttle", css: ".throttle", mirrors: true },
  handbrake: { name: "Handbrake", css: ".handbrake", mirrors: true },
  pause: { name: "Pause", css: ".pause-btn", mirrors: false },
  hop: { name: "Get out · Get in", css: ".hop-btn", mirrors: false },
};

/**
 * Each side's outer 36% (decision 0011's addendum), its sections touching so the side is one pad, measured
 * on an 844 × 390 phone: ◀ and ▶ the whole left pad, the right four columns, Brake, Clutch kick, Throttle
 * and Handbrake (Gabriel, 2026-12-04). The hop button (Get out, Get in) is at the top, in the middle of the
 * strip between the Pads, in the pause button's row.
 */
export const DEFAULT_LAYOUT: ScreenLayout = {
  steerLeft: { x: 1.66, y: 14.36, w: 17.17, h: 82.05 },
  steerRight: { x: 18.83, y: 14.36, w: 17.17, h: 82.05 },
  brake: { x: 64, y: 14.36, w: 8.2, h: 82.05 },
  kick: { x: 72.2, y: 14.36, w: 8.2, h: 82.05 },
  throttle: { x: 80.4, y: 14.36, w: 9.75, h: 82.05 },
  handbrake: { x: 90.15, y: 14.36, w: 8.2, h: 82.05 },
  pause: { x: 1.66, y: 3.08, w: 7, h: 10.77 },
  hop: { x: 45.75, y: 3.08, w: 8.5, h: 10.77 },
  bands: { brake: THIRDS },
};

/** The smallest a part may be, about 42 × 35 px on the reference phone: still a thumb's press. */
export const SMALLEST = { w: 5, h: 9 };

const round = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A place at least SMALLEST, at most the screen, and on it. */
export const fit = (p: Place): Place => {
  const w = round(clamp(p.w, SMALLEST.w, 100)), h = round(clamp(p.h, SMALLEST.h, 100));
  return { x: round(clamp(p.x, 0, 100 - w)), y: round(clamp(p.y, 0, 100 - h)), w, h };
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** A place's four numbers, read from `p` under `name`, or an error naming it. */
const placeIn = (p: unknown, name: string): Place => {
  if (!isObject(p)) throw new Error(`${name}: missing`);
  const [x, y, w, h] = (["x", "y", "w", "h"] as const).map((k) => {
    const v = p[k];
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${name}: ${k} is not a number`);
    return v;
  }) as [number, number, number, number];
  return { x, y, w, h };
};

const round3 = (v: number) => Math.round(v * 1000) / 1000;
/** `p`, a place on the screen, as a share of `pad` (0 to 100 across and down it). */
const inPad = (p: Place, pad: Place): Place => ({ x: round3(((p.x - pad.x) / pad.w) * 100), y: round3(((p.y - pad.y) / pad.h) * 100), w: round3((p.w / pad.w) * 100), h: round3((p.h / pad.h) * 100) });
/** `s`, a share of `pad`, as a place on the screen. */
const onScreen = (s: Place, pad: Place): Place => ({ x: round(pad.x + (s.x * pad.w) / 100), y: round(pad.y + (s.y * pad.h) / 100), w: round((s.w * pad.w) / 100), h: round((s.h * pad.h) / 100) });

/**
 * The file keeps each Pad's place and its Sections as shares of it (decision 0013's addendum), so a Pad
 * moved or sized by hand in the file carries its Sections. The flat form, every part a share of the
 * screen, is what the editor sends and what the file held before.
 */
const unpadded = (data: Record<string, unknown>): Record<string, unknown> => {
  if (!isObject(data.pads)) return data;
  const out: Record<string, unknown> = { ...data };
  for (const [side, ids] of Object.entries(SIDES)) {
    const raw = data.pads[side];
    const pad = placeIn(isObject(raw) ? raw.place : undefined, `the ${side} pad`);
    if (pad.w < SMALLEST.w || pad.h < SMALLEST.h) throw new Error(`the ${side} pad: smaller than a thumb`);
    const sections = isObject(raw) ? raw.sections : undefined;
    for (const id of ids) {
      // A Section typed at the top, as the flat file had it, would be overwritten here without a word.
      if (id in data) throw new Error(`${id}: at the top of the file and in its pad; the file keeps it in pads`);
      const s = placeIn(isObject(sections) ? sections[id] : undefined, id);
      if (s.x < -0.01 || s.y < -0.01 || s.x + s.w > 100.01 || s.y + s.h > 100.01) throw new Error(`${id}: leaves the ${side} pad`);
      out[id] = onScreen(s, pad);
    }
  }
  return out;
};

/**
 * A file saved before the pause menu (DSM-38) has Reset car, Settings and Record across the top and no
 * pause button: it takes Reset car's corner. Those three keys are then dropped with any other.
 */
const withPause = (flat: Record<string, unknown>): Record<string, unknown> => {
  if (flat.pause !== undefined || !isObject(flat.reset)) return flat;
  const at = placeIn(flat.reset, "reset");
  return { ...flat, pause: { ...DEFAULT_LAYOUT.pause, x: at.x, y: at.y } };
};

/** The hop button as a file saved before it is given it: how wide, and how far off the pause button, shares of the screen. Wide enough for "Stop to get out" on two lines. */
const HOP = { w: 8.5, gap: 0.5 };

/**
 * A file saved before the hop button (Get out, Get in; 2026-12-10) gets it beside the pause button, in the
 * pause button's row and as tall: above the Gauges, which hang under that row, and far above the pedals'
 * guide at the screen's foot. It goes in the strip between the two Pads that is clear of them whichever
 * way Mirror has them (the button never mirrors), on the side of the pause button with more room. With the
 * pause button not in that strip, in the strip's middle. With no room at all, beside the pause button
 * anyway, on the screen: the HUD page says what it overlaps, to be placed by hand.
 */
const withHop = (flat: Record<string, unknown>): Record<string, unknown> => {
  if (flat.hop !== undefined) return flat;
  const pause = placeIn(flat.pause, "pause");
  const pads = Object.values(SIDES)
    .map((ids) => ids.map((id) => placeIn(flat[id], id)))
    .map((boxes) => ({ left: Math.min(...boxes.map((b) => b.x)), right: Math.max(...boxes.map((b) => b.x + b.w)) }))
    .sort((a, b) => a.left - b.left);
  const gapFrom = pads[0]!.right, gapTo = pads[1]!.left;
  // Mirrored, the Pads trade sides: clear of them both ways is the part of the strip its own mirror covers too.
  const from = Math.max(gapFrom, 100 - gapTo), to = Math.min(gapTo, 100 - gapFrom);
  const at = (x: number) => fit({ x, y: pause.y, w: HOP.w, h: pause.h });
  const fits = (x: number) => x >= from - 0.005 && x + HOP.w <= to + 0.005;
  const centred = (from + to - HOP.w) / 2;
  if ((pause.x >= to || pause.x + pause.w <= from) && fits(centred)) return { ...flat, hop: at(centred) };
  const sides = [
    { x: pause.x - HOP.gap - HOP.w, room: pause.x - from },
    { x: pause.x + pause.w + HOP.gap, room: to - pause.x - pause.w },
  ].sort((a, b) => b.room - a.room);
  return { ...flat, hop: at((sides.find((s) => fits(s.x)) ?? sides[0]!).x) };
};

/** Checks a saved layout's shape: every part, each place's numbers on the screen and big enough. Other keys are dropped. */
export const parseLayout = (data: unknown): ScreenLayout => {
  if (!isObject(data)) throw new Error("the layout is not an object of parts");
  const flat = withHop(withPause(unpadded(data)));
  const out = { bands: bandsIn(data.bands) } as ScreenLayout;
  for (const id of PART_IDS) {
    const { x, y, w, h } = placeIn(flat[id], id);
    if (w < SMALLEST.w || h < SMALLEST.h) throw new Error(`${id}: smaller than a thumb (${SMALLEST.w} × ${SMALLEST.h})`);
    if (x < 0 || y < 0 || x + w > 100.001 || y + h > 100.001) throw new Error(`${id}: off the screen`);
    out[id] = { x, y, w, h };
  }
  return filled(out);
};

/**
 * The bands' lines from a file, thirds where it has none; each line on its button and the lower below the
 * upper. Only the banded buttons' are read: a file saved when the Throttle had bands still holds its
 * lines, which are dropped, whatever they were.
 */
const bandsIn = (raw: unknown): Record<Banded, Bands> => {
  if (raw === undefined) return { ...DEFAULT_LAYOUT.bands };
  if (!isObject(raw)) throw new Error("bands: not an object");
  const out = {} as Record<Banded, Bands>;
  for (const b of BANDED) {
    const v = raw[b];
    if (v === undefined) {
      out[b] = THIRDS;
      continue;
    }
    const low = isObject(v) ? v.low : undefined, mid = isObject(v) ? v.mid : undefined;
    if (typeof low !== "number" || typeof mid !== "number" || !Number.isFinite(low) || !Number.isFinite(mid)) throw new Error(`${b}'s bands: low and mid are not numbers`);
    if (!(low > 0 && low < mid && mid < 100)) throw new Error(`${b}'s bands: the lines must run 0 < low < mid < 100`);
    out[b] = { low, mid };
  }
  return out;
};

const line = (p: Place) => JSON.stringify({ x: p.x, y: p.y, w: p.w, h: p.h });

/** The layout as its file holds it: each Pad's place and its Sections as shares of it, then the parts in no Pad, one a line. */
export const layoutText = (l: ScreenLayout) => {
  const pads = Object.entries(SIDES).map(([side, ids]) => {
    const pad = padOf(l, ids);
    const sections = ids.map((id) => `        ${JSON.stringify(id)}: ${line(inPad(l[id], pad))}`).join(",\n");
    return `    ${JSON.stringify(side)}: {\n      "place": ${line(pad)},\n      "sections": {\n${sections}\n      }\n    }`;
  });
  const alone = PART_IDS.filter((id) => !sideOf(id).length).map((id) => `  ${JSON.stringify(id)}: ${line(l[id])}`);
  const bands = `  "bands": ${JSON.stringify(Object.fromEntries(BANDED.map((b) => [b, { low: l.bands[b].low, mid: l.bands[b].mid }])))}`;
  return `{\n  "pads": {\n${pads.join(",\n")}\n  },\n${[...alone, bands].join(",\n")}\n}\n`;
};

/**
 * What the screen shows with Mirror on or off. Mirrored, each thumb's area takes its mirror place, and
 * the Steer buttons trade places so ◀ stays left of ▶. Mirroring twice gives the layout back, so a
 * change made on the mirrored screen is mapped back by mirroring it again.
 */
export const shown = (l: ScreenLayout, mirror: boolean): ScreenLayout => {
  if (!mirror) return l;
  const out = { bands: l.bands } as ScreenLayout;
  for (const id of PART_IDS) out[id] = PARTS[id].mirrors ? { ...l[id], x: round(100 - l[id].x - l[id].w) } : l[id];
  [out.steerLeft, out.steerRight] = [out.steerRight, out.steerLeft];
  return out;
};

const share = (v: number) => +(v / 100).toFixed(4);
const rule = (sel: string, p: Place) => {
  const across = "(100% - var(--safe-l) - var(--safe-r))", down = "(100% - var(--safe-t) - var(--safe-b))";
  return `${sel} { left: calc(var(--safe-l) + ${across} * ${share(p.x)}); top: calc(var(--safe-t) + ${down} * ${share(p.y)}); width: calc(${across} * ${share(p.w)}); height: calc(${down} * ${share(p.h)}); right: auto; bottom: auto; }`;
};

/** Each thumb's pad: the sections one thumb slides between, drawn as one pad. */
export const SIDES = { hands: ["steerLeft", "steerRight"], feet: ["brake", "kick", "throttle", "handbrake"] } as const satisfies Record<string, readonly PartId[]>;

/** How close two sections of a pad must be, as a share of the screen, for a dotted line to divide them. */
export const TOUCHING = 2;

/** A pad's place: the box round all its sections. */
export const padOf = (l: ScreenLayout, ids: readonly PartId[]): Place => {
  const [x, y] = [Math.min(...ids.map((i) => l[i].x)), Math.min(...ids.map((i) => l[i].y))];
  const [r, b] = [Math.max(...ids.map((i) => l[i].x + l[i].w)), Math.max(...ids.map((i) => l[i].y + l[i].h))];
  return { x: round(x), y: round(y), w: round(r - x), h: round(b - y) };
};

const meet = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 - 0.01 && b0 < a1 - 0.01;

/**
 * Which of a section's edges are dotted lines inside its pad: its top, where another section of the
 * same pad ends just above it, and its left, where one ends just left of it. So each line is drawn once.
 */
export const dividers = (l: ScreenLayout, id: PartId): { top: boolean; left: boolean } => {
  const others = sideOf(id).filter((o) => o !== id).map((o) => l[o]);
  const p = l[id];
  return {
    top: others.some((o) => Math.abs(o.y + o.h - p.y) <= TOUCHING && meet(o.x, o.x + o.w, p.x, p.x + p.w)),
    left: others.some((o) => Math.abs(o.x + o.w - p.x) <= TOUCHING && meet(o.y, o.y + o.h, p.y, p.y + p.h)),
  };
};

const sideOf = (id: PartId): readonly PartId[] => Object.values(SIDES).find((s: readonly PartId[]) => s.includes(id)) ?? [];

/** Which of a section's corners are its pad's (top left, top right, bottom right, bottom left), rounded as the pad is. */
export const corners = (l: ScreenLayout, id: PartId): [boolean, boolean, boolean, boolean] => {
  const pad = padOf(l, sideOf(id));
  const p = l[id];
  const at = (a: number, b: number) => Math.abs(a - b) < 0.05;
  const [left, top, right, bottom] = [at(p.x, pad.x), at(p.y, pad.y), at(p.x + p.w, pad.x + pad.w), at(p.y + p.h, pad.y + pad.h)];
  return [top && left, top && right, bottom && right, bottom && left];
};

/** The pad's corner inside its 2 px edge (hud.css's .pad is 18 px round). */
const ROUND = "16px";

const lines = (sel: string, d: { top: boolean; left: boolean }, c: boolean[]) =>
  `${sel} { border-style: ${d.top ? "dotted" : "none"} none none ${d.left ? "dotted" : "none"}; border-radius: ${c.map((k) => (k ? ROUND : "0")).join(" ")}; }`;

/**
 * The CSS that places every part and both pads, with the dotted lines inside the pads, and again under
 * Mirror (the body's `mirror` class). The --safe-* insets are hud.css's.
 */
export const layoutCss = (l: ScreenLayout) => {
  const m = shown(l, true);
  const parts = PART_IDS.flatMap((id) => [rule(`.btn${PARTS[id].css}`, l[id]), rule(`.mirror .btn${PARTS[id].css}`, m[id])]);
  const inPads = Object.values(SIDES).flat().flatMap((id) => [
    lines(`.btn.area${PARTS[id].css}`, dividers(l, id), corners(l, id)),
    lines(`.mirror .btn.area${PARTS[id].css}`, dividers(m, id), corners(m, id)),
  ]);
  const pads = Object.entries(SIDES).flatMap(([side, ids]) => [rule(`.pad-${side}`, padOf(l, ids)), rule(`.mirror .pad-${side}`, padOf(m, ids))]);
  const gauges = underPause(l.pause);
  // Each of the Brake's bands its share of the button, Hard on top: the lines are where they were placed.
  const bands = BANDED.flatMap((b) => {
    const { low, mid } = l.bands[b];
    const share = { low, mid: mid - low, high: 100 - mid };
    return (["low", "mid", "high"] as const).map((k) => `.${b} .band[data-band="${k}"] { flex: 0 0 ${round(share[k])}%; }`);
  });
  return [...parts, ...inPads, ...pads, ...gauges, ...bands].join("\n");
};

/**
 * The speed and gear centred under the pause button: the top middle, between the Pads, where there is
 * too little room beside the button for them. The button never mirrors. The Drift meter is in the top
 * left (hud.css).
 */
const underPause = (p: Place): string[] => {
  const across = "(100% - var(--safe-l) - var(--safe-r))", down = "(100% - var(--safe-t) - var(--safe-b))";
  const centre = `left: calc(var(--safe-l) + ${across} * ${share(p.x + p.w / 2)}); right: auto; transform: translateX(-50%);`;
  const below = (gap: string) => `top: calc(var(--safe-t) + ${down} * ${share(p.y + p.h)} + ${gap}); bottom: auto;`;
  return [`.gauges { ${centre} ${below("6px")} }`];
};

/**
 * A ruler for each Pad at the screen's edges (Gabriel, 2026-12-03), since the buttons are invisible:
 * `across`, a mark along the bottom at each upright line of the Pad (its rim and every line between its
 * Sections, ◀ and ▶'s middle too), and `down`, a mark at each level line up the screen's side nearest
 * the Pad (`edge`), and `bands`, a mark up that side at each line between the Brake's bands, in the Pad
 * it is in. Shares of the screen inside the safe area;
 * a line two Sections share is marked once.
 */
export const rulers = (l: ScreenLayout) =>
  (Object.keys(SIDES) as Side[]).map((side) => {
    const ids = SIDES[side];
    const pad = padOf(l, ids);
    const marks = (vs: number[]) =>
      vs.sort((a, b) => a - b).reduce<number[]>((out, v) => (out.length && v - out.at(-1)! <= TOUCHING ? out : [...out, round(v)]), []);
    return {
      side,
      edge: pad.x + pad.w / 2 < 50 ? ("left" as const) : ("right" as const),
      across: marks(ids.flatMap((id) => [l[id].x, l[id].x + l[id].w])),
      down: marks(ids.flatMap((id) => [l[id].y, l[id].y + l[id].h])),
      bands: bandLines(l)
        .filter((b) => (ids as readonly PartId[]).includes(b.button))
        .map((b) => b.y),
    };
  });

type Edges = { l: number; t: number; r: number; b: number };
const edgesOf = (p: Place): Edges => ({ l: p.x, t: p.y, r: p.x + p.w, b: p.y + p.h });
const placeOf = (e: Edges): Place => ({ x: round(e.l), y: round(e.t), w: round(e.r - e.l), h: round(e.b - e.t) });
const OPPOSITE = { l: "r", r: "l", t: "b", b: "t" } as const;

/**
 * Section `id` of a pad sized to `next`, its pad kept whole: a moved edge takes every edge of the pad's
 * other sections that lay on the same line, those across the dotted line and those beside it along it,
 * the pad's rim too. So a dotted line drags the sections both sides of it, and the rim the whole pad's
 * edge. A change that would leave a section smaller than a thumb is refused, and `l` comes back as it
 * was. A part in no pad is only sized.
 */
export const sizedInPad = (l: ScreenLayout, id: PartId, next: Place): ScreenLayout => {
  const side = sideOf(id);
  const out = { ...l, [id]: next };
  if (!side.length) return out;
  const was = edgesOf(l[id]), now = edgesOf(next);
  for (const o of side) {
    if (o === id) continue;
    const e = edgesOf(l[o]);
    for (const k of ["l", "r", "t", "b"] as const) {
      if (Math.abs(was[k] - now[k]) < 0.005) continue;
      if (Math.abs(e[OPPOSITE[k]] - was[k]) <= TOUCHING) e[OPPOSITE[k]] = now[k];
      if (Math.abs(e[k] - was[k]) <= 0.3) e[k] = now[k];
    }
    const p = placeOf(e);
    if (p.w < SMALLEST.w || p.h < SMALLEST.h) return l;
    out[o] = p;
  }
  return out;
};

/**
 * Each Pad with no gaps in it: every Section's edges grown out, one Section after another, to the
 * nearest Section of its Pad beyond them or to the Pad's rim. A thumb in a gap would press nothing, and
 * the gap shows as a hole in the Pad. Nothing else shrinks or moves, but the line between ◀ and ▶,
 * which is locked in their middle (`steerCentred`); a layout with neither comes back the same.
 */
export const filled = (l: ScreenLayout): ScreenLayout => {
  const out = { ...l };
  for (const ids of Object.values(SIDES)) {
    const pad = edgesOf(padOf(l, ids));
    for (const id of ids) {
      const e = edgesOf(out[id]);
      const others = ids.filter((o) => o !== id).map((o) => edgesOf(out[o]));
      const across = others.filter((o) => meet(o.t, o.b, e.t, e.b)), along = others.filter((o) => meet(o.l, o.r, e.l, e.r));
      const grown: Edges = {
        l: Math.max(pad.l, ...across.filter((o) => o.r <= e.l + 0.01).map((o) => o.r)),
        r: Math.min(pad.r, ...across.filter((o) => o.l >= e.r - 0.01).map((o) => o.l)),
        t: Math.max(pad.t, ...along.filter((o) => o.b <= e.t + 0.01).map((o) => o.b)),
        b: Math.min(pad.b, ...along.filter((o) => o.t >= e.b - 0.01).map((o) => o.t)),
      };
      const next = placeOf({ l: Math.min(e.l, grown.l), t: Math.min(e.t, grown.t), r: Math.max(e.r, grown.r), b: Math.max(e.b, grown.b) });
      if (!same(next, out[id])) out[id] = next;
    }
  }
  return steerCentred(out);
};

/**
 * The line between ◀ and ▶ in the middle of the two, wherever the Pad is and however big (Gabriel,
 * 2026-12-03): the Steer buttons are on and off, each half the steering's width.
 */
export const steerCentred = (l: ScreenLayout): ScreenLayout => {
  const [a, b] = l.steerLeft.x <= l.steerRight.x ? (["steerLeft", "steerRight"] as const) : (["steerRight", "steerLeft"] as const);
  const from = l[a].x, to = l[b].x + l[b].w, mid = round((from + to) / 2);
  if (Math.abs(l[a].x + l[a].w - mid) < 0.005 && Math.abs(l[b].x - mid) < 0.005) return l;
  return { ...l, [a]: { ...l[a], w: round(mid - from) }, [b]: { ...l[b], x: mid, w: round(to - mid) } };
};
/** The upright line between ◀ and ▶, which is never dragged. */
const steerLine = (axis: "x" | "y", a: PartId, b: PartId) => axis === "x" && a.startsWith("steer") && b.startsWith("steer");
const same = (a: Place, b: Place) => Math.abs(a.x - b.x) < 0.005 && Math.abs(a.y - b.y) < 0.005 && Math.abs(a.w - b.w) < 0.005 && Math.abs(a.h - b.h) < 0.005;

export type Side = keyof typeof SIDES;
/** Which Pad a part is a Section of, if any. */
export const padSideOf = (id: PartId): Side | undefined => (Object.keys(SIDES) as Side[]).find((s) => (SIDES[s] as readonly PartId[]).includes(id));

/** Pad `side` moved by dx, dy (shares of the screen), its Sections with it, kept on the screen. */
export const padMoved = (l: ScreenLayout, side: Side, dx: number, dy: number): ScreenLayout => {
  const pad = padOf(l, SIDES[side]);
  const [mx, my] = [clamp(dx, -pad.x, 100 - pad.x - pad.w), clamp(dy, -pad.y, 100 - pad.y - pad.h)];
  const out = { ...l };
  for (const id of SIDES[side]) out[id] = { ...l[id], x: round(l[id].x + mx), y: round(l[id].y + my) };
  return out;
};

/** Pad `side` sized to `next`, each Section keeping its share of it; refused, `l` coming back, if a Section would be smaller than a thumb. */
export const padSized = (l: ScreenLayout, side: Side, next: Place): ScreenLayout => {
  const pad = padOf(l, SIDES[side]);
  const out = { ...l };
  for (const id of SIDES[side]) {
    const p = onScreen(inPad(l[id], pad), next);
    if (p.w < SMALLEST.w - 0.01 || p.h < SMALLEST.h - 0.01) return l;
    out[id] = p;
  }
  return out;
};

/**
 * A Divider: the dotted line where a Pad's Sections meet. `axis` "x" is an upright line at x = `at`,
 * "y" a level one at y = `at`; it runs from `from` to `to` along it. Shares of the screen.
 */
export interface Divider {
  side: Side;
  axis: "x" | "y";
  at: number;
  from: number;
  to: number;
}

const startOf = (p: Place, axis: "x" | "y") => (axis === "x" ? p.x : p.y);
const endOf = (p: Place, axis: "x" | "y") => (axis === "x" ? p.x + p.w : p.y + p.h);
const across = (axis: "x" | "y") => (axis === "x" ? "y" : "x");

/** Pad `side`'s Dividers, upright ones first: one per line, however many Sections it runs past; never the steering's middle line. */
export const padDividers = (l: ScreenLayout, side: Side): Divider[] => {
  const ids = SIDES[side];
  const out: Divider[] = [];
  for (const axis of ["x", "y"] as const) {
    const o = across(axis);
    for (const a of ids)
      for (const b of ids) {
        const [p, q] = [l[a], l[b]];
        if (a === b || steerLine(axis, a, b) || Math.abs(endOf(p, axis) - startOf(q, axis)) > TOUCHING || !meet(startOf(p, o), endOf(p, o), startOf(q, o), endOf(q, o))) continue;
        const d = { side, axis, at: (endOf(p, axis) + startOf(q, axis)) / 2, from: Math.max(startOf(p, o), startOf(q, o)), to: Math.min(endOf(p, o), endOf(q, o)) };
        const same = out.find((e) => e.axis === axis && Math.abs(e.at - d.at) <= TOUCHING && e.from <= d.to + TOUCHING && d.from <= e.to + TOUCHING);
        if (same) Object.assign(same, { from: Math.min(same.from, d.from), to: Math.max(same.to, d.to) });
        else out.push(d);
      }
  }
  return out.map((d) => ({ ...d, at: round(d.at), from: round(d.from), to: round(d.to) }));
};

/**
 * Divider `d` dragged to `to`: the Sections ending on it grow or shrink and those starting on it follow,
 * so the Pad stays whole. It stops where a Section either side would be smaller than a thumb.
 */
export const dividerMoved = (l: ScreenLayout, d: Divider, to: number): ScreenLayout => {
  const o = across(d.axis), size = d.axis === "x" ? "w" : "h";
  const on = (id: PartId) => meet(startOf(l[id], o), endOf(l[id], o), d.from, d.to);
  const before = SIDES[d.side].filter((id) => on(id) && Math.abs(endOf(l[id], d.axis) - d.at) <= TOUCHING);
  const after = SIDES[d.side].filter((id) => on(id) && Math.abs(startOf(l[id], d.axis) - d.at) <= TOUCHING);
  const lo = Math.max(...before.map((id) => startOf(l[id], d.axis) + SMALLEST[size]));
  const hi = Math.min(...after.map((id) => endOf(l[id], d.axis) - SMALLEST[size]));
  if (lo > hi) return l;
  const at = round(clamp(to, lo, hi));
  const out = { ...l };
  for (const id of before) out[id] = { ...l[id], [size]: round(at - startOf(l[id], d.axis)) };
  for (const id of after) out[id] = { ...l[id], [d.axis]: at, [size]: round(endOf(l[id], d.axis) - at) };
  return out;
};

/** The least a band of `b` may be, a share of its button: a thumb's `SMALLEST.h`, or a third on a short button. */
const leastOf = (l: ScreenLayout, b: Banded) => Math.min((SMALLEST.h / l[b].h) * 100, 100 / 3);

/** `lines` made whole: every band at least `least`, the lower line below the upper, both inside the button. */
const fitted = (lines: Bands, least: number): Bands => {
  const low = round(clamp(lines.low, least, 100 - 2 * least));
  return { low, mid: round(clamp(lines.mid, low + least, 100 - least)) };
};

/**
 * Banded button `b`'s line `which` dragged to `up` (a share of its height from its bottom), stopping
 * where a band either side would be smaller than a thumb's `SMALLEST.h` (or a third, on a short button).
 */
export const bandMoved = (l: ScreenLayout, b: Banded, which: "low" | "mid", up: number): ScreenLayout => {
  const least = leastOf(l, b);
  const { low, mid } = l.bands[b];
  const raw = which === "low" ? { low: clamp(up, least, mid - least), mid } : { low, mid: clamp(up, low + least, 100 - least) };
  return { ...l, bands: { ...l.bands, [b]: fitted(raw, least) } };
};

/**
 * `l` with every band at least a thumb tall again, after its button was made smaller (a Divider, a Pad's
 * rim, the side pane): the lines are pushed apart. `l` itself when nothing needed moving.
 */
export const bandsFitted = (l: ScreenLayout): ScreenLayout => {
  const bands = Object.fromEntries(BANDED.map((b) => [b, fitted(l.bands[b], leastOf(l, b))])) as Record<Banded, Bands>;
  return BANDED.every((b) => bands[b].low === l.bands[b].low && bands[b].mid === l.bands[b].mid) ? l : { ...l, bands };
};

/** `id` put back where it started: a Section with its whole Pad, and the Brake's bands if it is in it, else the button alone. */
export const putBack = (l: ScreenLayout, id: PartId): ScreenLayout => {
  const side = padSideOf(id);
  const ids: readonly PartId[] = side ? SIDES[side] : [id];
  const out = { ...l, bands: { ...l.bands } };
  for (const i of ids) out[i] = DEFAULT_LAYOUT[i];
  for (const b of BANDED) if (ids.includes(b)) out.bands[b] = DEFAULT_LAYOUT.bands[b];
  return out;
};

/** The Brake's two band lines on the screen, where the editor grabs them: at height `y`, running `from` to `to` across. */
export const bandLines = (l: ScreenLayout) =>
  BANDED.flatMap((b) => {
    const p = l[b];
    return (["low", "mid"] as const).map((which) => ({ button: b, line: which, y: round(p.y + p.h * (1 - l.bands[b][which] / 100)), from: p.x, to: round(p.x + p.w) }));
  });

/** A drag's grip on a part: the whole of it, or one of its edges or corners, by compass point. */
export type Grip = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

/** `p` dragged by `grip` by dx, dy (shares of the screen): moved, or resized with the other edges staying put. */
export const dragged = (p: Place, grip: Grip, dx: number, dy: number): Place => {
  if (grip === "move") return fit({ ...p, x: p.x + dx, y: p.y + dy });
  let [l, t, r, b] = [p.x, p.y, p.x + p.w, p.y + p.h];
  if (grip.includes("w")) l = clamp(l + dx, 0, r - SMALLEST.w);
  if (grip.includes("e")) r = clamp(r + dx, l + SMALLEST.w, 100);
  if (grip.includes("n")) t = clamp(t + dy, 0, b - SMALLEST.h);
  if (grip.includes("s")) b = clamp(b + dy, t + SMALLEST.h, 100);
  return { x: round(l), y: round(t), w: round(r - l), h: round(b - t) };
};

/** The nearest of `to` within `reach` of `v`, else none. */
const nearest = (v: number, to: number[], reach: number) => {
  let best: number | undefined;
  for (const c of to) if (Math.abs(c - v) <= reach && (best === undefined || Math.abs(c - v) < Math.abs(best - v))) best = c;
  return best;
};

/**
 * `p`, its edges that `grip` moves stuck to the screen's edges or another part's within `reach`, so parts
 * line up. A moved part keeps its size; a resized one keeps its other edges.
 */
export const stick = (p: Place, grip: Grip, others: Place[], reach: number): Place => {
  const xs = [0, 100, ...others.flatMap((o) => [o.x, o.x + o.w])];
  const ys = [0, 100, ...others.flatMap((o) => [o.y, o.y + o.h])];
  let [l, t, r, b] = [p.x, p.y, p.x + p.w, p.y + p.h];
  const moves = (side: string) => grip === "move" || grip.includes(side);
  if (grip === "move") {
    const gl = nearest(l, xs, reach), gr = nearest(r, xs, reach);
    const dx = gl === undefined ? (gr === undefined ? 0 : gr - r) : gr === undefined || Math.abs(gl - l) <= Math.abs(gr - r) ? gl - l : gr - r;
    const gt = nearest(t, ys, reach), gb = nearest(b, ys, reach);
    const dy = gt === undefined ? (gb === undefined ? 0 : gb - b) : gb === undefined || Math.abs(gt - t) <= Math.abs(gb - b) ? gt - t : gb - b;
    return fit({ ...p, x: l + dx, y: t + dy });
  }
  if (moves("w")) l = nearest(l, xs, reach) ?? l;
  if (moves("e")) r = nearest(r, xs, reach) ?? r;
  if (moves("n")) t = nearest(t, ys, reach) ?? t;
  if (moves("s")) b = nearest(b, ys, reach) ?? b;
  if (r - l < SMALLEST.w || b - t < SMALLEST.h) return p;
  return { x: round(l), y: round(t), w: round(r - l), h: round(b - t) };
};

/** Every two parts that overlap, in PART_IDS order: a thumb on the overlap holds only one of them. */
export const overlaps = (l: ScreenLayout): [PartId, PartId][] => {
  const out: [PartId, PartId][] = [];
  PART_IDS.forEach((a, i) =>
    PART_IDS.slice(i + 1).forEach((b) => {
      const [p, q] = [l[a], l[b]];
      if (p.x < q.x + q.w - 0.01 && q.x < p.x + p.w - 0.01 && p.y < q.y + q.h - 0.01 && q.y < p.y + p.h - 0.01) out.push([a, b]);
    }),
  );
  return out;
};
