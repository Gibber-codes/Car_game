/**
 * One thumb per side, slid between its buttons (decision 0011): which button a thumb is on, and
 * whether it just made a Gear flick, and how far the Throttle opens. Pure, so the tests read it without a page.
 */
export interface Box {
  id: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** How far off its side's buttons a thumb still holds the nearest one, px. Further, it holds nothing. */
export const REACH = 40;

/**
 * A Gear flick: a thumb lifted at the end of a swipe at least `px` up or down within its last `ms`, and
 * at least twice as far up or down as across. Only a lift ends one, so a quick slide up onto the
 * Handbrake, held, is never a shift. First guesses.
 */
export const FLICK = { px: 40, ms: 150 };

const away = (b: Box, x: number, y: number) => Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom));

/** The button a thumb at (x, y) holds: the one it is on, else the nearest within `REACH`, else none. */
export const pick = (boxes: readonly Box[], x: number, y: number): string | null => {
  let best: string | null = null;
  let near = REACH;
  for (const b of boxes) {
    const d = away(b, x, y);
    if (d <= near) [best, near] = [b.id, d];
  }
  return best;
};

export interface Sample {
  x: number;
  y: number;
  /** ms */
  t: number;
}

/** Whether a thumb's moves, oldest first and the last where it lifted, were a Gear flick, and which way. */
export const flickOf = (path: readonly Sample[]): "up" | "down" | null => {
  const last = path.at(-1);
  if (!last) return null;
  // Where the thumb was `ms` before it lifted: a phone reports a still thumb only when it moves again.
  const first = path.findLast((s) => s.t <= last.t - FLICK.ms) ?? path[0]!;
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  if (Math.abs(dy) < FLICK.px || Math.abs(dy) < 2 * Math.abs(dx)) return null;
  return dy < 0 ? "up" : "down";
};

/**
 * How far the Throttle opens in each of its three bands, a third of its height each: Low at the bottom
 * for driving, Mid for drifting, High on top for burnouts. A thumb just below it is Low, just above it
 * High. First guesses.
 */
export const GAS = { low: 0.35, mid: 0.65, high: 1 };

export type Band = "low" | "mid" | "high";

/**
 * Where a banded button's lines sit, each a share of its height from its bottom, 0 to 100: Low runs up
 * to `low`, Mid up to `mid`, High above. Placed on the HUD page (the Screen layout's `bands`).
 */
export interface Bands {
  low: number;
  mid: number;
}
export const THIRDS: Bands = { low: 33.33, mid: 66.67 };

/** A banded button's band for a thumb at height `y` on it. */
export const bandAt = (b: Pick<Box, "top" | "bottom">, y: number, lines: Bands = THIRDS): Band => {
  const up = ((b.bottom - y) / Math.max(b.bottom - b.top, 1)) * 100;
  return up < lines.low ? "low" : up < lines.mid ? "mid" : "high";
};

export const gasAt = (b: Pick<Box, "top" | "bottom">, y: number, lines: Bands = THIRDS) => GAS[bandAt(b, y, lines)];

/**
 * How hard the Brake presses in each of its three bands, as the Throttle's: Light at the bottom, where a
 * thumb slid up from the steering lands, Firm in the middle, Hard on top. Firm and Hard are past the
 * half the Driver needs to reverse at a standstill or hold a Line lock. First guesses.
 */
export const BRAKE = { low: 0.3, mid: 0.6, high: 1 };

export const brakeAt = (b: Pick<Box, "top" | "bottom">, y: number, lines: Bands = THIRDS) => BRAKE[bandAt(b, y, lines)];

/** How far up a banded button is lit for `band`: to its top line. */
export const fillAt = (band: Band, lines: Bands = THIRDS) => (band === "high" ? "100%" : `${lines[band]}%`);

/**
 * Steering as a slider: how far across ◀ and ▶ the thumb is. `straight` is the share of each half,
 * from the middle, that keeps the wheels straight; `full` is how far out full lock comes, so it is
 * reached before the pad's edge. First guesses.
 */
export const STEER = { straight: 0.1, full: 0.85 };

/**
 * How far a thumb at `x` steers, +1 full left to -1 full right, by where it is between ◀'s outer edge
 * and ▶'s, whichever of them it is on or the Brake above them. Eased in from the straight band, so a
 * small slide is a small correction.
 */
export const steerAt = (left: Pick<Box, "left" | "right">, right: Pick<Box, "left" | "right">, x: number) => {
  const [l, r] = [Math.min(left.left, right.left), Math.max(left.right, right.right)];
  const half = Math.max((r - l) / 2, 1);
  const off = ((l + r) / 2 - x) / half;
  const amount = Math.min(Math.max((Math.abs(off) - STEER.straight) / (STEER.full - STEER.straight), 0), 1);
  // Which way is by which of the two buttons is on the left, so Mirror's swap never turns it round.
  const leftward = left.left <= right.left ? 1 : -1;
  return Math.round(Math.sign(off) * amount * leftward * 1000) / 1000 || 0;
};
