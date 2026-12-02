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
 * How far the Throttle opens for a thumb on it: full from `fullFrom` of the way up the button to its
 * top, easing down to `least` at its bottom edge, and `least` for a thumb slid just below it. So a
 * press high on it is full gas, as before, and a slide down feathers it. First guesses.
 */
export const GAS = { least: 0.1, fullFrom: 0.45 };

export const gasAt = (b: Pick<Box, "top" | "bottom">, y: number) => {
  const up = (b.bottom - y) / Math.max(b.bottom - b.top, 1);
  const share = Math.min(Math.max(up / GAS.fullFrom, 0), 1);
  return GAS.least + (1 - GAS.least) * share;
};
