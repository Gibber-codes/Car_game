import type { Wheel } from "./sim/car";

/**
 * Tyre smoke and tyre marks, as rules and numbers only (no three.js; `effectsView.ts` draws them).
 * They read what the simulation says of each tyre and change nothing of how the car drives.
 */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** A tyre slides from this much slip (its slip angle in radians and its slip ratio, together): past the tyres' peak at about 0.14, so cornering at the limit of grip leaves nothing. Flat out by SLIDE_FULL. */
export const SLIDE_START = 0.2;
export const SLIDE_FULL = 0.5;
/** Below this, m/s, for both the car and the tyre's own tread, nothing slides: a parked car's slip is noise. */
export const SLIDE_MIN_SPEED = 2;

/**
 * How hard one tyre is sliding, 0 (gripping) to 1: sideways in a Drift, spinning in a Burnout or after a
 * Clutch kick, or locked by the Handbrake or the Brake. Never on grass, which takes no rubber.
 * `speed` is the car's, m/s; `radius` the wheel's, metres.
 */
export const tyreSlide = (wheel: Pick<Wheel, "slipRatio" | "slipAngle" | "spin" | "surface">, speed: number, radius: number) => {
  if (wheel.surface === "grass") return 0;
  if (Math.max(speed, Math.abs(wheel.spin) * radius) < SLIDE_MIN_SPEED) return 0;
  return clamp01((Math.hypot(wheel.slipRatio, wheel.slipAngle) - SLIDE_START) / (SLIDE_FULL - SLIDE_START));
};

/** The most pieces of tyre mark kept, all four tyres together: the oldest go first. At a step or so each, about 1.5 km. */
export const MARK_CAP = 4096;
/** A sliding tyre lays a new piece each time it has moved this far, metres. */
export const MARK_STEP = 0.3;
/** How wide a mark is, metres: about the tyre's tread. */
export const MARK_WIDTH = 0.22;
/** A tyre that moved further than this between two frames was put there (Reset), metres: no mark across. */
export const MARK_JUMP = 5;

interface MarkEnd {
  x: number;
  y: number;
  slide: number;
  /** The end's left and right corners, once a piece has ended here, so the next one joins it. */
  edge: [lx: number, ly: number, rx: number, ry: number] | null;
}

/**
 * The tyre marks on the ground: a ring of at most `cap` pieces, each a strip from where a sliding tyre was
 * to where it is, as wide as the tyre across its travel. Kept in the simulation's frame (x, y in metres).
 */
export const createMarks = (cap = MARK_CAP) => {
  /** Each piece's four corners, x and y: the start's left and right, then the end's. */
  const corners = new Float32Array(cap * 8);
  /** How hard the tyre slid at each piece's start and end, 0 to 1: how dark it is there. */
  const strength = new Float32Array(cap * 2);
  const ends: (MarkEnd | null)[] = [];
  let next = 0;
  let count = 0;

  /**
   * One tyre (`tyre` is any number of its own) at (x, y), sliding `slide` (0 to 1). Gives back the piece
   * it laid, or -1 if none: the tyre grips, has only just begun to slide, or has not moved a step yet.
   */
  const lay = (tyre: number, x: number, y: number, slide: number) => {
    const from = ends[tyre];
    if (slide <= 0) {
      ends[tyre] = null;
      return -1;
    }
    const dx = from ? x - from.x : 0, dy = from ? y - from.y : 0;
    const far = Math.hypot(dx, dy);
    if (!from || far > MARK_JUMP) {
      ends[tyre] = { x, y, slide, edge: null };
      return -1;
    }
    if (far < MARK_STEP) return -1;
    // Half the width, to the left of the way the tyre travelled.
    const nx = (-dy / far) * (MARK_WIDTH / 2), ny = (dx / far) * (MARK_WIDTH / 2);
    const edge: MarkEnd["edge"] = [x + nx, y + ny, x - nx, y - ny];
    const laid = next;
    corners.set(from.edge ?? [from.x + nx, from.y + ny, from.x - nx, from.y - ny], laid * 8);
    corners.set(edge, laid * 8 + 4);
    strength[laid * 2] = from.slide;
    strength[laid * 2 + 1] = slide;
    ends[tyre] = { x, y, slide, edge };
    next = (next + 1) % cap;
    count = Math.min(cap, count + 1);
    return laid;
  };

  return { cap, corners, strength, lay, count: () => count };
};

