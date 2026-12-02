/**
 * The Screen layout as it is placed on the HUD page's editor: where each button sits and how big it is,
 * as shares of the screen inside its safe area (0 to 100), so it keeps its place on any phone held on
 * its side. Saved in screenLayout.json, which the game reads. Pure, so the tests and the dev server's
 * save read it without a page.
 */

export const PART_IDS = ["steerLeft", "steerRight", "hands", "feet", "throttle", "kick", "reset", "settings", "record"] as const;
export type PartId = (typeof PART_IDS)[number];

/** x and y from the screen's top left, w and h: every one a share of the screen, 0 to 100. */
export interface Place {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type ScreenLayout = Record<PartId, Place>;

/**
 * Each part's name in the editor, the HUD's element it places, and whether Mirror moves it to the other
 * half. `hands` and `feet` are places, not buttons: the Handbrake and the Brake trade them when the
 * Brake is with the steering.
 */
export const PARTS: Record<PartId, { name: string; css: string; mirrors: boolean }> = {
  steerLeft: { name: "Steer ◀", css: ".steer.left", mirrors: true },
  steerRight: { name: "Steer ▶", css: ".steer.right", mirrors: true },
  hands: { name: "Handbrake", css: ".slot-hands", mirrors: true },
  feet: { name: "Brake", css: ".slot-feet", mirrors: true },
  throttle: { name: "Throttle", css: ".throttle", mirrors: true },
  kick: { name: "Clutch kick", css: ".kick", mirrors: true },
  reset: { name: "Reset car", css: ".reset", mirrors: false },
  settings: { name: "Settings", css: ".settings-btn", mirrors: false },
  record: { name: "Record", css: ".record", mirrors: false },
};

/** Where the areas were drawn before the editor (decision 0011's addendum: each side's outer 36%), measured on an 844 × 390 phone. */
export const DEFAULT_LAYOUT: ScreenLayout = {
  steerLeft: { x: 1.66, y: 66.41, w: 16.82, h: 30 },
  steerRight: { x: 19.18, y: 66.41, w: 16.82, h: 30 },
  hands: { x: 1.66, y: 14.36, w: 34.34, h: 50.51 },
  feet: { x: 64, y: 14.36, w: 16.82, h: 82.05 },
  throttle: { x: 81.53, y: 50.41, w: 16.82, h: 46 },
  kick: { x: 81.53, y: 14.36, w: 16.82, h: 34.51 },
  reset: { x: 1.66, y: 3.08, w: 11.85, h: 10.77 },
  settings: { x: 14.69, y: 3.08, w: 11.02, h: 10.77 },
  record: { x: 26.54, y: 3.08, w: 9.95, h: 10.77 },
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

/** Checks a saved layout's shape: every part, each place's numbers on the screen and big enough. Other keys are dropped. */
export const parseLayout = (data: unknown): ScreenLayout => {
  if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error("the layout is not an object of parts");
  const out = {} as ScreenLayout;
  for (const id of PART_IDS) {
    const p = (data as Record<string, unknown>)[id] as Record<string, unknown> | undefined;
    if (typeof p !== "object" || p === null) throw new Error(`${id}: missing`);
    const [x, y, w, h] = (["x", "y", "w", "h"] as const).map((k) => {
      const v = p[k];
      if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${id}: ${k} is not a number`);
      return v;
    }) as [number, number, number, number];
    if (w < SMALLEST.w || h < SMALLEST.h) throw new Error(`${id}: smaller than a thumb (${SMALLEST.w} × ${SMALLEST.h})`);
    if (x < 0 || y < 0 || x + w > 100.001 || y + h > 100.001) throw new Error(`${id}: off the screen`);
    out[id] = { x, y, w, h };
  }
  return out;
};

/** The layout as its file holds it: one part a line. */
export const layoutText = (l: ScreenLayout) =>
  `{\n${PART_IDS.map((id) => `  ${JSON.stringify(id)}: ${JSON.stringify({ x: l[id].x, y: l[id].y, w: l[id].w, h: l[id].h })}`).join(",\n")}\n}\n`;

/**
 * What the screen shows with Mirror on or off. Mirrored, each thumb's area takes its mirror place, and
 * the Steer buttons trade places so ◀ stays left of ▶. Mirroring twice gives the layout back, so a
 * change made on the mirrored screen is mapped back by mirroring it again.
 */
export const shown = (l: ScreenLayout, mirror: boolean): ScreenLayout => {
  if (!mirror) return l;
  const out = {} as ScreenLayout;
  for (const id of PART_IDS) out[id] = PARTS[id].mirrors ? { ...l[id], x: round(100 - l[id].x - l[id].w) } : l[id];
  [out.steerLeft, out.steerRight] = [out.steerRight, out.steerLeft];
  return out;
};

const share = (v: number) => +(v / 100).toFixed(4);
const rule = (sel: string, p: Place) => {
  const across = "(100% - var(--safe-l) - var(--safe-r))", down = "(100% - var(--safe-t) - var(--safe-b))";
  return `${sel} { left: calc(var(--safe-l) + ${across} * ${share(p.x)}); top: calc(var(--safe-t) + ${down} * ${share(p.y)}); width: calc(${across} * ${share(p.w)}); height: calc(${down} * ${share(p.h)}); right: auto; bottom: auto; }`;
};

/** The CSS that places every part, and again under Mirror (the body's `mirror` class). The --safe-* insets are hud.css's. */
export const layoutCss = (l: ScreenLayout) => {
  const m = shown(l, true);
  return PART_IDS.flatMap((id) => [rule(`.btn${PARTS[id].css}`, l[id]), rule(`.mirror .btn${PARTS[id].css}`, m[id])]).join("\n");
};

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