/** The most puffs of smoke in the air at once: past it, each new puff takes the oldest one's place. */
export const SMOKE_CAP = 96;
/** Puffs a second from one tyre sliding flat out. */
export const SMOKE_RATE = 20;
/** How long a puff lasts, seconds. */
export const SMOKE_LIFE = 1.1;
/** A puff's width, metres, new and at its end; and how see-through it starts, at a full slide. */
const SMOKE_SIZE = { from: 0.5, to: 2.4 };
const SMOKE_ALPHA = 0.42;
/** How much of the car's speed a puff starts with, and how fast it loses it, per second. */
const SMOKE_CARRY = 0.25;
const SMOKE_DRAG = 3;

/**
 * The tyre smoke: a ring of at most `cap` puffs, each born at a sliding tyre, then rising, growing and
 * thinning away over SMOKE_LIFE. Positions are in the simulation's frame (x, y on the ground, `h` up).
 */
export const createSmoke = (cap = SMOKE_CAP) => {
  const x = new Float32Array(cap), y = new Float32Array(cap), h = new Float32Array(cap);
  const size = new Float32Array(cap), alpha = new Float32Array(cap);
  const vx = new Float32Array(cap), vy = new Float32Array(cap), vh = new Float32Array(cap);
  const age = new Float32Array(cap).fill(SMOKE_LIFE), thick = new Float32Array(cap);
  const owed: number[] = [];
  let next = 0;
  // Its own dice, so the same drive always makes the same smoke.
  let seed = 12345;
  const dice = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const show = (i: number) => {
    const t = age[i]! / SMOKE_LIFE;
    if (t >= 1) {
      size[i] = alpha[i] = 0;
      return;
    }
    // It swells fast and then slowly, and thins the same way.
    size[i] = SMOKE_SIZE.from + (SMOKE_SIZE.to - SMOKE_SIZE.from) * (1 - (1 - t) ** 2);
    alpha[i] = thick[i]! * (1 - t) ** 2;
  };

  /** One tyre (`tyre` is any number of its own) at (x, y), the car moving at (carVx, carVy) m/s, sliding `slide` (0 to 1) for `dt` seconds. */
  const emit = (tyre: number, atX: number, atY: number, carVx: number, carVy: number, slide: number, dt: number) => {
    if (slide <= 0) {
      owed[tyre] = 0;
      return;
    }
    owed[tyre] = (owed[tyre] ?? 0) + SMOKE_RATE * slide * dt;
    while (owed[tyre]! >= 1) {
      owed[tyre]! -= 1;
      const i = next;
      next = (next + 1) % cap;
      x[i] = atX + (dice() - 0.5) * 0.3;
      y[i] = atY + (dice() - 0.5) * 0.3;
      h[i] = 0.15;
      vx[i] = carVx * SMOKE_CARRY + (dice() - 0.5);
      vy[i] = carVy * SMOKE_CARRY + (dice() - 0.5);
      vh[i] = 0.7 + dice() * 0.6;
      age[i] = 0;
      thick[i] = SMOKE_ALPHA * (0.5 + 0.5 * slide);
      show(i);
    }
  };

  const step = (dt: number) => {
    const slow = Math.exp(-SMOKE_DRAG * dt);
    for (let i = 0; i < cap; i++) {
      if (age[i]! >= SMOKE_LIFE) continue;
      age[i]! += dt;
      x[i]! += vx[i]! * dt;
      y[i]! += vy[i]! * dt;
      h[i]! += vh[i]! * dt;
      vx[i]! *= slow;
      vy[i]! *= slow;
      show(i);
    }
  };

  /** How many puffs are in the air. */
  const live = () => {
    let n = 0;
    for (let i = 0; i < cap; i++) if (age[i]! < SMOKE_LIFE) n++;
    return n;
  };

  return { cap, x, y, h, size, alpha, emit, step, live };
};
